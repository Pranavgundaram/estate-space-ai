"""Listing analysis and value scoring for EstateSpace AI."""

from typing import Any, Dict, List, Optional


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


def is_reasonable_sqft(sqft: Any, property_type: Any = None) -> bool:
    sqft_number = safe_number(sqft)

    if sqft_number is None:
        return False

    property_text = str(property_type or "").lower()

    if "apartment" in property_text or "condo" in property_text:
        return 150 <= sqft_number <= 3000

    if "town" in property_text:
        return 400 <= sqft_number <= 4500

    if "single" in property_text or "house" in property_text:
        return 500 <= sqft_number <= 8000

    return 150 <= sqft_number <= 8000


def calculate_price_per_sqft(
    price: Any,
    sqft: Any,
    property_type: Any = None,
) -> Optional[float]:
    price_number = safe_number(price)

    if price_number is None:
        return None

    if not is_reasonable_sqft(sqft, property_type):
        return None

    sqft_number = safe_number(sqft)

    if sqft_number is None:
        return None

    price_per_sqft = price_number / sqft_number

    # Protect against building-size or lot-size sqft values.
    # For rentals, extremely tiny monthly $/sqft usually means bad sqft data.
    if price_per_sqft < 0.75:
        return None

    if price_per_sqft > 25:
        return None

    return round(price_per_sqft, 2)


def get_average_price_per_sqft(listings: List[Dict[str, Any]]) -> Optional[float]:
    values = []

    for listing in listings:
        price_per_sqft = calculate_price_per_sqft(
            listing.get("price"),
            listing.get("sqft"),
            listing.get("property_type"),
        )

        if price_per_sqft is not None:
            values.append(price_per_sqft)

    if not values:
        return None

    return round(sum(values) / len(values), 2)


def get_average_price(listings: List[Dict[str, Any]]) -> Optional[float]:
    prices = []

    for listing in listings:
        price = safe_number(listing.get("price"))

        if price is not None:
            prices.append(price)

    if not prices:
        return None

    return round(sum(prices) / len(prices), 2)


def score_listing(
    listing: Dict[str, Any],
    average_price: Optional[float],
    average_price_per_sqft: Optional[float],
) -> Dict[str, Any]:
    price = safe_number(listing.get("price"))
    sqft = safe_number(listing.get("sqft"))
    days_on_market = safe_number(listing.get("days_on_market"))
    property_type = listing.get("property_type")

    has_reasonable_sqft = is_reasonable_sqft(sqft, property_type)

    price_per_sqft = calculate_price_per_sqft(
        price,
        sqft,
        property_type,
    )

    score = 70
    signals = []

    if price is not None and average_price is not None:
        if price < average_price * 0.85:
            score += 12
            signals.append("Rent is below the result average.")
        elif price > average_price * 1.15:
            score -= 12
            signals.append("Rent is higher than the result average.")

    if price_per_sqft is not None and average_price_per_sqft is not None:
        if price_per_sqft < average_price_per_sqft * 0.85:
            score += 14
            signals.append("Lower price per sqft than comparable listings.")
        elif price_per_sqft > average_price_per_sqft * 1.15:
            score -= 14
            signals.append("Higher price per sqft than comparable listings.")

    if days_on_market is not None:
        if days_on_market >= 120:
            score += 7
            signals.append("Long time on market may create negotiation room.")
        elif days_on_market >= 60:
            score += 4
            signals.append("Listing has been active for a while.")
        elif days_on_market <= 7:
            score -= 3
            signals.append("Newer listing may have stronger competition.")

    if not has_reasonable_sqft:
        score -= 5
        signals.append("Square footage looks missing or unreliable, so value score is less certain.")

    score = max(0, min(100, int(round(score))))

    if score >= 88:
        deal_label = "Best Value"
    elif score >= 78:
        deal_label = "Good Deal"
    elif score >= 62:
        deal_label = "Fair Value"
    else:
        deal_label = "High Price"

    insight = signals[0] if signals else "Comparable with other listings in this result set."

    return {
        **listing,
        "price_per_sqft": price_per_sqft,
        "value_score": score,
        "deal_label": deal_label,
        "insight": insight,
        "sqft_reliable": has_reasonable_sqft,
    }


def enrich_listings_with_analysis(
    listings: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    average_price = get_average_price(listings)
    average_price_per_sqft = get_average_price_per_sqft(listings)

    enriched = [
        score_listing(
            listing=listing,
            average_price=average_price,
            average_price_per_sqft=average_price_per_sqft,
        )
        for listing in listings
    ]

    return sorted(
        enriched,
        key=lambda item: item.get("value_score") or 0,
        reverse=True,
    )