from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.db import init_db

# Import models so database tables are registered before init_db()
from app.models.user import User  # noqa: F401
from app.models.search_history import SearchHistory  # noqa: F401
from app.models.saved_listing import SavedListing  # noqa: F401

from app.routers.search import router as search_router
from app.routers.auth import router as auth_router
from app.routers.history import router as history_router
from app.routers.saved_listings import router as saved_listings_router
from dotenv import load_dotenv

load_dotenv()

def get_cors_origins():
    """
    Reads allowed frontend URLs from .env.

    Local example:
    CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

    AWS example:
    CORS_ORIGINS=https://your-frontend-domain.com
    """
    origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://127.0.0.1:3000",
    )

    return [
        origin.strip()
        for origin in origins.split(",")
        if origin.strip()
    ]


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Runs when the FastAPI app starts.
    Initializes database and loads LLM config.
    """
    init_db()

    app.state.llm_provider = os.getenv("LLM_PROVIDER", "ollama")
    app.state.ollama_url = os.getenv("OLLAMA_URL", "http://localhost:11434")
    app.state.ollama_model = os.getenv("OLLAMA_MODEL", "llama3.2:3b")

    yield


app = FastAPI(
    title="EstateSpace AI API",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(search_router)
app.include_router(auth_router)
app.include_router(history_router)
app.include_router(saved_listings_router)


@app.get("/")
def root():
    return {
        "message": "EstateSpace AI API is running",
        "status": "ok",
    }


@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "EstateSpace AI API",
        "version": "0.1.0",
        "llm_provider": app.state.llm_provider,
        "ollama_url": app.state.ollama_url,
        "ollama_model": app.state.ollama_model,
    }