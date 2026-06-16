import json
import os
import re
from typing import Any, Dict, List, Optional

import requests
from dotenv import load_dotenv

load_dotenv()


def get_llm_config() -> Dict[str, str]:
    return {
        "provider": os.getenv("LLM_PROVIDER", "ollama"),
        "ollama_url": os.getenv("OLLAMA_URL", "http://localhost:11434").rstrip("/"),
        "ollama_model": os.getenv("OLLAMA_MODEL", "llama3.2:latest"),
    }


def get_llm_status() -> Dict[str, Any]:
    config = get_llm_config()

    status = {
        "provider": config["provider"],
        "ollama_url": config["ollama_url"],
        "ollama_model": config["ollama_model"],
        "reachable": False,
        "models": [],
    }

    if config["provider"].lower() != "ollama":
        return status

    try:
        response = requests.get(
            f"{config['ollama_url']}/api/tags",
            timeout=5,
        )

        if response.status_code == 200:
            data = response.json()
            status["reachable"] = True
            status["models"] = [
                item.get("name")
                for item in data.get("models", [])
                if item.get("name")
            ]

    except Exception as exc:
        status["error"] = str(exc)

    return status


def call_ollama(prompt: str, temperature: float = 0.2, timeout: int = 60) -> Optional[str]:
    config = get_llm_config()

    if config["provider"].lower() != "ollama":
        return None

    try:
        response = requests.post(
            f"{config['ollama_url']}/api/generate",
            json={
                "model": config["ollama_model"],
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": temperature,
                },
            },
            timeout=timeout,
        )

        response.raise_for_status()
        data = response.json()

        return data.get("response", "").strip()

    except Exception as exc:
        print("Ollama call failed:", exc)
        return None


def extract_json(text: str) -> Optional[Dict[str, Any]]:
    if not text:
        return None

    try:
        return json.loads(text)
    except Exception:
        pass

    match = re.search(r"\{.*\}", text, re.DOTALL)

    if not match:
        return None

    try:
        return json.loads(match.group(0))
    except Exception:
        return None


def fallback_parse_search_intent(query: str) -> Dict[str, Any]:
    text = query.lower()

    radius_match = re.search(r"(\d+)\s*(mile|miles|mi)", text)
    price_match = re.search(
        r"(under|below|max|maximum|budget|less than)\s*\$?\s*(\d{3,6})",
        text,
    )
    bedroom_match = re.search(
        r"(\d+)\s*(bed|beds|bedroom|bedrooms|br)",
        text,
    )

    place = None

    place_match = re.search(
        r"(in|near|around)\s+([a-zA-Z\s,]+?)(\s+(under|below|max|within|with|for|and)|$)",
        query,
        re.IGNORECASE,
    )

    if place_match:
        place = place_match.group(2).strip(" ,.")

    property_type = None

    if any(word in text for word in ["apartment", "apartments", "apt"]):
        property_type = "apartment"
    elif any(word in text for word in ["house", "houses", "home", "homes"]):
        property_type = "house"
    elif any(word in text for word in ["condo", "condos"]):
        property_type = "condo"
    elif any(word in text for word in ["townhome", "townhouse", "townhomes", "townhouses"]):
        property_type = "townhome"

    return {
        "place": place or "Arlington, VA",
        "radius": int(radius_match.group(1)) if radius_match else 10,
        "max_price": int(price_match.group(2)) if price_match else None,
        "bedrooms": int(bedroom_match.group(1)) if bedroom_match else None,
        "property_type": property_type,
    }

