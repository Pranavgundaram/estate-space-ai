# EstateSpace AI

EstateSpace AI is a real-time real estate intelligence platform that helps users search, analyze, compare, and save rental listings using location-based data, map visualization, cached live listing results, and grounded AI insights.

The platform is designed to make rental discovery more intelligent than a basic listing search. Users can search naturally, view listings on a map, compare apartments, evaluate pricing signals, save properties, and review previous searches.

## Features

### AI-Powered Rental Search

Users can search using natural language prompts such as:

```txt
show me apartments in Miami FL under 4000
show me 2 bedroom apartments in Arlington VA under 2500
show me houses in Austin TX under 3500
```

The backend parses the query, extracts intent, geocodes the location, checks cache, retrieves listings, and returns a grounded AI summary.

### Real Estate Intelligence Dashboard

The dashboard includes:

* Listing count
* Average rent
* Lowest rent
* Data source indicator
* AI market brief
* Top AI pick
* Value score
* Deal labels
* Price per square foot
* Square footage reliability checks

### Listing Map

Listings are displayed on an interactive Mapbox map with marker click support and listing detail selection.

### Deal Scoring

Each listing is enriched with:

* Value score
* Deal label
* Price per square foot
* AI insight
* Square footage reliability flag

Deal labels include:

* Best Value
* Good Deal
* Fair Value
* High Price

### Compare Apartments

Users can compare up to three properties side by side to evaluate rent, bedrooms, bathrooms, square footage, deal label, and value score.

### Saved Properties

Authenticated users can save and remove listings. Saved properties are stored in PostgreSQL and displayed in a premium Saved Property Vault section.

### Recent Searches

Search history is stored per user and duplicate repeated searches are updated instead of creating clutter.

### RentCast Safe Mode

The project supports RentCast live listing access, but live calls are protected by default.

```env
RENTCAST_LIVE_ENABLED=false
```

When safe mode is active:

* Cached live data still works
* Mock fallback still works
* RentCast API calls are blocked
* Monthly API quota is protected

## Tech Stack

### Frontend

* Next.js
* React
* TypeScript
* Mapbox GL
* CSS-in-JS styling

### Backend

* FastAPI
* SQLAlchemy
* PostgreSQL
* Passlib authentication
* JWT-based auth
* File-based RentCast cache

### AI and Data

* Ollama local LLM support
* Grounded AI response generation
* RentCast rental listings
* Mapbox geocoding
* Listing value scoring
* Cache normalization

## Project Structure

```txt
estate-space-ai/
├── backend/
│   ├── app/
│   │   ├── models/
│   │   ├── routers/
│   │   ├── services/
│   │   └── db.py
│   ├── main.py
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── app/
│   │   ├── login/
│   │   ├── signup/
│   │   └── page.tsx
│   ├── components/
│   ├── package.json
│   └── .env.example
│
├── .gitignore
└── README.md
```

## Environment Setup

### Backend Environment

Create a backend `.env` file from the example:

```powershell
copy backend\.env.example backend\.env
```

Example values:

```env
DATABASE_URL=postgresql+psycopg2://postgres:your_password@localhost:5432/estate_space_ai

MAPBOX_TOKEN=your_mapbox_token_here
RENTCAST_API_KEY=your_rentcast_api_key_here

CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000

LLM_PROVIDER=ollama
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2:latest

RENTCAST_LIVE_ENABLED=false
RENTCAST_CACHE_ENABLED=true
RENTCAST_CACHE_TTL_HOURS=168
```

### Frontend Environment

Create a frontend `.env.local` file from the example:

```powershell
copy frontend\.env.example frontend\.env.local
```

Example values:

```env
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8000
NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN=your_mapbox_public_token_here
```

## Running Locally

### 1. Start Backend

```powershell
cd backend
python -m uvicorn main:app --reload --port 8000
```

Backend runs at:

```txt
http://127.0.0.1:8000
```

Check RentCast mode:

```txt
http://127.0.0.1:8000/api/rentcast-mode
```

Expected safe mode response:

```json
{
  "rentcast_live_enabled": false,
  "safe_mode": true,
  "message": "Safe mode active. RentCast live calls are blocked."
}
```

### 2. Start Frontend

Open another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend runs at:

```txt
http://localhost:3000
```

## Main User Flow

1. Sign up
2. Log in
3. Search for rentals using natural language
4. View AI market brief
5. Explore listings on map
6. Filter and sort listings
7. Compare apartments
8. Save favorite listings
9. Review recent searches
10. Log out and log back in

## API Highlights

### Auth

```txt
POST /auth/signup
POST /auth/login
```

### Search

```txt
GET /api/ai-search
GET /api/ai-mock-search
GET /api/rentcast-mode
```

### Saved Listings

```txt
GET /api/saved-listings
POST /api/saved-listings
DELETE /api/saved-listings/{saved_listing_id}
DELETE /api/saved-listings
```

### History

```txt
GET /api/history
DELETE /api/history
```

## Current Status

EstateSpace AI is an MVP with the following completed:

* Authentication
* Premium signup page
* Premium login page
* Real estate dashboard
* Natural language search
* Cached RentCast listings
* RentCast safe mode
* Mapbox listing map
* Deal scoring
* AI market brief
* Listing comparison
* Saved properties
* Search history
* Cache normalization
* Git cleanup files

## Notes

RentCast live mode is disabled by default to protect API quota. Enable it only when intentionally testing live collection.

```env
RENTCAST_LIVE_ENABLED=true
```

Do not commit real `.env` files, API keys, database credentials, cache folders, `.next`, or `node_modules`.

## License

This project is for portfolio, learning, and MVP development purposes.
