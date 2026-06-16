"""Search and collection routes for the real estate data MVP."""

import os
import requests
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.schemas import CollectResponse
from app.models.search_history import SearchHistory
from app.models.user import User
from app.routers.history import get_current_user
from app.services.ai_mock_service import get_mock_listings
from app.services.geocode_service import geocode_place
from app.services.listing_analysis_service import enrich_listings_with_analysis
from app.services.listing_cache_service import (
    get_cached_listings_from_candidates,
    make_cache_key_candidates,
    save_cached_listings,
)
from app.services.listing_service import save_or_update_listings
from app.services.llm_service import (
    generate_real_estate_answer,
    get_llm_status,
    parse_search_intent,
)
from app.services.rentcast_service import (
    fetch_live_rental_cards,
    fetch_rental_listings,
)


router = APIRouter(prefix="/api", tags=["search"])


def is_rentcast_live_enabled() -> bool:
    """
    Safe default is false.

    RENTCAST_LIVE_ENABLED=false means:
    - Cached results still work.
    - Mock fallback still works.
    - RentCast live API calls are blocked.
    """
    return os.getenv("RENTCAST_LIVE_ENABLED", "false").lower() == "true"


def safe_int(value: Any, default: Optional[int] = None) -> Optional[int]:
    try:
        if value is None:
            return default
        return int(float(value))
    except Exception:
        return default


def safe_price(value: Any) -> Optional[float]:
    try:
        if value is None:
            return None

        number = float(value)

        if number <= 0:
            return None

        return number
    except Exception:
        return None


def normalize_history_text(value: Optional[str]) -> str:
    if not value:
        return ""

    text = value.strip().lower()
    text = text.replace(",", " ")
    text = " ".join(text.split())
    return text


def make_search_history_key(
    query: Optional[str],
    place: Optional[str],
    radius: Optional[int],
    max_price: Optional[int],
    bedrooms: Optional[int],
    property_type: Optional[str],
) -> Tuple[str, str, Optional[int], Optional[int], Optional[int], str]:
    return (
        normalize_history_text(query),
        normalize_history_text(place),
        radius,
        max_price,
        bedrooms,
        normalize_history_text(property_type),
    )


def save_or_update_search_history(
    db: Session,
    current_user: User,
    query: str,
    intent: Dict[str, Any],
    listings: List[Dict[str, Any]],
) -> None:
    """
    Save search history without creating duplicate repeated searches.

    If the same user repeats the same search, update the existing row and move it
    to the top instead of inserting another duplicate row.
    """
    place = intent.get("place")
    radius = safe_int(intent.get("radius"))
    max_price = safe_int(intent.get("max_price"))
    bedrooms = safe_int(intent.get("bedrooms"))
    property_type = intent.get("property_type")
    result_count = len(listings)

    new_key = make_search_history_key(
        query=query,
        place=place,
        radius=radius,
        max_price=max_price,
        bedrooms=bedrooms,
        property_type=property_type,
    )

    recent_records = (
        db.query(SearchHistory)
        .filter(SearchHistory.user_id == current_user.id)
        .order_by(SearchHistory.created_at.desc())
        .limit(100)
        .all()
    )

    existing_record = None

    for record in recent_records:
        record_key = make_search_history_key(
            query=record.query,
            place=record.place,
            radius=record.radius,
            max_price=record.max_price,
            bedrooms=record.bedrooms,
            property_type=getattr(record, "property_type", None),
        )

        if record_key == new_key:
            existing_record = record
            break

    if existing_record:
        existing_record.query = query
        existing_record.place = place
        existing_record.radius = radius
        existing_record.max_price = max_price
        existing_record.bedrooms = bedrooms
        existing_record.result_count = result_count
        existing_record.created_at = datetime.utcnow()
    else:
        history_item = SearchHistory(
            user_id=current_user.id,
            query=query,
            place=place,
            radius=radius,
            max_price=max_price,
            bedrooms=bedrooms,
            result_count=result_count,
        )
        db.add(history_item)

    db.commit()


