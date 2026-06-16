"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ListingMap from "../components/ListingMap";

type User = {
  id: number;
  full_name: string;
  email: string;
};

type HistoryItem = {
  id: number;
  query: string;
  place: string | null;
  max_price: number | null;
  bedrooms: number | null;
  result_count: number;
};

type SavedListing = {
  id: number;
  external_id: string;
  title: string;
  address: string | null;
  price: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  property_type: string | null;
  latitude: number | null;
  longitude: number | null;
  image_url: string | null;
  created_at?: string | null;
};

type Listing = {
  id: string;
  title: string;
  address: string;
  price: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  sqft?: number | null;
  property_type: string | null;
  latitude: number | null;
  longitude: number | null;
  image_url?: string | null;
  source?: string | null;
  status?: string | null;
  listed_date?: string | null;
  days_on_market?: number | null;
  price_per_sqft?: number | null;
  value_score?: number | null;
  deal_label?: string | null;
  insight?: string | null;
  sqft_reliable?: boolean | null;
};

type SearchResponse = {
  query: string;
  intent: {
    place?: string | null;
    radius?: number | null;
    max_price?: number | null;
    bedrooms?: number | null;
    property_type?: string | null;
  };
  data_source?: "rentcast_live" | "cache" | "mock_fallback" | string;
  location?: {
    place: string;
    latitude: number;
    longitude: number;
  };
  ai_answer: string;
  summary: {
    count: number;
    average_price: number | null;
    lowest_price: number | null;
    highest_price?: number | null;
  };
  listings: Listing[];
};

type SortMode =
  | "value_score"
  | "lowest_price"
  | "highest_price"
  | "price_per_sqft"
  | "days_on_market";

type DealFilter =
  | "all"
  | "best_value"
  | "good_or_better"
  | "fair_value"
  | "high_price";

const photos = [
  "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1400&q=80",
  "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?auto=format&fit=crop&w=1400&q=80",
];

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";

function getListingImage(listing: Partial<Listing>, index = 0) {
  return listing.image_url || photos[index % photos.length];
}

function formatMoney(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "N/A";
  }

  return `$${Number(value).toLocaleString()}`;
}

function formatDate(value: string | null | undefined) {
  if (!value) {
    return "N/A";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "N/A";
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getDataSourceLabel(source?: string) {
  if (source === "rentcast_live") {
    return "Live RentCast";
  }

  if (source === "cache") {
    return "Cached Live Data";
  }

  if (source === "mock_fallback") {
    return "Mock Fallback";
  }

  return "Unknown Source";
}

function getDataSourceBadgeStyle(source?: string) {
  if (source === "rentcast_live") {
    return {
      background: "#dcfce7",
      color: "#166534",
      border: "1px solid #86efac",
    };
  }

  if (source === "cache") {
    return {
      background: "#dbeafe",
      color: "#1e40af",
      border: "1px solid #93c5fd",
    };
  }

  return {
    background: "#fef3c7",
    color: "#92400e",
    border: "1px solid #fcd34d",
  };
}

function getDealBadgeStyle(label?: string | null) {
  if (label === "Best Value") {
    return {
      background: "#dcfce7",
      color: "#166534",
      border: "1px solid #86efac",
    };
  }

  if (label === "Good Deal") {
    return {
      background: "#dbeafe",
      color: "#1e40af",
      border: "1px solid #93c5fd",
    };
  }

  if (label === "High Price") {
    return {
      background: "#fee2e2",
      color: "#991b1b",
      border: "1px solid #fecaca",
    };
  }

  return {
    background: "#f1f5f9",
    color: "#475569",
    border: "1px solid #e2e8f0",
  };
}

function formatPricePerSqft(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "Sqft uncertain";
  }

  return `$${Number(value).toLocaleString()}/sqft`;
}

function formatSavedBeds(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "Any beds";
  }

  if (Number(value) === 0) {
    return "Studio";
  }

  return `${value} ${Number(value) === 1 ? "bed" : "beds"}`;
}

function formatSavedBaths(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "Any baths";
  }

  return `${value} ${Number(value) === 1 ? "bath" : "baths"}`;
}

function getSavedSourceLabel(item: SavedListing) {
  const text = `${item.external_id} ${item.title} ${item.address || ""}`.toLowerCase();

  if (text.includes("mock") || text.includes("downtown dallas")) {
    return "Demo Saved";
  }

  return "Saved Rental";
}

