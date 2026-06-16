from sqlalchemy import Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.sql import func

from app.db import Base


class SearchHistory(Base):
    __tablename__ = "search_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)

    query = Column(String, nullable=False)
    place = Column(String(255), nullable=True)
    radius = Column(Integer, nullable=True)
    max_price = Column(Integer, nullable=True)
    bedrooms = Column(Integer, nullable=True)
    result_count = Column(Integer, nullable=False, default=0)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
