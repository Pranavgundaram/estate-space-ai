"""Database and response schemas for real estate listings."""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict
from sqlalchemy import JSON, DateTime, Float, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Listing(Base):
    """SQLAlchemy model for the `listings` PostgreSQL table."""

    __tablename__ = "listings"
    __table_args__ = (UniqueConstraint("source", "external_id", name="uq_listing_source_external_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    external_id: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    source: Mapped[str] = mapped_column(String(50), nullable=False, default="RentCast")
    listing_type: Mapped[str] = mapped_column(String(50), nullable=False, default="rental")
    address: Mapped[str | None] = mapped_column(String(500))
    city: Mapped[str | None] = mapped_column(String(120))
    state: Mapped[str | None] = mapped_column(String(50))
    zip_code: Mapped[str | None] = mapped_column(String(20))
    price: Mapped[int | None] = mapped_column(Integer)
    bedrooms: Mapped[float | None] = mapped_column(Float)
    bathrooms: Mapped[float | None] = mapped_column(Float)
    square_footage: Mapped[int | None] = mapped_column(Integer)
    property_type: Mapped[str | None] = mapped_column(String(120))
    latitude: Mapped[float | None] = mapped_column(Float)
    longitude: Mapped[float | None] = mapped_column(Float)
    raw_data: Mapped[dict[str, Any] | None] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ListingResponse(BaseModel):
    """API response shape for a normalized listing."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    external_id: str
    source: str
    listing_type: str
    address: str | None
    city: str | None
    state: str | None
    zip_code: str | None
    price: int | None
    bedrooms: float | None
    bathrooms: float | None
    square_footage: int | None
    property_type: str | None
    latitude: float | None
    longitude: float | None


class CollectResponse(BaseModel):
    """API response shape for `/api/collect`."""

    searched_location: str
    latitude: float
    longitude: float
    number_of_listings: int
    listings: list[ListingResponse]
