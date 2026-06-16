"use client";

import { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

type Listing = {
  id: string;
  title: string;
  address: string;
  price: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  property_type: string | null;
  latitude: number | null;
  longitude: number | null;
  image_url?: string | null;
  deal_label?: string | null;
  value_score?: number | null;
  price_per_sqft?: number | null;
  insight?: string | null;
};

type ListingMapProps = {
  listings: Listing[];
  center?: {
    latitude: number;
    longitude: number;
  };
  onSelectListing?: (listing: Listing) => void;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatMoney(value: number | null | undefined) {
  if (value === null || value === undefined) {
    return "Price unavailable";
  }

  return `$${Number(value).toLocaleString()}/mo`;
}

function getMarkerColor(label?: string | null) {
  if (label === "Best Value") {
    return "#16a34a";
  }

  if (label === "Good Deal") {
    return "#2563eb";
  }

  if (label === "High Price") {
    return "#dc2626";
  }

  return "#64748b";
}

function getShortLabel(label?: string | null) {
  if (label === "Best Value") {
    return "BV";
  }

  if (label === "Good Deal") {
    return "GD";
  }

  if (label === "High Price") {
    return "HP";
  }

  return "FV";
}

export default function ListingMap({
  listings,
  center,
  onSelectListing,
}: ListingMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markersRef = useRef<mapboxgl.Marker[]>([]);
  const onSelectListingRef = useRef(onSelectListing);
  const [mapMessage, setMapMessage] = useState("Loading map...");

  useEffect(() => {
    onSelectListingRef.current = onSelectListing;
  }, [onSelectListing]);

  useEffect(() => {
    const token = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;

    if (!token || token === "your_mapbox_token_here") {
      setMapMessage(
        "Mapbox token missing. Add NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN in frontend/.env.local and restart Next.js.",
      );
      return;
    }

    if (!token.startsWith("pk.")) {
      setMapMessage(
        "Invalid Mapbox token for frontend. Use a public Mapbox token that starts with pk.",
      );
      return;
    }

    if (!mapContainerRef.current) {
      return;
    }

    mapboxgl.accessToken = token;

    const validListings = listings.filter(
      (listing) =>
        listing.latitude !== null &&
        listing.longitude !== null &&
        !Number.isNaN(Number(listing.latitude)) &&
        !Number.isNaN(Number(listing.longitude)),
    );

    const defaultCenter: [number, number] = center
      ? [center.longitude, center.latitude]
      : validListings.length > 0
        ? [
            Number(validListings[0].longitude),
            Number(validListings[0].latitude),
          ]
        : [-80.1918, 25.7617];

    if (!mapRef.current) {
      mapRef.current = new mapboxgl.Map({
        container: mapContainerRef.current,
        style: "mapbox://styles/mapbox/streets-v12",
        center: defaultCenter,
        zoom: 11,
      });

      mapRef.current.addControl(new mapboxgl.NavigationControl(), "top-right");

      mapRef.current.on("load", () => {
        setMapMessage("");
        mapRef.current?.resize();
      });

      mapRef.current.on("error", () => {
        setMapMessage(
          "Mapbox failed to load. Check your token, internet connection, and browser console.",
        );
      });
    }

    const map = mapRef.current;

    setTimeout(() => {
      map.resize();
    }, 250);

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = [];

    if (validListings.length === 0) {
      setMapMessage("No listings have latitude/longitude for map markers.");
      return;
    }

    setMapMessage("");

    const bounds = new mapboxgl.LngLatBounds();

    validListings.forEach((listing) => {
      const longitude = Number(listing.longitude);
      const latitude = Number(listing.latitude);

      bounds.extend([longitude, latitude]);

      const markerElement = document.createElement("button");
      markerElement.type = "button";
      markerElement.title = `Open details for ${listing.address}`;
      markerElement.style.width = "46px";
      markerElement.style.height = "46px";
      markerElement.style.borderRadius = "999px";
      markerElement.style.border = "3px solid white";
      markerElement.style.background = getMarkerColor(listing.deal_label);
      markerElement.style.color = "white";
      markerElement.style.fontWeight = "1000";
      markerElement.style.fontSize = "12px";
      markerElement.style.cursor = "pointer";
      markerElement.style.boxShadow = "0 12px 26px rgba(15, 23, 42, 0.35)";
      markerElement.innerText = getShortLabel(listing.deal_label);

      const popup = new mapboxgl.Popup({ offset: 24 }).setHTML(`
        <div style="font-family: Arial; max-width: 260px;">
          <strong style="font-size: 15px;">${escapeHtml(listing.title)}</strong>
          <p style="margin: 8px 0; color: #475569;">${escapeHtml(
            listing.address,
          )}</p>
          <strong style="color: ${getMarkerColor(listing.deal_label)};">
            ${formatMoney(listing.price)}
          </strong>
          <p style="margin: 8px 0 0; color: #334155;">
            ${listing.bedrooms ?? "?"} beds · ${listing.bathrooms ?? "?"} baths
          </p>
          <p style="margin: 8px 0 0; color: #0f172a; font-weight: 800;">
            ${listing.deal_label || "Fair Value"} · Score ${listing.value_score ?? "N/A"}
          </p>
          <p style="margin: 8px 0 0; color: #64748b; font-size: 12px;">
            Click marker to open full apartment details below the map.
          </p>
        </div>
      `);

      markerElement.addEventListener("click", () => {
        onSelectListingRef.current?.(listing);

        map.flyTo({
          center: [longitude, latitude],
          zoom: Math.max(map.getZoom(), 13),
          essential: true,
        });
      });

      const marker = new mapboxgl.Marker(markerElement)
        .setLngLat([longitude, latitude])
        .setPopup(popup)
        .addTo(map);

      markersRef.current.push(marker);
    });

    if (validListings.length === 1) {
      map.flyTo({
        center: [
          Number(validListings[0].longitude),
          Number(validListings[0].latitude),
        ],
        zoom: 13,
      });
    } else {
      map.fitBounds(bounds, {
        padding: 70,
        maxZoom: 13,
      });
    }
  }, [listings, center]);

  return (
    <div
      style={{
        width: "100%",
        height: "460px",
        borderRadius: "28px",
        overflow: "hidden",
        border: "1px solid #e2e8f0",
        boxShadow: "0 24px 60px rgba(15,23,42,0.1)",
        position: "relative",
        background: "#f8fafc",
      }}
    >
      {mapMessage && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 2,
            display: "grid",
            placeItems: "center",
            padding: "24px",
            textAlign: "center",
            color: "#475569",
            fontWeight: 900,
          }}
        >
          {mapMessage}
        </div>
      )}

      <div ref={mapContainerRef} style={{ width: "100%", height: "100%" }} />
    </div>
  );
}
