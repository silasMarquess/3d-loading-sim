"use client";

import React, { useState, useRef, useEffect } from "react";
import { useMap, useMapsLibrary } from "@vis.gl/react-google-maps";

export function MapSearchBox() {
  const map = useMap();
  const placesLibrary = useMapsLibrary('places');
  const inputRef = useRef<HTMLInputElement>(null);
  const [autocomplete, setAutocomplete] = useState<any>(null);

  useEffect(() => {
    if (!placesLibrary || !inputRef.current || autocomplete) return;

    // Use the classic, highly reliable Autocomplete class
    const widget = new placesLibrary.Autocomplete(inputRef.current, {
      componentRestrictions: { country: "br" },
      types: ["(cities)"],
      fields: ["geometry", "name", "formatted_address"]
    });

    setAutocomplete(widget);
  }, [placesLibrary, autocomplete]);

  useEffect(() => {
    if (!autocomplete || !map) return;

    const listener = autocomplete.addListener("place_changed", () => {
      console.log("place_changed event received!");
      const place = autocomplete.getPlace();
      
      if (!place) {
        console.error("No place object found");
        return;
      }

      console.log("Selected place:", place);

      if (place.geometry && place.geometry.location) {
        const coords = { 
          lat: typeof place.geometry.location.lat === 'function' ? place.geometry.location.lat() : place.geometry.location.lat, 
          lng: typeof place.geometry.location.lng === 'function' ? place.geometry.location.lng() : place.geometry.location.lng 
        };
        console.log("Panning to coords:", coords);
        map.panTo(coords);
        map.setZoom(12);
      } else {
        console.error("Place has no geometry/location:", place);
      }
    });

    return () => {
      if (window.google && window.google.maps && window.google.maps.event) {
        window.google.maps.event.removeListener(listener);
      }
    };
  }, [autocomplete, map]);

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[1000] w-80">
      <input
        ref={inputRef}
        type="text"
        placeholder="Pesquisar cidade..."
        className="w-full px-4 py-3 rounded-lg border border-slate-300 bg-white text-slate-900 text-sm shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all placeholder:text-slate-400"
      />
    </div>
  );
}