def build_search_response(q: str) -> Dict[str, Any]:
    """
    Main AI search flow.

    1. Parse natural language query.
    2. Geocode requested location.
    3. Check normalized and legacy RentCast cache keys.
    4. If cache exists, return cached listings.
    5. If cache is missing and live mode is enabled, call RentCast once.
    6. Save live results to the primary normalized cache key.
    7. If live mode is disabled or live API returns no data, use mock fallback.
    8. Enrich listings with value score and deal insights.
    9. Generate grounded AI answer from exact backend facts.
    """
    intent = parse_search_intent(q)

    place = intent.get("place") or "Arlington, VA"
    radius = safe_int(intent.get("radius"), 10) or 10
    max_price = safe_int(intent.get("max_price"))
    bedrooms = safe_int(intent.get("bedrooms"))
    property_type = intent.get("property_type")

    normalized_intent = {
        **intent,
        "place": place,
        "radius": radius,
        "max_price": max_price,
        "bedrooms": bedrooms,
        "property_type": property_type,
    }

    location = geocode_place(place)

    cache_keys = make_cache_key_candidates(
        place=place,
        radius=radius,
        limit=25,
        bedrooms=bedrooms,
        max_price=max_price,
        property_type=property_type,
    )

    cache_key = cache_keys[0]
    cached_listings = get_cached_listings_from_candidates(cache_keys)

    if cached_listings:
        listings = cached_listings
        data_source = "cache"
    else:
        live_listings = []

        if is_rentcast_live_enabled():
            live_listings = fetch_live_rental_cards(
                latitude=location.latitude,
                longitude=location.longitude,
                radius=radius,
                limit=25,
                bedrooms=bedrooms,
                max_price=max_price,
                property_type=property_type,
                place=place,
            )

        if live_listings:
            listings = live_listings
            data_source = "rentcast_live"
            save_cached_listings(cache_key, listings)
        else:
            listings = get_mock_listings(normalized_intent)
            data_source = "mock_fallback"

    listings = enrich_listings_with_analysis(listings)

    prices = [
        price
        for price in (safe_price(item.get("price")) for item in listings)
        if price is not None
    ]

    ai_answer = generate_real_estate_answer(q, normalized_intent, listings)

    return {
        "query": q,
        "intent": normalized_intent,
        "data_source": data_source,
        "safe_mode": not is_rentcast_live_enabled(),
        "rentcast_live_enabled": is_rentcast_live_enabled(),
        "location": {
            "place": place,
            "latitude": location.latitude,
            "longitude": location.longitude,
        },
        "ai_answer": ai_answer,
        "summary": {
            "count": len(listings),
            "average_price": round(sum(prices) / len(prices), 2) if prices else None,
            "lowest_price": min(prices) if prices else None,
            "highest_price": max(prices) if prices else None,
        },
        "listings": listings,
    }


@router.get("/llm-health")
def llm_health():
    return get_llm_status()


@router.get("/rentcast-mode")
def rentcast_mode():
    live_enabled = is_rentcast_live_enabled()

    return {
        "rentcast_live_enabled": live_enabled,
        "safe_mode": not live_enabled,
        "message": (
            "RentCast live calls are enabled."
            if live_enabled
            else "Safe mode active. RentCast live calls are blocked."
        ),
    }


