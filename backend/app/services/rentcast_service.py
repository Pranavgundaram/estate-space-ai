"""RentCast live listing service for EstateSpace AI."""

import os
from typing import Any, Dict, List, Optional

import requests
from dotenv import load_dotenv

load_dotenv()

RENTCAST_API_KEY = os.getenv("RENTCAST_API_KEY")
RENTCAST_RENTAL_URL = "https://api.rentcast.io/v1/listings/rental/long-term"

FALLBACK_IMAGES = [
    "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80",
    "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=80",
    "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1400&q=80",
]


def get_headers() -> Dict[str, str]:
    return {
        "accept": "application/json",
        "X-Api-Key": RENTCAST_API_KEY or "",
    }


def map_property_type(property_type: Optional[str]) -> Optional[str]:
    if not property_type:
        return None

    text = property_type.strip().lower()

    mapping = {
        "apartment": "Apartment",
        "apartments": "Apartment",
        "house": "Single Family",
        "home": "Single Family",
        "single family": "Single Family",
        "single-family": "Single Family",
        "townhome": "Townhouse",
        "townhouse": "Townhouse",
        "condo": "Condo",
        "condominium": "Condo",
        "multi family": "Multi-Family",
        "multifamily": "Multi-Family",
    }

    return mapping.get(text)


def extract_image_url(item: Dict[str, Any], index: int = 0) -> str:
    possible_keys = [
        "imageUrl",
        "image_url",
        "thumbnailUrl",
        "thumbnail_url",
        "primaryPhotoUrl",
        "primary_photo_url",
        "photoUrl",
        "photo_url",
    ]

    for key in possible_keys:
        value = item.get(key)
        if isinstance(value, str) and value.startswith("http"):
            return value

    list_keys = [
        "photos",
        "photoUrls",
        "photo_urls",
        "images",
        "imageUrls",
        "image_urls",
        "media",
    ]

    for key in list_keys:
        value = item.get(key)

        if isinstance(value, list) and value:
            first = value[0]

            if isinstance(first, str) and first.startswith("http"):
                return first

            if isinstance(first, dict):
                for nested_key in ["url", "href", "src", "imageUrl", "photoUrl"]:
                    nested_value = first.get(nested_key)
                    if isinstance(nested_value, str) and nested_value.startswith("http"):
                        return nested_value

    return FALLBACK_IMAGES[index % len(FALLBACK_IMAGES)]


def normalize_rentcast_listing(
    item: Dict[str, Any],
    index: int = 0,
) -> Optional[Dict[str, Any]]:
    price = item.get("price") or item.get("rent") or item.get("monthlyRent")
    bedrooms = item.get("bedrooms")
    bathrooms = item.get("bathrooms")
    sqft = item.get("squareFootage") or item.get("sqft")

    latitude = item.get("latitude") or item.get("lat")
    longitude = item.get("longitude") or item.get("lng") or item.get("lon")

    if price is None:
        return None

    address = (
        item.get("formattedAddress")
        or item.get("address")
        or item.get("addressLine1")
        or item.get("streetAddress")
        or "Address unavailable"
    )

    property_type = item.get("propertyType") or item.get("property_type") or "Rental"

    return {
        "id": str(
            item.get("id")
            or item.get("listingId")
            or item.get("propertyId")
            or f"rentcast-{index}"
        ),
        "title": f"{property_type} in {address}",
        "address": address,
        "price": int(float(price)),
        "bedrooms": bedrooms,
        "bathrooms": bathrooms,
        "sqft": sqft,
        "property_type": property_type,
        "latitude": latitude,
        "longitude": longitude,
        "image_url": extract_image_url(item, index),
        "source": "rentcast",
        "status": item.get("status"),
        "listed_date": item.get("listedDate") or item.get("createdDate"),
        "days_on_market": item.get("daysOnMarket") or item.get("daysOld"),
    }