function getSavedMapLink(item: SavedListing) {
  if (item.latitude !== null && item.longitude !== null) {
    return `https://www.google.com/maps/search/?api=1&query=${item.latitude},${item.longitude}`;
  }

  if (item.address) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
      item.address,
    )}`;
  }

  return "https://www.google.com/maps";
}


function formatSqft(listing: Listing) {
  if (listing.sqft_reliable === false || !listing.sqft) {
    return "Sqft uncertain";
  }

  return `${Number(listing.sqft).toLocaleString()} sqft`;
}

function buildComparisonRows(listings: Listing[]) {
  return [
    {
      label: "Deal signal",
      values: listings.map((listing) => listing.deal_label || "Fair Value"),
    },
    {
      label: "Rent",
      values: listings.map((listing) => `${formatMoney(listing.price)}/mo`),
    },
    {
      label: "Beds / Baths",
      values: listings.map(
        (listing) =>
          `${listing.bedrooms ?? "Any"} beds / ${
            listing.bathrooms ?? "Any"
          } baths`,
      ),
    },
    {
      label: "Square footage",
      values: listings.map((listing) => formatSqft(listing)),
    },
    {
      label: "Price per sqft",
      values: listings.map((listing) =>
        formatPricePerSqft(listing.price_per_sqft),
      ),
    },
    {
      label: "Value score",
      values: listings.map((listing) =>
        listing.value_score === null || listing.value_score === undefined
          ? "N/A"
          : String(listing.value_score),
      ),
    },
    {
      label: "Days on market",
      values: listings.map((listing) =>
        listing.days_on_market === null || listing.days_on_market === undefined
          ? "N/A"
          : `${listing.days_on_market} days`,
      ),
    },
    {
      label: "Status",
      values: listings.map((listing) => listing.status || "N/A"),
    },
    {
      label: "AI insight",
      values: listings.map((listing) => listing.insight || "N/A"),
    },
  ];
}

function getVisibleListings(
  data: SearchResponse | null,
  sortMode: SortMode,
  dealFilter: DealFilter,
  hideUnreliableSqft: boolean,
  maxVisiblePrice: string,
) {
  if (!data) {
    return [];
  }

  let listings = [...data.listings];

  if (dealFilter === "best_value") {
    listings = listings.filter(
      (listing) => listing.deal_label === "Best Value",
    );
  }

  if (dealFilter === "good_or_better") {
    listings = listings.filter((listing) =>
      ["Best Value", "Good Deal"].includes(listing.deal_label || ""),
    );
  }

  if (dealFilter === "fair_value") {
    listings = listings.filter(
      (listing) => listing.deal_label === "Fair Value",
    );
  }

  if (dealFilter === "high_price") {
    listings = listings.filter(
      (listing) => listing.deal_label === "High Price",
    );
  }

  if (hideUnreliableSqft) {
    listings = listings.filter((listing) => listing.sqft_reliable !== false);
  }

  const maxPrice = Number(maxVisiblePrice);

  if (maxVisiblePrice.trim() && !Number.isNaN(maxPrice)) {
    listings = listings.filter((listing) =>
      listing.price === null || listing.price === undefined
        ? false
        : listing.price <= maxPrice,
    );
  }

  listings.sort((a, b) => {
    if (sortMode === "lowest_price") {
      return (
        (a.price ?? Number.POSITIVE_INFINITY) -
        (b.price ?? Number.POSITIVE_INFINITY)
      );
    }

    if (sortMode === "highest_price") {
      return (b.price ?? 0) - (a.price ?? 0);
    }

    if (sortMode === "price_per_sqft") {
      return (
        (a.price_per_sqft ?? Number.POSITIVE_INFINITY) -
        (b.price_per_sqft ?? Number.POSITIVE_INFINITY)
      );
    }

    if (sortMode === "days_on_market") {
      return (b.days_on_market ?? 0) - (a.days_on_market ?? 0);
    }

    return (b.value_score ?? 0) - (a.value_score ?? 0);
  });

  return listings;
}


function getTopValueListings(listings: Listing[], limit = 5) {
  return [...listings]
    .sort((a, b) => {
      const scoreDiff = (b.value_score ?? 0) - (a.value_score ?? 0);

      if (scoreDiff !== 0) {
        return scoreDiff;
      }

      return (
        (a.price ?? Number.POSITIVE_INFINITY) -
        (b.price ?? Number.POSITIVE_INFINITY)
      );
    })
    .slice(0, limit);
}

function countDealLabels(listings: Listing[], labels: string[]) {
  return listings.filter((listing) =>
    labels.includes(listing.deal_label || ""),
  ).length;
}

function getUnreliableSqftCount(listings: Listing[]) {
  return listings.filter((listing) => listing.sqft_reliable === false).length;
}

function getAverageValueScore(listings: Listing[]) {
  const scores = listings
    .map((listing) => listing.value_score)
    .filter((score): score is number => typeof score === "number");

  if (!scores.length) {
    return null;
  }

  return Math.round(scores.reduce((total, score) => total + score, 0) / scores.length);
}

function getPremiumPlace(data: SearchResponse | null) {
  return data?.location?.place || data?.intent?.place || "selected market";
}

function getAiConfidenceLabel(data: SearchResponse | null, listings: Listing[]) {
  if (!data || listings.length === 0) {
    return "Waiting for listing data";
  }

  if (data.data_source === "cache") {
    return `High confidence · ${listings.length} cached live listings`;
  }

  if (data.data_source === "rentcast_live") {
    return `High confidence · ${listings.length} live listings`;
  }

  return `Demo mode · ${listings.length} mock listings`;
}

export default function HomePage() {
  const router = useRouter();

  const [query, setQuery] = useState(
    "show me apartments in Miami FL under 4000",
  );
  const [data, setData] = useState<SearchResponse | null>(null);
  const [message, setMessage] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [savedListings, setSavedListings] = useState<SavedListing[]>([]);
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [compareListings, setCompareListings] = useState<Listing[]>([]);
  const selectedDetailsRef = useRef<HTMLDivElement | null>(null);
  const comparePanelRef = useRef<HTMLDivElement | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>("value_score");
  const [dealFilter, setDealFilter] = useState<DealFilter>("all");
  const [hideUnreliableSqft, setHideUnreliableSqft] = useState(false);
  const [maxVisiblePrice, setMaxVisiblePrice] = useState("");

  const quickSearches = [
    "show me apartments in Miami FL under 4000",
    "show me 2 bedroom apartments in Arlington VA under 2500",
    "show me houses in Austin TX under 3500",
  ];

  useEffect(() => {
    const token = localStorage.getItem("token");
    const savedUser = localStorage.getItem("user");

    if (!token || !savedUser) {
      router.push("/login");
      return;
    }

    setUser(JSON.parse(savedUser));
    loadHistory(token);
    loadSavedListings(token);
  }, [router]);

  async function loadHistory(token: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/history`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        return;
      }

      const result = await response.json();
      setHistory(result);
    } catch {
      console.log("Could not load history");
    }
  }

  async function loadSavedListings(token: string) {
    try {
      const response = await fetch(`${API_BASE_URL}/api/saved-listings`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        return;
      }

      const result = await response.json();
      setSavedListings(result);
    } catch {
      console.log("Could not load saved listings");
    }
  }

  async function runSearch(searchText: string) {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    const trimmedSearch = searchText.trim();

    if (!trimmedSearch) {
      setMessage("Please enter a search query.");
      return;
    }

    setQuery(trimmedSearch);
    setMessage("EstateSpace AI is analyzing live/cache listings...");
    setData(null);
    setSelectedListing(null);
    setCompareListings([]);

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/ai-mock-search?q=${encodeURIComponent(
          trimmedSearch,
        )}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const result = await response.json();

      if (!response.ok) {
        setMessage(result.detail || "Search failed");
        return;
      }

      setData(result);
      setMessage("");
      loadHistory(token);
      loadSavedListings(token);
    } catch {
      setMessage("Backend not reachable. Make sure FastAPI is running.");
    }
  }

  async function saveListing(listing: Listing, index: number) {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    const payload = {
      external_id: String(listing.id),
      title: listing.title,
      address: listing.address,
      price: listing.price,
      bedrooms: listing.bedrooms,
      bathrooms: listing.bathrooms,
      property_type: listing.property_type,
      latitude: listing.latitude,
      longitude: listing.longitude,
      image_url: getListingImage(listing, index),
    };

    const response = await fetch(`${API_BASE_URL}/api/saved-listings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      setMessage(result.detail || "Could not save listing");
      return;
    }

    setMessage(result.message);
    loadSavedListings(token);
  }

  async function removeSavedListing(externalId: string) {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    const response = await fetch(
      `${API_BASE_URL}/api/saved-listings/${encodeURIComponent(externalId)}`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

    if (response.ok) {
      setMessage("Listing removed");
      loadSavedListings(token);
    }
  }

  async function clearSavedListings() {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    const shouldClear = window.confirm(
      "Clear all saved properties? This removes saved cards from your account but does not affect live/cache listings.",
    );

    if (!shouldClear) {
      return;
    }

    const response = await fetch(`${API_BASE_URL}/api/saved-listings`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.ok) {
      setSavedListings([]);
      setMessage("Saved properties cleared");
      return;
    }

    const result = await response.json().catch(() => null);
    setMessage(result?.detail || "Could not clear saved properties");
  }

  async function clearHistory() {
    const token = localStorage.getItem("token");

    if (!token) {
      router.push("/login");
      return;
    }

    await fetch(`${API_BASE_URL}/api/history`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    setHistory([]);
  }

  function isListingSaved(listing: Listing) {
    return savedListings.some(
      (item) => item.external_id === String(listing.id),
    );
  }

  function handleLogout() {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    router.push("/login");
  }

  function openListingDetails(listing: Listing) {
    setSelectedListing(listing);

    setTimeout(() => {
      selectedDetailsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }

  function isListingCompared(listing: Listing) {
    return compareListings.some((item) => item.id === listing.id);
  }

  function toggleCompareListing(listing: Listing) {
    if (isListingCompared(listing)) {
      setCompareListings((currentListings) =>
        currentListings.filter((item) => item.id !== listing.id),
      );
      return;
    }

    if (compareListings.length >= 3) {
      setMessage(
        "You can compare up to 3 apartments at a time. Remove one to add another.",
      );
      return;
    }

    setCompareListings((currentListings) => [...currentListings, listing]);
    setMessage("");

    setTimeout(() => {
      comparePanelRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 100);
  }

  function removeCompareListing(listingId: string) {
    setCompareListings((currentListings) =>
      currentListings.filter((item) => item.id !== listingId),
    );
  }

  function clearCompareListings() {
    setCompareListings([]);
  }

  function resetFilters() {
    setSortMode("value_score");
    setDealFilter("all");
    setHideUnreliableSqft(false);
    setMaxVisiblePrice("");
    setSelectedListing(null);
  }

  const visibleListings = getVisibleListings(
    data,
    sortMode,
    dealFilter,
    hideUnreliableSqft,
    maxVisiblePrice,
  );

  const allListings = data?.listings ?? [];
  const topAiPicks = getTopValueListings(allListings, 5);
  const bestListing = topAiPicks[0] ?? null;
  const goodDealCount = countDealLabels(allListings, ["Best Value", "Good Deal"]);
  const highPriceCount = countDealLabels(allListings, ["High Price"]);
  const unreliableSqftCount = getUnreliableSqftCount(allListings);
  const averageValueScore = getAverageValueScore(allListings);
  const premiumPlace = getPremiumPlace(data);
  const aiConfidenceLabel = getAiConfidenceLabel(data, allListings);

  const comparisonRows = buildComparisonRows(compareListings);

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f4f7fb",
        fontFamily: "Arial",
        color: "#0f172a",
      }}
    >
      <section
        style={{
          minHeight: "720px",
          background:
            "linear-gradient(180deg, rgba(5,12,28,0.72), rgba(5,12,28,0.95)), url('https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&w=2000&q=80')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          color: "white",
        }}
      >
        <div style={{ maxWidth: "1220px", margin: "0 auto", padding: "28px" }}>
          <nav
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "80px",
              gap: "20px",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
              <div
                style={{
                  width: "72px",
                  height: "72px",
                  borderRadius: "24px",
                  background: "linear-gradient(135deg, white, #dbeafe)",
                  color: "#0f172a",
                  display: "grid",
                  placeItems: "center",
                  fontWeight: 1000,
                  fontSize: "28px",
                  boxShadow: "0 18px 42px rgba(0,0,0,0.3)",
                }}
              >
                ES
              </div>

              <div>
                <div
                  style={{
                    fontSize: "42px",
                    fontWeight: 1000,
                    letterSpacing: "-2px",
                    lineHeight: 1,
                  }}
                >
                  EstateSpace AI
                </div>
                <div
                  style={{
                    marginTop: "8px",
                    color: "#dbeafe",
                    fontSize: "15px",
                    letterSpacing: "3px",
                    fontWeight: 800,
                  }}
                >
                  REAL ESTATE INTELLIGENCE PLATFORM
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
              <span style={{ fontWeight: 800 }}>Search</span>
              <span style={{ fontWeight: 800 }}>Listings</span>
              <span style={{ fontWeight: 800 }}>Saved</span>

              {user && (
                <span
                  style={{
                    background: "rgba(255,255,255,0.14)",
                    border: "1px solid rgba(255,255,255,0.24)",
                    padding: "10px 14px",
                    borderRadius: "999px",
                    fontWeight: 800,
                  }}
                >
                  {user.full_name}
                </span>
              )}

              <button onClick={handleLogout} style={logoutButton}>
                Logout
              </button>
            </div>
          </nav>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: "48px",
              alignItems: "center",
            }}
          >
            <div>
              <div style={heroBadge}>PREMIUM AI RENTAL DISCOVERY</div>

              <h1
                style={{
                  fontSize: "68px",
                  lineHeight: 1.02,
                  margin: "24px 0",
                  letterSpacing: "-2px",
                }}
              >
                Find high-value rentals before the market does.
              </h1>

              <p
                style={{
                  fontSize: "19px",
                  lineHeight: 1.75,
                  color: "#dbeafe",
                  maxWidth: "680px",
                }}
              >
                Search naturally, compare price signals, save favorite listings,
                and track every search in PostgreSQL.
              </p>

              <div style={searchBox}>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      runSearch(query);
                    }
                  }}
                  placeholder="Search city, bedrooms, price..."
                  style={searchInput}
                />

                <button onClick={() => runSearch(query)} style={searchButton}>
                  Search
                </button>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "10px",
                  flexWrap: "wrap",
                  marginTop: "18px",
                }}
              >
                {quickSearches.map((item) => (
                  <button
                    key={item}
                    onClick={() => runSearch(item)}
                    style={quickSearchButton}
                  >
                    {item}
                  </button>
                ))}
              </div>

              {message && (
                <p
                  style={{
                    color: "#fef3c7",
                    marginTop: "18px",
                    fontWeight: 800,
                  }}
                >
                  {message}
                </p>
              )}
            </div>

            <div style={{ position: "relative", minHeight: "430px" }}>
              <div style={previewShell}>
                <div style={previewImage}>
                  <div style={previewCard}>
                    <h3 style={{ fontSize: "28px", margin: "0 0 6px" }}>
                      Live Rental Preview
                    </h3>
                    <p style={{ color: "#475569" }}>Miami, FL</p>
                    <strong style={{ fontSize: "22px" }}>
                      Live + cached listings protected
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div style={featureStrip}>
            <span>FEATURED INSIGHTS</span>
            <span>PRICE ANALYTICS</span>
            <span>SAVED LISTINGS</span>
            <span>AI SEARCH</span>
          </div>
        </div>
      </section>

      <section
        style={{ maxWidth: "1180px", margin: "0 auto", padding: "46px 24px" }}
      >
        {data && (
          <>
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                padding: "10px 14px",
                borderRadius: "999px",
                fontWeight: 900,
                marginBottom: "18px",
                ...getDataSourceBadgeStyle(data.data_source),
              }}
            >
              Data source: {getDataSourceLabel(data.data_source)}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "18px",
                marginBottom: "28px",
              }}
            >
              <div style={statCard}>
                <p style={label}>Listings found</p>
                <h2>{data.summary.count}</h2>
              </div>

              <div style={statCard}>
                <p style={label}>Visible after filters</p>
                <h2>{visibleListings.length}</h2>
              </div>

              <div style={statCard}>
                <p style={label}>Comparing</p>
                <h2>{compareListings.length}/3</h2>
              </div>

              <div style={statCard}>
                <p style={label}>Average price</p>
                <h2>{formatMoney(data.summary.average_price)}</h2>
              </div>

              <div style={statCard}>
                <p style={label}>Lowest price</p>
                <h2>{formatMoney(data.summary.lowest_price)}</h2>
              </div>

              <div style={statCard}>
                <p style={label}>Saved properties</p>
                <h2>{savedListings.length}</h2>
              </div>
            </div>

            <div style={premiumAiPanel}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "18px",
                  flexWrap: "wrap",
                  alignItems: "flex-start",
                }}
              >
                <div>
                  <div style={aiEyebrow}>AI MARKET BRIEF</div>
                  <h2
                    style={{
                      margin: "10px 0 8px",
                      fontSize: "36px",
                      letterSpacing: "-1px",
                    }}
                  >
                    Premium rental intelligence for {premiumPlace}
                  </h2>
                  <p
                    style={{
                      color: "#cbd5e1",
                      lineHeight: 1.7,
                      margin: 0,
                      maxWidth: "760px",
                      fontWeight: 700,
                    }}
                  >
                    A grounded, data-only brief using the listings already loaded
                    in your search. No extra RentCast calls are used here.
                  </p>
                </div>

                <div style={aiConfidenceBadge}>{aiConfidenceLabel}</div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                  gap: "16px",
                  marginTop: "26px",
                }}
              >
                <div style={aiMetricCard}>
                  <p style={aiMetricLabel}>Best signal</p>
                  <h3 style={aiMetricValue}>
                    {bestListing?.deal_label || "N/A"}
                  </h3>
                  <p style={aiMetricNote}>
                    {bestListing
                      ? `${bestListing.address} · score ${bestListing.value_score ?? "N/A"}`
                      : "Run a search to generate a top pick."}
                  </p>
                </div>

                <div style={aiMetricCard}>
                  <p style={aiMetricLabel}>Deal candidates</p>
                  <h3 style={aiMetricValue}>{goodDealCount}</h3>
                  <p style={aiMetricNote}>Best Value + Good Deal listings</p>
                </div>

                <div style={aiMetricCard}>
                  <p style={aiMetricLabel}>Average score</p>
                  <h3 style={aiMetricValue}>{averageValueScore ?? "N/A"}</h3>
                  <p style={aiMetricNote}>Backend value score average</p>
                </div>

                <div style={aiMetricCard}>
                  <p style={aiMetricLabel}>Risk flags</p>
                  <h3 style={aiMetricValue}>{unreliableSqftCount}</h3>
                  <p style={aiMetricNote}>Listings with uncertain sqft</p>
                </div>
              </div>

              {bestListing && (
                <div style={aiBestPickCard}>
                  <div>
                    <div style={aiEyebrowDark}>TOP AI PICK</div>
                    <h3 style={{ margin: "8px 0", fontSize: "26px" }}>
                      {bestListing.address}
                    </h3>
                    <p style={{ color: "#475569", lineHeight: 1.65, margin: 0 }}>
                      {formatMoney(bestListing.price)}/mo · {formatSqft(bestListing)} · {formatPricePerSqft(bestListing.price_per_sqft)} · {bestListing.days_on_market ?? "N/A"} days on market
                    </p>
                    <p
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "16px",
                        padding: "12px",
                        margin: "14px 0 0",
                        color: "#334155",
                        fontWeight: 800,
                        lineHeight: 1.55,
                      }}
                    >
                      {bestListing.insight || "Strongest value score in this result set."}
                    </p>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gap: "10px",
                      alignContent: "start",
                      minWidth: "170px",
                    }}
                  >
                    <span
                      style={{
                        ...getDealBadgeStyle(bestListing.deal_label),
                        borderRadius: "999px",
                        padding: "10px 14px",
                        fontWeight: 1000,
                        textAlign: "center",
                      }}
                    >
                      {bestListing.deal_label || "Fair Value"}
                    </span>
                    <span style={aiScorePill}>Score {bestListing.value_score ?? "N/A"}</span>
                    <button
                      onClick={() => openListingDetails(bestListing)}
                      style={aiPrimaryButton}
                    >
                      Open Details
                    </button>
                    <button
                      onClick={() => toggleCompareListing(bestListing)}
                      style={aiSecondaryButton}
                    >
                      {isListingCompared(bestListing) ? "Remove Compare" : "Compare Pick"}
                    </button>
                  </div>
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
                  gap: "16px",
                  marginTop: "18px",
                }}
              >
                {topAiPicks.slice(0, 3).map((listing, index) => (
                  <div key={listing.id} style={aiPickCard}>
                    <div style={aiPickRank}>#{index + 1}</div>
                    <h4 style={{ margin: "0 0 8px", lineHeight: 1.35 }}>
                      {listing.address}
                    </h4>
                    <p style={{ color: "#64748b", margin: "0 0 12px", lineHeight: 1.5 }}>
                      {formatMoney(listing.price)}/mo · {listing.bedrooms ?? "Any"} beds · {formatPricePerSqft(listing.price_per_sqft)}
                    </p>
                    <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                      <span
                        style={{
                          ...getDealBadgeStyle(listing.deal_label),
                          borderRadius: "999px",
                          padding: "7px 10px",
                          fontWeight: 900,
                          fontSize: "12px",
                        }}
                      >
                        {listing.deal_label || "Fair Value"}
                      </span>
                      <span style={miniBadge}>Score: {listing.value_score ?? "N/A"}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: "16px",
                  marginTop: "18px",
                }}
              >
                <div style={aiActionCard}>
                  <h3 style={{ marginTop: 0 }}>Decision signal</h3>
                  <p style={{ color: "#475569", lineHeight: 1.7, marginBottom: 0 }}>
                    Start with the highest score, then verify the unit condition,
                    actual sqft, fees, parking, pet policy, and commute fit.
                  </p>
                </div>

                <div style={aiActionCard}>
                  <h3 style={{ marginTop: 0 }}>Price caution</h3>
                  <p style={{ color: "#475569", lineHeight: 1.7, marginBottom: 0 }}>
                    {highPriceCount} listing(s) are marked High Price. Use them as
                    comparison anchors, not first-choice value picks.
                  </p>
                </div>
              </div>

              <details style={aiNarrativeBox}>
                <summary style={aiNarrativeSummary}>
                  Open full grounded AI narrative
                </summary>
                <p
                  style={{
                    lineHeight: 1.8,
                    color: "#334155",
                    whiteSpace: "pre-line",
                    marginBottom: 0,
                  }}
                >
                  {data.ai_answer}
                </p>
              </details>
            </div>

            <div style={{ ...panel, marginTop: "28px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "16px",
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <div>
                  <h2 style={{ margin: 0 }}>Sort & Filter Listings</h2>
                  <p style={{ color: "#64748b", marginBottom: 0 }}>
                    Showing {visibleListings.length} of {data.listings.length}{" "}
                    listings. These controls only rearrange loaded data, so they
                    do not use RentCast calls.
                  </p>
                </div>

                <button onClick={resetFilters} style={closeButton}>
                  Reset Filters
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "16px",
                  marginTop: "22px",
                }}
              >
                <label style={filterLabel}>
                  Sort by
                  <select
                    value={sortMode}
                    onChange={(event) => {
                      setSortMode(event.target.value as SortMode);
                      setSelectedListing(null);
                    }}
                    style={filterControl}
                  >
                    <option value="value_score">Best Value Score</option>
                    <option value="lowest_price">Lowest Price</option>
                    <option value="highest_price">Highest Price</option>
                    <option value="price_per_sqft">Lowest Price/sqft</option>
                    <option value="days_on_market">Most Days on Market</option>
                  </select>
                </label>

                <label style={filterLabel}>
                  Deal filter
                  <select
                    value={dealFilter}
                    onChange={(event) => {
                      setDealFilter(event.target.value as DealFilter);
                      setSelectedListing(null);
                    }}
                    style={filterControl}
                  >
                    <option value="all">All Deals</option>
                    <option value="best_value">Best Value only</option>
                    <option value="good_or_better">Good Deal or Better</option>
                    <option value="fair_value">Fair Value only</option>
                    <option value="high_price">High Price only</option>
                  </select>
                </label>

                <label style={filterLabel}>
                  Max visible price
                  <input
                    value={maxVisiblePrice}
                    onChange={(event) => {
                      setMaxVisiblePrice(event.target.value);
                      setSelectedListing(null);
                    }}
                    placeholder="Example: 2500"
                    inputMode="numeric"
                    style={filterControl}
                  />
                </label>

                <label
                  style={{
                    ...filterLabel,
                    justifyContent: "center",
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    borderRadius: "18px",
                    padding: "14px",
                  }}
                >
                  <span
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      fontWeight: 900,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={hideUnreliableSqft}
                      onChange={(event) => {
                        setHideUnreliableSqft(event.target.checked);
                        setSelectedListing(null);
                      }}
                      style={{ width: "18px", height: "18px" }}
                    />
                    Hide unreliable sqft
                  </span>
                </label>
              </div>
            </div>

            <div style={{ marginTop: "28px", marginBottom: "34px" }}>
              <h2 style={{ fontSize: "34px", marginBottom: "18px" }}>
                Listing Map
              </h2>

              <ListingMap
                listings={visibleListings}
                center={
                  data.location
                    ? {
                        latitude: data.location.latitude,
                        longitude: data.location.longitude,
                      }
                    : undefined
                }
                onSelectListing={(listing) => openListingDetails(listing)}
              />
            </div>

            {selectedListing && (
              <div
                ref={selectedDetailsRef}
                style={{
                  ...panel,
                  marginTop: "24px",
                  border: "2px solid #2563eb",
                }}
              >
                <h2>{selectedListing.title}</h2>
                <p style={{ color: "#64748b" }}>{selectedListing.address}</p>
                <h3>{formatMoney(selectedListing.price)}/month</h3>

                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    margin: "12px 0 18px",
                  }}
                >
                  <span
                    style={{
                      ...getDealBadgeStyle(selectedListing.deal_label),
                      borderRadius: "999px",
                      padding: "8px 12px",
                      fontWeight: 900,
                    }}
                  >
                    {selectedListing.deal_label || "Fair Value"}
                  </span>
                  <span style={miniBadge}>
                    Score: {selectedListing.value_score ?? "N/A"}
                  </span>
                  <span style={miniBadge}>
                    Price/sqft:{" "}
                    {formatPricePerSqft(selectedListing.price_per_sqft)}
                  </span>
                </div>

                <p>
                  {selectedListing.bedrooms ?? "Any"} beds -{" "}
                  {selectedListing.bathrooms ?? "Any"} baths
                  {selectedListing.sqft
                    ? ` - ${selectedListing.sqft} sqft`
                    : ""}{" "}
                  - {selectedListing.property_type || "Rental"}
                </p>

                {selectedListing.insight && (
                  <p
                    style={{
                      background: "#fff7ed",
                      border: "1px solid #fed7aa",
                      color: "#9a3412",
                      padding: "12px",
                      borderRadius: "16px",
                      fontWeight: 800,
                    }}
                  >
                    AI Insight: {selectedListing.insight}
                  </p>
                )}
                <p>
                  Status: {selectedListing.status || "N/A"} | Listed:{" "}
                  {formatDate(selectedListing.listed_date)} | Days on market:{" "}
                  {selectedListing.days_on_market ?? "N/A"}
                </p>
                <p>
                  Location: {selectedListing.latitude},{" "}
                  {selectedListing.longitude}
                </p>
                <div
                  style={{
                    display: "flex",
                    gap: "10px",
                    flexWrap: "wrap",
                    marginTop: "16px",
                  }}
                >
                  <button
                    onClick={() => toggleCompareListing(selectedListing)}
                    style={{
                      ...compareButton,
                      background: isListingCompared(selectedListing)
                        ? "#2563eb"
                        : "#eef2ff",
                      color: isListingCompared(selectedListing)
                        ? "white"
                        : "#1e40af",
                      border: isListingCompared(selectedListing)
                        ? "1px solid #2563eb"
                        : "1px solid #bfdbfe",
                    }}
                  >
                    {isListingCompared(selectedListing)
                      ? "Remove from Compare"
                      : "Compare Apartment"}
                  </button>

                  <button
                    onClick={() => setSelectedListing(null)}
                    style={closeButton}
                  >
                    Close Details
                  </button>
                </div>
              </div>
            )}

            {compareListings.length > 0 && (
              <div
                ref={comparePanelRef}
                style={{
                  ...panel,
                  marginTop: "28px",
                  border: "2px solid #c7d2fe",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "16px",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <h2 style={{ margin: 0 }}>Compare Apartments</h2>
                    <p style={{ color: "#64748b", marginBottom: 0 }}>
                      Comparing {compareListings.length} of 3 apartments. This
                      is frontend-only and does not use RentCast calls.
                    </p>
                  </div>

                  <button onClick={clearCompareListings} style={closeButton}>
                    Clear Comparison
                  </button>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                    gap: "16px",
                    marginTop: "22px",
                  }}
                >
                  {compareListings.map((listing, index) => (
                    <div key={listing.id} style={compareCard}>
                      <div
                        style={{
                          height: "130px",
                          borderRadius: "18px",
                          background:
                            "linear-gradient(180deg, rgba(0,0,0,0.08), rgba(0,0,0,0.45)), url('" +
                            getListingImage(listing, index) +
                            "')",
                          backgroundSize: "cover",
                          backgroundPosition: "center",
                          marginBottom: "14px",
                        }}
                      />

                      <h3 style={{ margin: "0 0 8px" }}>{listing.title}</h3>
                      <p style={{ color: "#64748b", minHeight: "42px" }}>
                        {listing.address}
                      </p>

                      <div
                        style={{
                          display: "flex",
                          gap: "8px",
                          flexWrap: "wrap",
                          margin: "12px 0",
                        }}
                      >
                        <span
                          style={{
                            ...getDealBadgeStyle(listing.deal_label),
                            borderRadius: "999px",
                            padding: "7px 10px",
                            fontWeight: 900,
                            fontSize: "12px",
                          }}
                        >
                          {listing.deal_label || "Fair Value"}
                        </span>
                        <span style={miniBadge}>
                          Score: {listing.value_score ?? "N/A"}
                        </span>
                        <span style={miniBadge}>
                          {formatMoney(listing.price)}/mo
                        </span>
                      </div>

                      <button
                        onClick={() => removeCompareListing(listing.id)}
                        style={removeCompareButton}
                      >
                        Remove from Compare
                      </button>
                    </div>
                  ))}
                </div>

                {compareListings.length < 2 ? (
                  <p
                    style={{
                      background: "#eff6ff",
                      border: "1px solid #bfdbfe",
                      color: "#1e40af",
                      padding: "14px",
                      borderRadius: "16px",
                      fontWeight: 900,
                      marginTop: "18px",
                    }}
                  >
                    Add at least one more apartment to see a side-by-side
                    comparison table.
                  </p>
                ) : (
                  <div style={{ overflowX: "auto", marginTop: "24px" }}>
                    <table style={compareTable}>
                      <thead>
                        <tr>
                          <th style={compareTableHeader}>Metric</th>
                          {compareListings.map((listing) => (
                            <th key={listing.id} style={compareTableHeader}>
                              {listing.address}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {comparisonRows.map((row) => (
                          <tr key={row.label}>
                            <td style={compareMetricCell}>{row.label}</td>
                            {row.values.map((value, valueIndex) => (
                              <td
                                key={`${row.label}-${compareListings[valueIndex]?.id}`}
                                style={compareValueCell}
                              >
                                {value}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            <h2 style={{ fontSize: "38px", marginTop: "38px" }}>
              Featured Listings
            </h2>

            {visibleListings.length === 0 && (
              <div style={{ ...panel, marginBottom: "24px" }}>
                No listings match the current filters. Try resetting filters or
                increasing max price.
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(330px, 1fr))",
                gap: "24px",
              }}
            >
              {visibleListings.map((listing, index) => (
                <div key={listing.id} style={listingCard}>
                  <div
                    style={{
                      height: "280px",
                      background:
                        "linear-gradient(180deg, rgba(0,0,0,0.08), rgba(0,0,0,0.45)), url('" +
                        getListingImage(listing, index) +
                        "')",
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      position: "relative",
                    }}
                  >
                    <span style={typeBadge}>
                      {listing.property_type || "Rental"}
                    </span>
                    <span style={priceBadge}>
                      {formatMoney(listing.price)}/mo
                    </span>
                  </div>

                  <div style={{ padding: "24px" }}>
                    <h2 style={{ margin: "0 0 8px" }}>{listing.title}</h2>
                    <p style={{ color: "#64748b" }}>{listing.address}</p>

                    <p style={{ fontWeight: 800 }}>
                      {listing.bedrooms ?? "Any"} beds -{" "}
                      {listing.bathrooms ?? "Any"} baths
                      {listing.sqft ? ` - ${listing.sqft} sqft` : ""}
                    </p>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(130px, 1fr))",
                        gap: "10px",
                        margin: "16px 0",
                      }}
                    >
                      <div
                        style={{
                          ...getDealBadgeStyle(listing.deal_label),
                          borderRadius: "16px",
                          padding: "12px",
                          fontWeight: 900,
                          textAlign: "center",
                        }}
                      >
                        {listing.deal_label || "Fair Value"}
                      </div>

                      <div
                        style={{
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          borderRadius: "16px",
                          padding: "12px",
                          fontWeight: 900,
                          textAlign: "center",
                          color: "#0f172a",
                        }}
                      >
                        Score: {listing.value_score ?? "N/A"}
                      </div>

                      <div
                        style={{
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          borderRadius: "16px",
                          padding: "12px",
                          fontWeight: 900,
                          textAlign: "center",
                          color: "#0f172a",
                        }}
                      >
                        {formatPricePerSqft(listing.price_per_sqft)}
                      </div>
                    </div>

                    {listing.insight && (
                      <p
                        style={{
                          background:
                            listing.sqft_reliable === false
                              ? "#fff7ed"
                              : "#f8fafc",
                          border:
                            listing.sqft_reliable === false
                              ? "1px solid #fed7aa"
                              : "1px solid #e2e8f0",
                          color:
                            listing.sqft_reliable === false
                              ? "#9a3412"
                              : "#334155",
                          padding: "12px",
                          borderRadius: "16px",
                          fontWeight: 800,
                          lineHeight: 1.5,
                        }}
                      >
                        AI Insight: {listing.insight}
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        gap: "8px",
                        flexWrap: "wrap",
                        marginBottom: "14px",
                      }}
                    >
                      {listing.status && (
                        <span style={miniBadge}>Status: {listing.status}</span>
                      )}

                      {listing.days_on_market !== undefined &&
                        listing.days_on_market !== null && (
                          <span style={miniBadge}>
                            {listing.days_on_market} days on market
                          </span>
                        )}

                      {listing.listed_date && (
                        <span style={miniBadge}>
                          Listed {formatDate(listing.listed_date)}
                        </span>
                      )}

                      {listing.source && (
                        <span style={miniBadge}>Source: {listing.source}</span>
                      )}
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, 1fr)",
                        gap: "10px",
                      }}
                    >
                      <button
                        onClick={() => openListingDetails(listing)}
                        style={detailsButton}
                      >
                        View Details
                      </button>

                      <button
                        onClick={() => toggleCompareListing(listing)}
                        style={{
                          ...compareButton,
                          background: isListingCompared(listing)
                            ? "#2563eb"
                            : "#eef2ff",
                          color: isListingCompared(listing)
                            ? "white"
                            : "#1e40af",
                          border: isListingCompared(listing)
                            ? "1px solid #2563eb"
                            : "1px solid #bfdbfe",
                        }}
                      >
                        {isListingCompared(listing) ? "Added" : "Compare"}
                      </button>

                      <button
                        onClick={() => saveListing(listing, index)}
                        disabled={isListingSaved(listing)}
                        style={{
                          ...saveButton,
                          background: isListingSaved(listing)
                            ? "#16a34a"
                            : "#f97316",
                          cursor: isListingSaved(listing)
                            ? "default"
                            : "pointer",
                        }}
                      >
                        {isListingSaved(listing) ? "Saved" : "Save Listing"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        <section style={{ ...panel, marginTop: "34px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "18px",
              alignItems: "flex-start",
              flexWrap: "wrap",
              marginBottom: "20px",
            }}
          >
            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 12px",
                  borderRadius: "999px",
                  background: "#ecfeff",
                  color: "#155e75",
                  border: "1px solid #a5f3fc",
                  fontWeight: 1000,
                  marginBottom: "12px",
                }}
              >
                SAVED PROPERTY VAULT
              </div>

              <h2 style={{ margin: 0, fontSize: "34px" }}>
                Saved Properties
              </h2>
              <p style={{ color: "#64748b", maxWidth: "680px" }}>
                Your bookmarked rentals from PostgreSQL. Save promising apartments,
                remove old demo entries, and keep your shortlist clean while you compare.
              </p>
            </div>

            {savedListings.length > 0 && (
              <button onClick={clearSavedListings} style={dangerOutlineButton}>
                Clear Saved Properties
              </button>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "14px",
              marginBottom: "22px",
            }}
          >
            <div style={savedSummaryCard}>
              <p style={label}>Saved count</p>
              <h3 style={{ margin: "8px 0 0", fontSize: "28px" }}>
                {savedListings.length}
              </h3>
            </div>

            <div style={savedSummaryCard}>
              <p style={label}>Lowest saved rent</p>
              <h3 style={{ margin: "8px 0 0", fontSize: "28px" }}>
                {formatMoney(
                  savedListings
                    .map((item) => item.price)
                    .filter((price): price is number => price !== null)
                    .sort((a, b) => a - b)[0],
                )}
              </h3>
            </div>

            <div style={savedSummaryCard}>
              <p style={label}>Saved source</p>
              <h3 style={{ margin: "8px 0 0", fontSize: "22px" }}>
                PostgreSQL
              </h3>
            </div>
          </div>

          {savedListings.length === 0 ? (
            <div style={savedEmptyState}>
              <h3 style={{ margin: "0 0 8px", fontSize: "26px" }}>
                No saved properties yet
              </h3>
              <p style={{ color: "#64748b", margin: 0 }}>
                Click Save Listing on any rental card to build your shortlist.
                Your saved properties will appear here like a tidy little deal vault.
              </p>
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: "20px",
              }}
            >
              {savedListings.map((item, index) => (
                <div key={item.id} style={premiumSavedCard}>
                  <div
                    style={{
                      height: "190px",
                      borderRadius: "22px",
                      background:
                        "linear-gradient(180deg, rgba(2,6,23,0.08), rgba(2,6,23,0.68)), url('" +
                        (item.image_url || photos[index % photos.length]) +
                        "')",
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                      marginBottom: "18px",
                      position: "relative",
                      overflow: "hidden",
                    }}
                  >
                    <span style={typeBadge}>
                      {item.property_type || "Rental"}
                    </span>
                    <span style={priceBadge}>
                      {formatMoney(item.price)}/mo
                    </span>
                  </div>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "12px",
                      alignItems: "flex-start",
                      marginBottom: "10px",
                    }}
                  >
                    <h3 style={{ margin: 0, fontSize: "22px", lineHeight: 1.25 }}>
                      {item.title}
                    </h3>
                    <span
                      style={{
                        background: "#eef2ff",
                        color: "#3730a3",
                        border: "1px solid #c7d2fe",
                        borderRadius: "999px",
                        padding: "6px 9px",
                        fontSize: "11px",
                        fontWeight: 1000,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {getSavedSourceLabel(item)}
                    </span>
                  </div>

                  <p style={{ color: "#64748b", lineHeight: 1.55 }}>
                    {item.address || "Address unavailable"}
                  </p>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                      gap: "10px",
                      margin: "16px 0",
                    }}
                  >
                    <div style={savedMetricBox}>
                      <span style={savedMetricLabel}>Beds</span>
                      <strong>{formatSavedBeds(item.bedrooms)}</strong>
                    </div>

                    <div style={savedMetricBox}>
                      <span style={savedMetricLabel}>Baths</span>
                      <strong>{formatSavedBaths(item.bathrooms)}</strong>
                    </div>

                    <div style={savedMetricBox}>
                      <span style={savedMetricLabel}>Rent</span>
                      <strong>{formatMoney(item.price)}/mo</strong>
                    </div>

                    <div style={savedMetricBox}>
                      <span style={savedMetricLabel}>Saved</span>
                      <strong>{formatDate(item.created_at)}</strong>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: "10px",
                    }}
                  >
                    <a
                      href={getSavedMapLink(item)}
                      target="_blank"
                      rel="noreferrer"
                      style={savedMapButton}
                    >
                      Open Map
                    </a>

                    <button
                      onClick={() => removeSavedListing(item.external_id)}
                      style={removeButton}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={{ ...panel, marginTop: "34px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "16px",
            }}
          >
            <div>
              <h2 style={{ margin: 0 }}>Recent Searches</h2>
              <p style={{ color: "#64748b" }}>
                Saved user activity from PostgreSQL.
              </p>
            </div>

            <button onClick={clearHistory} style={closeButton}>
              Clear History
            </button>
          </div>

          {history.length === 0 ? (
            <p style={{ color: "#64748b" }}>No searches saved yet.</p>
          ) : (
            <div style={{ display: "grid", gap: "12px" }}>
              {history.map((item) => (
                <div key={item.id} style={historyCard}>
                  <strong>{item.query}</strong>
                  <p style={{ color: "#64748b", marginBottom: 0 }}>
                    Place: {item.place || "N/A"} - Bedrooms:{" "}
                    {item.bedrooms || "Any"} - Max price:{" "}
                    {item.max_price ? formatMoney(item.max_price) : "Any"} -
                    Results: {item.result_count}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </section>
    </main>
  );
}

const heroBadge = {
  display: "inline-block",
  padding: "10px 16px",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.14)",
  border: "1px solid rgba(255,255,255,0.25)",
  color: "#fef3c7",
  fontWeight: 900,
};

const searchBox = {
  background: "white",
  borderRadius: "28px",
  padding: "12px",
  display: "flex",
  gap: "10px",
  marginTop: "32px",
  boxShadow: "0 32px 90px rgba(0,0,0,0.45)",
};

const searchInput = {
  flex: 1,
  border: "none",
  outline: "none",
  padding: "18px",
  fontSize: "16px",
  color: "#0f172a",
};

const searchButton = {
  background: "#f97316",
  color: "white",
  border: "none",
  borderRadius: "20px",
  padding: "0 30px",
  fontWeight: 1000,
  cursor: "pointer",
};

const quickSearchButton = {
  background: "rgba(255,255,255,0.14)",
  border: "1px solid rgba(255,255,255,0.25)",
  color: "#e0f2fe",
  borderRadius: "999px",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 800,
};

const logoutButton = {
  padding: "12px 20px",
  borderRadius: "999px",
  border: "none",
  background: "#f97316",
  color: "white",
  fontWeight: 900,
  cursor: "pointer",
};

const previewShell = {
  background: "#020617",
  border: "10px solid #111827",
  borderRadius: "32px",
  padding: "18px",
  boxShadow: "0 44px 110px rgba(0,0,0,0.55)",
};

const previewImage = {
  height: "330px",
  borderRadius: "22px",
  background:
    "linear-gradient(180deg, rgba(0,0,0,0.12), rgba(0,0,0,0.48)), url('https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80')",
  backgroundSize: "cover",
  backgroundPosition: "center",
  position: "relative" as const,
};

const previewCard = {
  position: "absolute" as const,
  left: "24px",
  right: "24px",
  bottom: "24px",
  background: "rgba(255,255,255,0.92)",
  color: "#0f172a",
  borderRadius: "22px",
  padding: "22px",
};

const featureStrip = {
  marginTop: "72px",
  display: "flex",
  gap: "34px",
  justifyContent: "center",
  color: "#dbeafe",
  letterSpacing: "2px",
  fontWeight: 1000,
  flexWrap: "wrap" as const,
};

const statCard = {
  background: "white",
  borderRadius: "24px",
  padding: "24px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 20px 50px rgba(15,23,42,0.08)",
};

const panel = {
  background: "white",
  borderRadius: "26px",
  padding: "26px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 20px 50px rgba(15,23,42,0.08)",
};


const premiumAiPanel = {
  background: "linear-gradient(135deg, #020617, #0f172a 52%, #1e3a8a)",
  borderRadius: "30px",
  padding: "28px",
  border: "1px solid rgba(191,219,254,0.28)",
  boxShadow: "0 28px 80px rgba(15,23,42,0.24)",
  color: "white",
};

const aiEyebrow = {
  display: "inline-flex",
  padding: "8px 12px",
  borderRadius: "999px",
  background: "rgba(255,255,255,0.1)",
  border: "1px solid rgba(255,255,255,0.18)",
  color: "#bfdbfe",
  fontWeight: 1000,
  letterSpacing: "2px",
  fontSize: "12px",
};

const aiEyebrowDark = {
  display: "inline-flex",
  padding: "7px 10px",
  borderRadius: "999px",
  background: "#eff6ff",
  color: "#1e40af",
  fontWeight: 1000,
  letterSpacing: "1.5px",
  fontSize: "11px",
};

const aiConfidenceBadge = {
  background: "rgba(34,197,94,0.14)",
  border: "1px solid rgba(134,239,172,0.4)",
  color: "#bbf7d0",
  padding: "12px 14px",
  borderRadius: "999px",
  fontWeight: 1000,
};

const aiMetricCard = {
  background: "rgba(255,255,255,0.1)",
  border: "1px solid rgba(255,255,255,0.18)",
  borderRadius: "22px",
  padding: "18px",
};

const aiMetricLabel = {
  color: "#bfdbfe",
  margin: 0,
  fontWeight: 900,
  fontSize: "13px",
};

const aiMetricValue = {
  margin: "10px 0 6px",
  fontSize: "30px",
  color: "white",
};

const aiMetricNote = {
  color: "#cbd5e1",
  margin: 0,
  lineHeight: 1.45,
  fontWeight: 700,
};

const aiBestPickCard = {
  marginTop: "20px",
  background: "white",
  color: "#0f172a",
  borderRadius: "26px",
  padding: "22px",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  gap: "20px",
  border: "1px solid #bfdbfe",
};

const aiScorePill = {
  borderRadius: "999px",
  padding: "10px 14px",
  background: "#0f172a",
  color: "white",
  textAlign: "center" as const,
  fontWeight: 1000,
};

const aiPrimaryButton = {
  padding: "12px 14px",
  borderRadius: "14px",
  border: "none",
  background: "#f97316",
  color: "white",
  fontWeight: 1000,
  cursor: "pointer",
};

const aiSecondaryButton = {
  padding: "12px 14px",
  borderRadius: "14px",
  border: "1px solid #bfdbfe",
  background: "#eff6ff",
  color: "#1e40af",
  fontWeight: 1000,
  cursor: "pointer",
};

const aiPickCard = {
  background: "rgba(255,255,255,0.96)",
  color: "#0f172a",
  borderRadius: "22px",
  padding: "18px",
  border: "1px solid rgba(255,255,255,0.72)",
  position: "relative" as const,
};

const aiPickRank = {
  position: "absolute" as const,
  right: "14px",
  top: "14px",
  background: "#0f172a",
  color: "white",
  borderRadius: "999px",
  padding: "6px 10px",
  fontWeight: 1000,
  fontSize: "12px",
};

const aiActionCard = {
  background: "rgba(255,255,255,0.1)",
  border: "1px solid rgba(255,255,255,0.18)",
  borderRadius: "22px",
  padding: "18px",
  color: "white",
};

const aiNarrativeBox = {
  marginTop: "18px",
  background: "white",
  color: "#0f172a",
  borderRadius: "22px",
  padding: "18px",
  border: "1px solid #dbeafe",
};

const aiNarrativeSummary = {
  cursor: "pointer",
  fontWeight: 1000,
  color: "#1e40af",
};

const listingCard = {
  background: "white",
  borderRadius: "28px",
  overflow: "hidden",
  border: "1px solid #e2e8f0",
  boxShadow: "0 24px 60px rgba(15,23,42,0.1)",
};

const savedSummaryCard = {
  background: "linear-gradient(135deg, #f8fafc, #eef2ff)",
  borderRadius: "20px",
  padding: "18px",
  border: "1px solid #dbeafe",
};

const savedEmptyState = {
  background: "linear-gradient(135deg, #f8fafc, #fff7ed)",
  border: "1px dashed #cbd5e1",
  borderRadius: "24px",
  padding: "26px",
};

const premiumSavedCard = {
  background: "white",
  borderRadius: "28px",
  padding: "18px",
  border: "1px solid #e2e8f0",
  boxShadow: "0 22px 54px rgba(15,23,42,0.09)",
};

const savedMetricBox = {
  background: "#f8fafc",
  border: "1px solid #e2e8f0",
  borderRadius: "16px",
  padding: "12px",
  display: "flex",
  flexDirection: "column" as const,
  gap: "5px",
};

const savedMetricLabel = {
  color: "#64748b",
  fontSize: "12px",
  fontWeight: 900,
  textTransform: "uppercase" as const,
  letterSpacing: "0.6px",
};

const savedMapButton = {
  width: "100%",
  display: "grid",
  placeItems: "center",
  textDecoration: "none",
  padding: "12px",
  borderRadius: "14px",
  border: "1px solid #bfdbfe",
  background: "#eff6ff",
  color: "#1d4ed8",
  cursor: "pointer",
  fontWeight: 1000,
};

const dangerOutlineButton = {
  padding: "12px 16px",
  borderRadius: "14px",
  border: "1px solid #fecaca",
  background: "#fff1f2",
  color: "#991b1b",
  cursor: "pointer",
  fontWeight: 1000,
};

const savedCard = {
  background: "#f8fafc",
  borderRadius: "22px",
  padding: "18px",
  border: "1px solid #e2e8f0",
};

const historyCard = {
  border: "1px solid #e2e8f0",
  borderRadius: "16px",
  padding: "16px",
  background: "#f8fafc",
};

const label = {
  color: "#64748b",
  margin: 0,
};

const filterLabel = {
  display: "flex",
  flexDirection: "column" as const,
  gap: "8px",
  color: "#475569",
  fontWeight: 900,
};

const filterControl = {
  width: "100%",
  border: "1px solid #cbd5e1",
  borderRadius: "16px",
  padding: "13px 14px",
  background: "white",
  color: "#0f172a",
  fontWeight: 800,
  outline: "none",
};

const priceBadge = {
  position: "absolute" as const,
  right: "18px",
  bottom: "18px",
  background: "#f97316",
  color: "white",
  padding: "10px 14px",
  borderRadius: "999px",
  fontWeight: 1000,
};

const typeBadge = {
  position: "absolute" as const,
  left: "18px",
  top: "18px",
  background: "rgba(255,255,255,0.92)",
  color: "#0f172a",
  padding: "8px 12px",
  borderRadius: "999px",
  fontWeight: 900,
};

const miniBadge = {
  background: "#f1f5f9",
  border: "1px solid #e2e8f0",
  color: "#475569",
  padding: "6px 9px",
  borderRadius: "999px",
  fontSize: "12px",
  fontWeight: 800,
};

const detailsButton = {
  width: "100%",
  marginTop: "14px",
  padding: "14px",
  borderRadius: "16px",
  border: "none",
  background: "#0f172a",
  color: "white",
  fontWeight: 1000,
  cursor: "pointer",
};

const saveButton = {
  width: "100%",
  marginTop: "14px",
  padding: "14px",
  borderRadius: "16px",
  border: "none",
  color: "white",
  fontWeight: 1000,
};

const compareButton = {
  width: "100%",
  marginTop: "14px",
  padding: "14px",
  borderRadius: "16px",
  fontWeight: 1000,
  cursor: "pointer",
};

const compareCard = {
  background: "#f8fafc",
  borderRadius: "22px",
  padding: "16px",
  border: "1px solid #dbeafe",
};

const compareTable = {
  width: "100%",
  borderCollapse: "separate" as const,
  borderSpacing: 0,
  minWidth: "760px",
  border: "1px solid #e2e8f0",
  borderRadius: "18px",
  overflow: "hidden",
};

const compareTableHeader = {
  background: "#0f172a",
  color: "white",
  padding: "14px",
  textAlign: "left" as const,
  fontSize: "13px",
};

const compareMetricCell = {
  background: "#f8fafc",
  color: "#0f172a",
  padding: "14px",
  borderTop: "1px solid #e2e8f0",
  fontWeight: 1000,
  verticalAlign: "top" as const,
  minWidth: "140px",
};

const compareValueCell = {
  background: "white",
  color: "#334155",
  padding: "14px",
  borderTop: "1px solid #e2e8f0",
  borderLeft: "1px solid #e2e8f0",
  verticalAlign: "top" as const,
  fontWeight: 800,
  lineHeight: 1.5,
};

const removeCompareButton = {
  width: "100%",
  padding: "11px",
  borderRadius: "14px",
  border: "1px solid #bfdbfe",
  background: "white",
  color: "#1e40af",
  cursor: "pointer",
  fontWeight: 900,
};

const closeButton = {
  padding: "11px 15px",
  borderRadius: "12px",
  border: "1px solid #cbd5e1",
  background: "white",
  cursor: "pointer",
  fontWeight: 900,
};

const removeButton = {
  width: "100%",
  padding: "12px",
  borderRadius: "14px",
  border: "none",
  background: "#ef4444",
  color: "white",
  cursor: "pointer",
  fontWeight: 900,
};
