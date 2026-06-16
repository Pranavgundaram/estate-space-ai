"""Mock AI/listing helpers for local MVP development."""

from typing import Any, Dict, List, Optional


def normalize_place(place: Optional[str]) -> str:
    if not place:
        return "Arlington, VA"

    cleaned = place.strip()

    if cleaned.lower() in ["arlington va", "arlington,va"]:
        return "Arlington, VA"

    return cleaned


def get_mock_listings(intent: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Location-aware mock listings.

    This is temporary demo data until RentCast/live listing API is fully wired.
    It respects:
    - place
    - max_price
    - bedrooms
    - property_type
    """
    place = normalize_place(intent.get("place"))
    max_price = intent.get("max_price")
    bedrooms = intent.get("bedrooms")
    property_type = intent.get("property_type")

    base_lat = 38.8799
    base_lng = -77.1068

    listings = [
        {
            "id": "mock-1",
            "title": "Modern 2 Bedroom Apartment",
            "address": f"Downtown {place}",
            "price": 2350,
            "bedrooms": 2,
            "bathrooms": 2,
            "sqft": 980,
            "property_type": "Apartment",
            "latitude": base_lat,
            "longitude": base_lng,
            "image_url": "/images/apartment-1.svg",
        },
        {
            "id": "mock-2",
            "title": "Bright 2 Bedroom Near Metro",
            "address": f"Metro corridor, {place}",
            "price": 2450,
            "bedrooms": 2,
            "bathrooms": 1.5,
            "sqft": 920,
            "property_type": "Apartment",
            "latitude": base_lat + 0.01,
            "longitude": base_lng - 0.01,
            "image_url": "/images/apartment-2.svg",
        },
        {
            "id": "mock-3",
            "title": "Luxury 2 Bedroom High-Rise",
            "address": f"Premium district, {place}",
            "price": 3150,
            "bedrooms": 2,
            "bathrooms": 2,
            "sqft": 1120,
            "property_type": "Apartment",
            "latitude": base_lat - 0.01,
            "longitude": base_lng + 0.01,
            "image_url": "/images/apartment-3.svg",
        },
        {
            "id": "mock-4",
            "title": "Cozy 1 Bedroom Apartment",
            "address": f"Residential area, {place}",
            "price": 1950,
            "bedrooms": 1,
            "bathrooms": 1,
            "sqft": 710,
            "property_type": "Apartment",
            "latitude": base_lat + 0.015,
            "longitude": base_lng + 0.005,
            "image_url": "/images/apartment-4.svg",
        },
        {
            "id": "mock-5",
            "title": "Spacious 3 Bedroom Townhome",
            "address": f"Quiet neighborhood, {place}",
            "price": 3600,
            "bedrooms": 3,
            "bathrooms": 2.5,
            "sqft": 1500,
            "property_type": "Townhome",
            "latitude": base_lat - 0.015,
            "longitude": base_lng - 0.005,
            "image_url": "/images/townhome-1.svg",
        },
    ]

    filtered = listings

    if bedrooms is not None:
        filtered = [
            item for item in filtered
            if item.get("bedrooms") == int(bedrooms)
        ]

    if max_price is not None:
        filtered = [
            item for item in filtered
            if item.get("price") <= int(max_price)
        ]

    if property_type:
        filtered = [
            item for item in filtered
            if item.get("property_type", "").lower() == str(property_type).lower()
        ]

    return filtered


# Backward-compatible placeholders.
# Your new search.py no longer depends on these directly,
# but keeping them prevents old imports from breaking elsewhere.
def parse_with_ollama(query: str) -> Dict[str, Any]:
    from app.services.llm_service import parse_search_intent

    return parse_search_intent(query)


def generate_ai_answer(
    query: str,
    intent: Dict[str, Any],
    listings: List[Dict[str, Any]],
) -> str:
    from app.services.llm_service import generate_real_estate_answer

    return generate_real_estate_answer(query, intent, listings)