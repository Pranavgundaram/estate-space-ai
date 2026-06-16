from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.saved_listing import SavedListing
from app.models.user import User
from app.routers.history import get_current_user


router = APIRouter(prefix="/api", tags=["saved-listings"])


class SaveListingRequest(BaseModel):
    external_id: str
    title: str
    address: str | None = None
    price: int | None = None
    bedrooms: int | None = None
    bathrooms: float | None = None
    property_type: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    image_url: str | None = None


def clean_text(value: str | None) -> str | None:
    if value is None:
        return None

    text = " ".join(str(value).strip().split())
    return text or None


def clean_external_id(value: str) -> str:
    text = clean_text(value)

    if not text:
        raise HTTPException(status_code=400, detail="external_id is required")

    return text


def saved_listing_to_dict(item: SavedListing) -> dict:
    return {
        "id": item.id,
        "external_id": item.external_id,
        "title": item.title,
        "address": item.address,
        "price": item.price,
        "bedrooms": item.bedrooms,
        "bathrooms": item.bathrooms,
        "property_type": item.property_type,
        "latitude": item.latitude,
        "longitude": item.longitude,
        "image_url": item.image_url,
        "created_at": item.created_at,
    }


@router.post("/saved-listings")
def save_listing(
    payload: SaveListingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Save or update one listing.

    Duplicate protection:
    - If the same user saves the same external_id again, update the existing row.
    - This prevents duplicate saved cards while keeping the latest title/price/image.
    """
    external_id = clean_external_id(payload.external_id)

    existing = (
        db.query(SavedListing)
        .filter(
            SavedListing.user_id == current_user.id,
            SavedListing.external_id == external_id,
        )
        .first()
    )

    if existing:
        existing.title = clean_text(payload.title) or existing.title
        existing.address = clean_text(payload.address)
        existing.price = payload.price
        existing.bedrooms = payload.bedrooms
        existing.bathrooms = payload.bathrooms
        existing.property_type = clean_text(payload.property_type)
        existing.latitude = payload.latitude
        existing.longitude = payload.longitude
        existing.image_url = clean_text(payload.image_url)

        db.commit()
        db.refresh(existing)

        return {
            "message": "Saved listing updated",
            "id": existing.id,
            "listing": saved_listing_to_dict(existing),
        }

    title = clean_text(payload.title)

    if not title:
        raise HTTPException(status_code=400, detail="title is required")

    item = SavedListing(
        user_id=current_user.id,
        external_id=external_id,
        title=title,
        address=clean_text(payload.address),
        price=payload.price,
        bedrooms=payload.bedrooms,
        bathrooms=payload.bathrooms,
        property_type=clean_text(payload.property_type),
        latitude=payload.latitude,
        longitude=payload.longitude,
        image_url=clean_text(payload.image_url),
    )

    db.add(item)
    db.commit()
    db.refresh(item)

    return {
        "message": "Listing saved",
        "id": item.id,
        "listing": saved_listing_to_dict(item),
    }


@router.get("/saved-listings")
def get_saved_listings(
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    records = (
        db.query(SavedListing)
        .filter(SavedListing.user_id == current_user.id)
        .order_by(SavedListing.created_at.desc())
        .limit(limit)
        .all()
    )

    return [saved_listing_to_dict(item) for item in records]


@router.delete("/saved-listings")
def clear_saved_listings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Clear all saved listings for the current user.
    Useful for removing old demo/mock saved data.
    """
    deleted_count = (
        db.query(SavedListing)
        .filter(SavedListing.user_id == current_user.id)
        .delete()
    )

    db.commit()

    return {
        "message": "Saved listings cleared",
        "deleted_count": deleted_count,
    }


@router.delete("/saved-listings/{external_id}")
def remove_saved_listing(
    external_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = (
        db.query(SavedListing)
        .filter(
            SavedListing.user_id == current_user.id,
            SavedListing.external_id == external_id,
        )
        .first()
    )

    if not item:
        raise HTTPException(status_code=404, detail="Saved listing not found")

    db.delete(item)
    db.commit()

    return {"message": "Listing removed"}