@router.get("/rentcast-raw-debug")
def rentcast_raw_debug(
    city: str = Query("Miami"),
    state: str = Query("FL"),
    limit: int = Query(5, ge=1, le=25),
):
    """
    Raw RentCast debug route.

    Blocked when RENTCAST_LIVE_ENABLED=false.
    This protects your monthly RentCast API calls.
    """
    if not is_rentcast_live_enabled():
        return {
            "ok": False,
            "blocked": True,
            "error": (
                "RentCast live calls are disabled. Set "
                "RENTCAST_LIVE_ENABLED=true only when intentionally testing live API."
            ),
        }

    api_key = os.getenv("RENTCAST_API_KEY")

    if not api_key or api_key == "your_rentcast_api_key_here":
        return {
            "ok": False,
            "error": "RENTCAST_API_KEY is missing or still placeholder",
        }

    url = "https://api.rentcast.io/v1/listings/rental/long-term"

    params = {
        "city": city,
        "state": state,
        "status": "Active",
        "limit": limit,
    }

    response = requests.get(
        url,
        headers={
            "accept": "application/json",
            "X-Api-Key": api_key,
        },
        params=params,
        timeout=25,
    )

    try:
        body = response.json()
    except Exception:
        body = response.text

    return {
        "ok": response.status_code == 200,
        "status_code": response.status_code,
        "request_url": response.url,
        "headers": {
            "x_total_count": response.headers.get("X-Total-Count"),
            "content_type": response.headers.get("Content-Type"),
        },
        "body_type": type(body).__name__,
        "count": len(body) if isinstance(body, list) else None,
        "sample": body[:2] if isinstance(body, list) else body,
    }


@router.get("/rentcast-debug")
def rentcast_debug(
    place: str = Query("Miami, FL", min_length=2),
    radius: int = Query(10, ge=1, le=50),
    limit: int = Query(5, ge=1, le=25),
):
    """
    Normalized RentCast debug route.

    Blocked when RENTCAST_LIVE_ENABLED=false.
    """
    if not is_rentcast_live_enabled():
        return {
            "ok": False,
            "blocked": True,
            "error": "RentCast live calls are disabled. This debug route is blocked in safe mode.",
        }

    location = geocode_place(place)

    listings = fetch_live_rental_cards(
        latitude=location.latitude,
        longitude=location.longitude,
        radius=radius,
        limit=limit,
        place=place,
    )

    listings = enrich_listings_with_analysis(listings)

    return {
        "place": place,
        "latitude": location.latitude,
        "longitude": location.longitude,
        "count": len(listings),
        "listings": listings,
    }


@router.get("/ai-test")
def ai_test(
    q: str = Query(..., min_length=2, description="Test natural language real estate search"),
):
    """
    Public test route.

    Behavior:
    cache first -> live RentCast only if enabled -> mock fallback.
    """
    return build_search_response(q)


@router.get("/ai-search")
def ai_search(
    q: str = Query(..., min_length=2, description="Natural language real estate search"),
):
    """
    Public AI search route for frontend testing.

    Behavior:
    cache first -> live RentCast only if enabled -> mock fallback.
    """
    return build_search_response(q)


@router.get("/collect", response_model=CollectResponse)
def collect_listings(
    place: str = Query(..., min_length=2, description="City or address to search around"),
    radius: int = Query(10, ge=1, le=50, description="Search radius in miles"),
    limit: int = Query(25, ge=1, le=100, description="Maximum listings to collect"),
    db: Session = Depends(get_db),
):
    """
    Live RentCast collection route.

    Blocked when RENTCAST_LIVE_ENABLED=false.
    """
    if not is_rentcast_live_enabled():
        raise HTTPException(
            status_code=403,
            detail=(
                "RentCast live collection is disabled. Set "
                "RENTCAST_LIVE_ENABLED=true only when intentionally collecting live listings."
            ),
        )

    location = geocode_place(place)

    raw_listings = fetch_rental_listings(
        latitude=location.latitude,
        longitude=location.longitude,
        radius=radius,
        limit=limit,
    )

    saved_listings = save_or_update_listings(db, raw_listings)

    return CollectResponse(
        place=place,
        latitude=location.latitude,
        longitude=location.longitude,
        count=len(saved_listings),
        listings=saved_listings,
    )


@router.get("/ai-mock-search")
def ai_mock_search(
    q: str = Query(..., min_length=2, description="Natural language real estate search"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Authenticated AI search route.
    Keeps old endpoint name so frontend does not break.

    Behavior:
    cache first -> live RentCast only if enabled -> mock fallback.

    Also saves clean search history without repeated duplicates.
    """
    response = build_search_response(q)
    intent = response["intent"]
    listings = response["listings"]

    save_or_update_search_history(
        db=db,
        current_user=current_user,
        query=q,
        intent=intent,
        listings=listings,
    )

    return response
