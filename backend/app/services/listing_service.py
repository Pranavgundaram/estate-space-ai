"""Listing normalization and PostgreSQL upsert logic."""

from typing import Any

from sqlalchemy.orm import Session

from app.models.schemas import Listing


def save_or_update_listings(db: Session, raw_listings: list[dict[str, Any]]) -> list[Listing]:
    """Normalize RentCast data and upsert listings by source plus external ID."""
    saved_listings: list[Listing] = []

    for raw_listing in raw_listings:
        normalized = normalize_rentcast_listing(raw_listing)
        if not normalized["external_id"]:
            continue

        listing = (
            db.query(Listing)
            .filter(
                Listing.source == normalized["source"],
                Listing.external_id == normalized["external_id"],
            )
            .first()
        )

        if listing:
            for field, value in normalized.items():
                setattr(listing, field, value)
        else:
            listing = Listing(**normalized)
            db.add(listing)

        saved_listings.append(listing)

    try:
        db.commit()
    except Exception:
        db.rollback()
        raise

    for listing in saved_listings:
        db.refresh(listing)

    return saved_listings


def normalize_rentcast_listing(item: dict[str, Any]) -> dict[str, Any]:
    """Convert RentCast field names into the app's canonical listing fields."""
    return {
        "external_id": _string_value(_first_value(item, "id", "listingId", "propertyId", "formattedAddress")),
        "source": "RentCast",
        "listing_type": "rental",
        "address": _first_value(item, "formattedAddress", "addressLine1", "address"),
        "city": item.get("city"),
        "state": item.get("state"),
        "zip_code": _first_value(item, "zipCode", "zipcode", "postalCode"),
        "price": _int_value(_first_value(item, "price", "rent", "monthlyRent")),
        "bedrooms": _float_value(_first_value(item, "bedrooms", "beds")),
        "bathrooms": _float_value(_first_value(item, "bathrooms", "baths")),
        "square_footage": _int_value(_first_value(item, "squareFootage", "sqft", "livingArea")),
        "property_type": item.get("propertyType"),
        "latitude": _float_value(_first_value(item, "latitude", "lat")),
        "longitude": _float_value(_first_value(item, "longitude", "lng")),
        "raw_data": item,
    }


def _first_value(item: dict[str, Any], *keys: str) -> Any:
    """Return the first non-empty value from possible provider field names."""
    for key in keys:
        if item.get(key) not in (None, ""):
            return item[key]
    return None


def _string_value(value: Any) -> str | None:
    """Safely coerce provider IDs into strings."""
    return str(value) if value not in (None, "") else None


def _int_value(value: Any) -> int | None:
    """Safely coerce numeric provider values into integers."""
    try:
        return int(float(value)) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None


def _float_value(value: Any) -> float | None:
    """Safely coerce numeric provider values into floats."""
    try:
        return float(value) if value not in (None, "") else None
    except (TypeError, ValueError):
        return None
