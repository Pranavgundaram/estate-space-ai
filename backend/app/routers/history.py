from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.db import get_db
from app.models.search_history import SearchHistory
from app.models.user import User
from app.services.auth_service import decode_access_token


router = APIRouter(prefix="/api", tags=["history"])
security = HTTPBearer()


def normalize_history_text(value: str | None) -> str:
    """
    Normalize text so small differences do not create duplicate history display.

    Examples:
    - "Miami FL" and "Miami, FL" become the same.
    - Extra spaces and uppercase/lowercase differences are ignored.
    """
    if not value:
        return ""

    text = value.strip().lower()
    text = text.replace(",", " ")
    text = " ".join(text.split())
    return text


def make_history_key(item: SearchHistory) -> tuple:
    return (
        normalize_history_text(item.query),
        normalize_history_text(item.place),
        item.radius,
        item.max_price,
        item.bedrooms,
    )


def serialize_history_item(item: SearchHistory) -> dict:
    return {
        "id": item.id,
        "query": item.query,
        "place": item.place,
        "radius": item.radius,
        "max_price": item.max_price,
        "bedrooms": item.bedrooms,
        "result_count": item.result_count,
        "created_at": item.created_at,
    }


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
):
    token = credentials.credentials
    payload = decode_access_token(token)

    if not payload:
        raise HTTPException(status_code=401, detail="Invalid token")

    user_id = payload.get("sub")

    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token payload")

    user = db.query(User).filter(User.id == int(user_id)).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return user


@router.get("/history")
def get_search_history(
    limit: int = Query(10, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Return clean recent search history.

    Behavior:
    - Latest searches first.
    - Duplicate repeated searches are hidden from the response.
    - Limit applies after deduplication.
    """
    records = (
        db.query(SearchHistory)
        .filter(SearchHistory.user_id == current_user.id)
        .order_by(SearchHistory.created_at.desc())
        .limit(limit * 5)
        .all()
    )

    seen_keys = set()
    clean_records = []

    for item in records:
        key = make_history_key(item)

        if key in seen_keys:
            continue

        seen_keys.add(key)
        clean_records.append(serialize_history_item(item))

        if len(clean_records) >= limit:
            break

    return clean_records


@router.delete("/history")
def clear_search_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(SearchHistory).filter(SearchHistory.user_id == current_user.id).delete()
    db.commit()

    return {"message": "Search history cleared"}