def fetch_rental_listings(
    latitude: float,
    longitude: float,
    radius: int = 10,
    limit: int = 25,
    bedrooms: Optional[int] = None,
    max_price: Optional[int] = None,
    property_type: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """
    Fetch raw live rental listings from RentCast.
    Used by /api/collect and live AI search.
    """
    if not RENTCAST_API_KEY or RENTCAST_API_KEY == "your_rentcast_api_key_here":
        print("RentCast API key missing or placeholder.")
        return []

    params: Dict[str, Any] = {
        "latitude": latitude,
        "longitude": longitude,
        "radius": radius,
        "status": "Active",
        "limit": limit,
    }

    if bedrooms is not None:
        params["bedrooms"] = int(bedrooms)

    mapped_type = map_property_type(property_type)
    if mapped_type:
        params["propertyType"] = mapped_type

    try:
        response = requests.get(
            RENTCAST_RENTAL_URL,
            headers=get_headers(),
            params=params,
            timeout=25,
        )

        if response.status_code != 200:
            print("RentCast API error:", response.status_code, response.text)
            return []

        data = response.json()

        if isinstance(data, list):
            return data

        if isinstance(data, dict):
            return data.get("listings") or data.get("data") or []

        return []

    except Exception as exc:
        print("RentCast request failed:", exc)
        return []

def parse_city_state(place: Optional[str]):
    if not place:
        return None, None

    parts = [part.strip() for part in place.split(",")]

    if len(parts) >= 2:
        city = parts[0]
        state = parts[1].split()[0].upper()
        return city, state

    words = place.strip().split()

    if len(words) >= 2 and len(words[-1]) == 2:
        city = " ".join(words[:-1])
        state = words[-1].upper()
        return city, state

    return None, None


def fetch_rental_listings_by_city(
    city: str,
    state: str,
    limit: int = 25,
    bedrooms: Optional[int] = None,
    max_price: Optional[int] = None,
    property_type: Optional[str] = None,
) -> List[Dict[str, Any]]:
    if not RENTCAST_API_KEY or RENTCAST_API_KEY == "your_rentcast_api_key_here":
        print("RentCast API key missing or placeholder.")
        return []

    params: Dict[str, Any] = {
        "city": city,
        "state": state,
        "status": "Active",
        "limit": limit,
    }

    if bedrooms is not None:
        params["bedrooms"] = int(bedrooms)

    mapped_type = map_property_type(property_type)
    if mapped_type:
        params["propertyType"] = mapped_type

    try:
        response = requests.get(
            RENTCAST_RENTAL_URL,
            headers=get_headers(),
            params=params,
            timeout=25,
        )

        if response.status_code != 200:
            print("RentCast city API error:", response.status_code, response.text)
            return []

        data = response.json()

        if isinstance(data, list):
            return data

        if isinstance(data, dict):
            return data.get("listings") or data.get("data") or []

        return []

    except Exception as exc:
        print("RentCast city request failed:", exc)
        return []


def fetch_live_rental_cards(
    latitude: float,
    longitude: float,
    radius: int = 10,
    limit: int = 25,
    bedrooms: Optional[int] = None,
    max_price: Optional[int] = None,
    property_type: Optional[str] = None,
    place: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """
    Fetch live RentCast rentals and normalize them for frontend cards.

    Strategy:
    1. Try city/state search first because it returns broader city results.
    2. If city/state fails, try latitude/longitude radius search.
    3. Normalize listings.
    4. Apply local price/bedroom filters.
    """
    city, state = parse_city_state(place)

    if city and state:
        raw_listings = fetch_rental_listings_by_city(
            city=city,
            state=state,
            limit=limit,
            bedrooms=bedrooms,
            max_price=max_price,
            property_type=property_type,
        )
    else:
        raw_listings = []

    if not raw_listings:
        raw_listings = fetch_rental_listings(
            latitude=latitude,
            longitude=longitude,
            radius=radius,
            limit=limit,
            bedrooms=bedrooms,
            max_price=max_price,
            property_type=property_type,
        )

    normalized: List[Dict[str, Any]] = []

    for index, item in enumerate(raw_listings):
        listing = normalize_rentcast_listing(item, index)

        if not listing:
            continue

        if max_price is not None and listing.get("price") is not None:
            if listing["price"] > int(max_price):
                continue

        if bedrooms is not None and listing.get("bedrooms") is not None:
            try:
                if int(float(listing["bedrooms"])) != int(bedrooms):
                    continue
            except Exception:
                pass

        normalized.append(listing)

    return normalized