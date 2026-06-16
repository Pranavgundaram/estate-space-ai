"""Geocoding service using Mapbox with safe fallbacks."""

import os
from dataclasses import dataclass
from typing import Dict

import requests
from dotenv import load_dotenv

load_dotenv()

MAPBOX_TOKEN = os.getenv("MAPBOX_TOKEN")


@dataclass
class GeocodeResult:
    place: str
    latitude: float
    longitude: float


FALLBACK_COORDINATES: Dict[str, GeocodeResult] = {
    "miami": GeocodeResult("Miami, FL", 25.7617, -80.1918),
    "miami fl": GeocodeResult("Miami, FL", 25.7617, -80.1918),
    "miami, fl": GeocodeResult("Miami, FL", 25.7617, -80.1918),

    "arlington": GeocodeResult("Arlington, VA", 38.8799, -77.1068),
    "arlington va": GeocodeResult("Arlington, VA", 38.8799, -77.1068),
    "arlington, va": GeocodeResult("Arlington, VA", 38.8799, -77.1068),

    "austin": GeocodeResult("Austin, TX", 30.2672, -97.7431),
    "austin tx": GeocodeResult("Austin, TX", 30.2672, -97.7431),
    "austin, tx": GeocodeResult("Austin, TX", 30.2672, -97.7431),

    "dallas": GeocodeResult("Dallas, TX", 32.7767, -96.7970),
    "dallas tx": GeocodeResult("Dallas, TX", 32.7767, -96.7970),
    "dallas, tx": GeocodeResult("Dallas, TX", 32.7767, -96.7970),

    "new york": GeocodeResult("New York, NY", 40.7128, -74.0060),
    "new york ny": GeocodeResult("New York, NY", 40.7128, -74.0060),
    "new york, ny": GeocodeResult("New York, NY", 40.7128, -74.0060),

    "los angeles": GeocodeResult("Los Angeles, CA", 34.0522, -118.2437),
    "los angeles ca": GeocodeResult("Los Angeles, CA", 34.0522, -118.2437),
    "los angeles, ca": GeocodeResult("Los Angeles, CA", 34.0522, -118.2437),

    "seattle": GeocodeResult("Seattle, WA", 47.6062, -122.3321),
    "seattle wa": GeocodeResult("Seattle, WA", 47.6062, -122.3321),
    "seattle, wa": GeocodeResult("Seattle, WA", 47.6062, -122.3321),
}


def fallback_geocode(place: str) -> GeocodeResult:
    key = place.strip().lower()

    if key in FALLBACK_COORDINATES:
        return FALLBACK_COORDINATES[key]

    # Safe default so backend never crashes.
    return GeocodeResult(place=place, latitude=38.8799, longitude=-77.1068)


def geocode_place(place: str) -> GeocodeResult:
    """
    Convert a place name into latitude/longitude.

    Uses Mapbox when MAPBOX_TOKEN is valid.
    Falls back to known city coordinates if Mapbox fails.
    """
    if not place:
        return fallback_geocode("Arlington, VA")

    if not MAPBOX_TOKEN or MAPBOX_TOKEN == "your_mapbox_token_here":
        print("Mapbox token missing or placeholder. Using fallback geocode.")
        return fallback_geocode(place)

    try:
        url = (
            "https://api.mapbox.com/geocoding/v5/mapbox.places/"
            f"{place}.json"
        )

        response = requests.get(
            url,
            params={
                "access_token": MAPBOX_TOKEN,
                "country": "US",
                "limit": 1,
            },
            timeout=15,
        )

        if response.status_code != 200:
            print("Mapbox geocoding error:", response.status_code, response.text)
            return fallback_geocode(place)

        data = response.json()
        features = data.get("features", [])

        if not features:
            print("Mapbox returned no geocoding results for:", place)
            return fallback_geocode(place)

        feature = features[0]
        longitude, latitude = feature["center"]

        return GeocodeResult(
            place=feature.get("place_name", place),
            latitude=latitude,
            longitude=longitude,
        )

    except Exception as exc:
        print("Geocoding failed:", exc)
        return fallback_geocode(place)