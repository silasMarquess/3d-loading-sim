"use client";

import React, { useState } from "react";
import { APIProvider, Map, AdvancedMarker } from "@vis.gl/react-google-maps";
import { MapSearchBox } from "./MapSearchBox";

interface LocationPickerMapProps {
  onLocationSelect?: (location: { lat: number; lng: number }) => void;
  defaultLocation?: { lat: number; lng: number };
  readOnly?: boolean;
  height?: string;
}

export function LocationPickerMap({ onLocationSelect, defaultLocation, readOnly = false, height }: LocationPickerMapProps) {
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lng: number } | null>(
    defaultLocation || null
  );
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

  if (!apiKey) {
    return <div className="p-4 border border-destructive text-destructive bg-destructive/10 rounded-md">Chave do Google Maps não configurada.</div>;
  }

  const handleMapClick = (e: any) => {
    if (readOnly) return;
    if (e.detail && e.detail.latLng) {
      const newLocation = { lat: e.detail.latLng.lat, lng: e.detail.latLng.lng };
      setSelectedLocation(newLocation);
      onLocationSelect?.(newLocation);
    }
  };

  return (
    <div className="w-full border rounded-lg overflow-hidden bg-card" style={{ height: height || "450px" }}>
      <APIProvider apiKey={apiKey} version="beta" libraries={['places']}>
        <Map
          defaultCenter={defaultLocation || { lat: -23.55052, lng: -46.633308 }} // SP default
          defaultZoom={readOnly ? 15 : 10}
          gestureHandling={"greedy"}
          disableDefaultUI={false}
          onClick={handleMapClick}
          mapId="location-picker-map"
        >
          {!readOnly && <MapSearchBox />}
          {selectedLocation && (
            <AdvancedMarker position={selectedLocation} />
          )}
        </Map>
      </APIProvider>
    </div>
  );
}
