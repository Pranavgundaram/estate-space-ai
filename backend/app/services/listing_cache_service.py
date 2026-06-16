"""Simple file-based cache for live RentCast listings.

This version protects RentCast API calls by:
- Normalizing city/state names for future cache keys.
- Supporting old legacy cache files created before normalization.
- Promoting old cache hits into the new normalized cache key.
"""

import hashlib
import json
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv

load_dotenv()

CACHE_ENABLED = os.getenv("RENTCAST_CACHE_ENABLED", "true").lower() == "true"
CACHE_TTL_HOURS = int(os.getenv("RENTCAST_CACHE_TTL_HOURS", "168"))

BACKEND_ROOT = Path(__file__).resolve().parents[2]
CACHE_DIR = BACKEND_ROOT / "cache" / "rentcast"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

STATE_ALIASES = {
    "alabama": "al",
    "alaska": "ak",
    "arizona": "az",
    "arkansas": "ar",
    "california": "ca",
    "colorado": "co",
    "connecticut": "ct",
    "delaware": "de",
    "district of columbia": "dc",
    "florida": "fl",
    "georgia": "ga",
    "hawaii": "hi",
    "idaho": "id",
    "illinois": "il",
    "indiana": "in",
    "iowa": "ia",
    "kansas": "ks",
    "kentucky": "ky",
    "louisiana": "la",
    "maine": "me",
    "maryland": "md",
    "massachusetts": "ma",
    "michigan": "mi",
    "minnesota": "mn",
    "mississippi": "ms",
    "missouri": "mo",
    "montana": "mt",
    "nebraska": "ne",
    "nevada": "nv",
    "new hampshire": "nh",
    "new jersey": "nj",
    "new mexico": "nm",
    "new york": "ny",
    "north carolina": "nc",
    "north dakota": "nd",
    "ohio": "oh",
    "oklahoma": "ok",
    "oregon": "or",
    "pennsylvania": "pa",
    "rhode island": "ri",
    "south carolina": "sc",
    "south dakota": "sd",
    "tennessee": "tn",
    "texas": "tx",
    "utah": "ut",
    "vermont": "vt",
    "virginia": "va",
    "washington": "wa",
    "west virginia": "wv",
    "wisconsin": "wi",
    "wyoming": "wy",
}

STATE_ABBREVIATIONS = set(STATE_ALIASES.values())


def normalize_spaces(value: str) -> str:
    return " ".join(value.split())


def normalize_place_for_cache(place: str) -> str:
    """
    Convert different user spellings into one stable cache place key.

    Examples:
    - Miami FL -> miami fl
    - Miami, FL -> miami fl
    - Miami Florida -> miami fl
    - Arlington, Virginia -> arlington va
    """
    text = (place or "").strip().lower()
    text = text.replace(",", " ")
    text = normalize_spaces(text)

    if not text:
        return ""

    for full_state, short_state in sorted(
        STATE_ALIASES.items(),
        key=lambda item: len(item[0]),
        reverse=True,
    ):
        if text.endswith(f" {full_state}"):
            city_part = text[: -len(full_state)].strip()
            return normalize_spaces(f"{city_part} {short_state}")

    return text


def get_legacy_place_variants(place: str) -> List[str]:
    """
    Old cache keys used raw lowercased place strings.

    This returns possible old-style variants so existing cache files still work.
    """
    original = (place or "").strip().lower()
    compact = normalize_spaces(original.replace(",", " "))

    variants = []

    def add_variant(value: str) -> None:
        value = value.strip().lower()
        if value and value not in variants:
            variants.append(value)

    add_variant(original)
    add_variant(compact)

    parts = compact.rsplit(" ", 1)

    if len(parts) == 2:
        city, state = parts

        if state in STATE_ABBREVIATIONS:
            add_variant(f"{city}, {state}")
            add_variant(f"{city} {state}")

            for full_state, short_state in STATE_ALIASES.items():
                if short_state == state:
                    add_variant(f"{city}, {full_state}")
                    add_variant(f"{city} {full_state}")

    normalized = normalize_place_for_cache(place)
    add_variant(normalized)

    normalized_parts = normalized.rsplit(" ", 1)

    if len(normalized_parts) == 2:
        city, state = normalized_parts

        if state in STATE_ABBREVIATIONS:
            add_variant(f"{city}, {state}")
            add_variant(f"{city} {state}")

    return variants