def parse_search_intent(query: str) -> Dict[str, Any]:
    """
    Parse search intent safely.

    Grounding rule:
    - Regex/fallback parser is the source of truth for numeric filters.
    - LLM can help with place/property_type, but cannot invent bedrooms, radius, or max_price.
    """
    fallback = fallback_parse_search_intent(query)

    prompt = f"""
You are a real estate search parser.

Convert the user's natural language query into strict JSON only.

User query:
{query}

Return only this JSON structure:
{{
  "place": "city, state or area name",
  "radius": null,
  "max_price": null,
  "bedrooms": null,
  "property_type": "apartment"
}}

Rules:
- Use null if a value is missing.
- Do not infer bedrooms unless the user explicitly says bedroom, bedrooms, bed, beds, or br.
- Do not infer max_price unless the user explicitly says under, below, less than, max, maximum, budget, or gives a rent limit.
- Do not infer radius unless the user explicitly says miles, mile, or mi.
- property_type should be apartment, house, condo, townhome, or null.
- Do not add explanations.
"""

    response = call_ollama(prompt, temperature=0.0, timeout=45)
    parsed = extract_json(response or "")

    if not parsed:
        return fallback

    text = query.lower()

    mentions_bedrooms = bool(
        re.search(r"(\d+)\s*(bed|beds|bedroom|bedrooms|br)", text)
    )

    mentions_price = bool(
        re.search(
            r"(under|below|max|maximum|budget|less than)\s*\$?\s*(\d{3,6})",
            text,
        )
    )

    mentions_radius = bool(
        re.search(r"(\d+)\s*(mile|miles|mi)", text)
    )

    property_type = parsed.get("property_type") or fallback["property_type"]

    if property_type:
        property_type = str(property_type).lower().strip()

        if property_type not in ["apartment", "house", "condo", "townhome"]:
            property_type = fallback["property_type"]

    return {
        "place": parsed.get("place") or fallback["place"],
        "radius": fallback["radius"] if mentions_radius else 10,
        "max_price": fallback["max_price"] if mentions_price else None,
        "bedrooms": fallback["bedrooms"] if mentions_bedrooms else None,
        "property_type": property_type,
    }


def safe_number(value: Any) -> Optional[float]:
    try:
        if value is None:
            return None

        number = float(value)

        if number <= 0:
            return None

        return number
    except Exception:
        return None


def format_money(value: Any) -> str:
    number = safe_number(value)

    if number is None:
        return "N/A"

    return f"${int(round(number)):,}"


def format_decimal(value: Any) -> str:
    number = safe_number(value)

    if number is None:
        return "N/A"

    if number.is_integer():
        return str(int(number))

    return str(round(number, 2))


def format_beds(value: Any) -> str:
    if value is None:
        return "unknown beds"

    try:
        number = float(value)

        if number == 0:
            return "studio"

        if number == 1:
            return "1 bed"

        return f"{int(number)} beds"
    except Exception:
        return "unknown beds"


def format_baths(value: Any) -> str:
    if value is None:
        return "unknown baths"

    try:
        number = float(value)

        if number == 1:
            return "1 bath"

        if number.is_integer():
            return f"{int(number)} baths"

        return f"{number} baths"
    except Exception:
        return "unknown baths"


def format_sqft(listing: Dict[str, Any]) -> str:
    sqft = listing.get("sqft")
    reliable = listing.get("sqft_reliable")

    if not sqft or reliable is False:
        return "sqft uncertain"

    try:
        return f"{int(float(sqft)):,} sqft"
    except Exception:
        return "sqft uncertain"


def format_price_per_sqft(value: Any) -> str:
    number = safe_number(value)

    if number is None:
        return "price/sqft unavailable"

    return f"${number:.2f}/sqft"


def get_listing_address(item: Dict[str, Any]) -> str:
    return (
        item.get("address")
        or item.get("formattedAddress")
        or item.get("title")
        or "Address unavailable"
    )


def summarize_listings_for_prompt(listings: List[Dict[str, Any]]) -> str:
    """
    Compact listing summary for optional LLM/debug use.
    This is not used as the source of truth for final user-facing counts.
    """
    if not listings:
        return "No listings available."

    lines = []

    total_count = len(listings)
    top_limit = min(10, total_count)

    lines.append(f"Showing top {top_limit} of {total_count} listings.")

    for index, item in enumerate(listings[:top_limit], start=1):
        address = get_listing_address(item)
        price = format_money(item.get("price"))
        beds = format_beds(item.get("bedrooms"))
        baths = format_baths(item.get("bathrooms"))
        sqft = format_sqft(item)
        deal_label = item.get("deal_label") or "N/A"
        value_score = item.get("value_score")
        price_per_sqft = format_price_per_sqft(item.get("price_per_sqft"))

        lines.append(
            f"{index}. {address} | rent: {price} | {beds} | {baths} | "
            f"{sqft} | {deal_label} | score: {value_score} | {price_per_sqft}"
        )

    return "\n".join(lines)