def build_cache_hash(
    place_key: str,
    radius: int,
    limit: int,
    bedrooms: Optional[int],
    max_price: Optional[int],
    property_type: Optional[str],
) -> str:
    raw = {
        "place": place_key,
        "radius": radius,
        "limit": limit,
        "bedrooms": bedrooms,
        "max_price": max_price,
        "property_type": (property_type or "").strip().lower(),
    }

    raw_text = json.dumps(raw, sort_keys=True)
    return hashlib.sha256(raw_text.encode("utf-8")).hexdigest()


def make_cache_key(
    place: str,
    radius: int,
    limit: int,
    bedrooms: Optional[int],
    max_price: Optional[int],
    property_type: Optional[str],
) -> str:
    """
    New primary cache key.

    Uses normalized place names so Miami FL and Miami, FL share the same cache.
    """
    normalized_place = normalize_place_for_cache(place)

    return build_cache_hash(
        place_key=normalized_place,
        radius=radius,
        limit=limit,
        bedrooms=bedrooms,
        max_price=max_price,
        property_type=property_type,
    )


def make_cache_key_candidates(
    place: str,
    radius: int,
    limit: int,
    bedrooms: Optional[int],
    max_price: Optional[int],
    property_type: Optional[str],
) -> List[str]:
    """
    Return primary normalized key first, then old legacy keys.

    Search flow should read from all candidates but save only to candidates[0].
    """
    keys = []

    def add_key(cache_key: str) -> None:
        if cache_key and cache_key not in keys:
            keys.append(cache_key)

    primary_key = make_cache_key(
        place=place,
        radius=radius,
        limit=limit,
        bedrooms=bedrooms,
        max_price=max_price,
        property_type=property_type,
    )

    add_key(primary_key)

    for place_variant in get_legacy_place_variants(place):
        legacy_key = build_cache_hash(
            place_key=place_variant,
            radius=radius,
            limit=limit,
            bedrooms=bedrooms,
            max_price=max_price,
            property_type=property_type,
        )

        add_key(legacy_key)

    return keys


def get_cached_listings(cache_key: str) -> Optional[List[Dict[str, Any]]]:
    if not CACHE_ENABLED:
        return None

    cache_file = CACHE_DIR / f"{cache_key}.json"

    if not cache_file.exists():
        return None

    try:
        with cache_file.open("r", encoding="utf-8") as file:
            payload = json.load(file)

        created_at = payload.get("created_at", 0)
        age_seconds = time.time() - created_at
        ttl_seconds = CACHE_TTL_HOURS * 60 * 60

        if age_seconds > ttl_seconds:
            return None

        listings = payload.get("listings", [])

        if isinstance(listings, list):
            return listings

        return None

    except Exception as exc:
        print("Cache read failed:", exc)
        return None


def get_cached_listings_from_candidates(
    cache_keys: List[str],
) -> Optional[List[Dict[str, Any]]]:
    """
    Try normalized key first, then legacy keys.

    If a legacy cache file is found, copy it into the new normalized key.
    This lets old cache survive while future lookups become cleaner.
    """
    if not cache_keys:
        return None

    primary_key = cache_keys[0]

    for index, cache_key in enumerate(cache_keys):
        listings = get_cached_listings(cache_key)

        if listings is None:
            continue

        if index > 0:
            save_cached_listings(primary_key, listings)

        return listings

    return None


def save_cached_listings(cache_key: str, listings: List[Dict[str, Any]]) -> None:
    if not CACHE_ENABLED:
        return

    cache_file = CACHE_DIR / f"{cache_key}.json"

    payload = {
        "created_at": time.time(),
        "count": len(listings),
        "listings": listings,
    }

    try:
        with cache_file.open("w", encoding="utf-8") as file:
            json.dump(payload, file, indent=2)
    except Exception as exc:
        print("Cache write failed:", exc)