def build_top_value_lines(listings: List[Dict[str, Any]], limit: int = 5) -> str:
    if not listings:
        return "No top value listings available."

    lines = []

    for index, listing in enumerate(listings[:limit], start=1):
        address = get_listing_address(listing)
        price = format_money(listing.get("price"))
        deal_label = listing.get("deal_label") or "Fair Value"
        value_score = listing.get("value_score", "N/A")
        price_per_sqft = format_price_per_sqft(listing.get("price_per_sqft"))
        sqft = format_sqft(listing)

        lines.append(
            f"{index}. {address} - {deal_label}, score {value_score}, "
            f"{price}/mo, {sqft}, {price_per_sqft}"
        )

    return "\n".join(lines)


def build_grounded_real_estate_answer(
    query: str,
    intent: Dict[str, Any],
    listings: List[Dict[str, Any]],
) -> str:
    """
    Deterministic, grounded answer.

    Best grounding approach:
    - Do not let the LLM invent counts, prices, or ranking.
    - Use exact listing objects returned by backend.
    - Use already-computed value_score/deal_label/price_per_sqft.
    - Hide price/sqft when sqft_reliable is false.
    """
    total_count = len(listings)
    place = intent.get("place") or "the searched area"

    if not listings:
        return (
            f"I did not find available listings near {place} for this search. "
            "Try increasing the radius, raising the budget, or removing bedroom/property filters."
        )

    prices = [
        safe_number(item.get("price"))
        for item in listings
        if safe_number(item.get("price")) is not None
    ]

    average_price = round(sum(prices) / len(prices), 2) if prices else None
    lowest_price = min(prices) if prices else None
    highest_price = max(prices) if prices else None

    best_listing = listings[0]
    highest_price_listing = max(
        listings,
        key=lambda item: safe_number(item.get("price")) or 0,
    )

    best_address = get_listing_address(best_listing)
    highest_address = get_listing_address(highest_price_listing)

    unreliable_sqft_count = sum(
        1
        for item in listings
        if item.get("sqft_reliable") is False
    )

    max_price = intent.get("max_price")
    bedrooms = intent.get("bedrooms")
    property_type = intent.get("property_type") or "rental"

    criteria_parts = [str(property_type)]

    if bedrooms is not None:
        criteria_parts.append(f"{bedrooms} bedroom")

    if max_price is not None:
        criteria_parts.append(f"under {format_money(max_price)}")

    criteria_text = " ".join(criteria_parts)

    top_value_lines = build_top_value_lines(listings, limit=min(5, total_count))

    notes = []

    if unreliable_sqft_count:
        notes.append(
            f"{unreliable_sqft_count} listing(s) have missing or unreliable square footage, "
            "so price/sqft is hidden for those."
        )

    notes.append(
        "Before renting, verify the rent, square footage, fees, lease terms, parking, pet policy, amenities, and current availability."
    )

    notes_text = "\n".join(f"- {note}" for note in notes)

    return (
        f"I found {total_count} {criteria_text} listing(s) near {place}.\n\n"
        f"Price summary:\n"
        f"- Average rent: {format_money(average_price)}\n"
        f"- Lowest rent: {format_money(lowest_price)}\n"
        f"- Highest rent: {format_money(highest_price)}\n\n"
        f"Top value options based on available listing data:\n"
        f"{top_value_lines}\n\n"
        f"Best overall signal:\n"
        f"{best_address} has the strongest value score in this result set "
        f"({best_listing.get('deal_label', 'Fair Value')}, score {best_listing.get('value_score', 'N/A')}).\n\n"
        f"Highest priced option:\n"
        f"{highest_address} is the highest priced listing at {format_money(highest_price_listing.get('price'))}/mo.\n\n"
        f"Important checks:\n"
        f"{notes_text}"
    )


def fallback_real_estate_answer(
    query: str,
    intent: Dict[str, Any],
    listings: List[Dict[str, Any]],
) -> str:
    return build_grounded_real_estate_answer(query, intent, listings)


def generate_real_estate_answer(
    query: str,
    intent: Dict[str, Any],
    listings: List[Dict[str, Any]],
) -> str:
    """
    User-facing answer.

    This intentionally returns a deterministic answer instead of asking Ollama
    to write the final listing analysis. This gives the best groundedness:
    no wrong counts, no invented market trends, no fake sqft comparison.
    """
    return build_grounded_real_estate_answer(query, intent, listings)