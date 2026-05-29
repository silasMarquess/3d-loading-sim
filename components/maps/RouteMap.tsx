"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import {
  APIProvider,
  Map,
  useMap,
  useMapsLibrary,
  AdvancedMarker,
  Polyline,
} from "@vis.gl/react-google-maps";
import { MapSearchBox } from "./MapSearchBox";

export interface ClientMapData {
  id: string;
  nome: string;
  lat: number;
  lng: number;
}

interface RouteMapProps {
  clients: ClientMapData[];
  onRouteCalculated: (orderedClients: ClientMapData[], distance: number) => void;
  readOnly?: boolean;
  onClientClick?: (client: ClientMapData) => void;
  selectedClientIds?: string[];
  onSelectedClientIdsChange?: (ids: string[]) => void;
}

const DirectionsManager = ({
  selectedClients,
  onRouteCalculated,
}: {
  selectedClients: ClientMapData[];
  onRouteCalculated: (orderedClients: ClientMapData[], distance: number) => void;
}) => {
  const map = useMap();
  const routesLibrary = useMapsLibrary("routes");
  const [directionsService, setDirectionsService] = useState<google.maps.DirectionsService>();
  const [routePath, setRoutePath] = useState<google.maps.LatLngLiteral[]>([]);
  const lastRouteRef = React.useRef<{ ids: string[]; distance: number } | null>(null);

  useEffect(() => {
    if (!routesLibrary || !map) return;
    setDirectionsService(new routesLibrary.DirectionsService());
  }, [routesLibrary, map]);

  // 1. Auto-fit bounds to center the map on actual selected clients instead of defaulting to São Paulo
  useEffect(() => {
    if (!map || selectedClients.length === 0 || typeof google === "undefined") return;

    const bounds = new google.maps.LatLngBounds();
    selectedClients.forEach((client) => {
      bounds.extend({ lat: client.lat, lng: client.lng });
    });

    map.fitBounds(bounds);

    if (selectedClients.length === 1) {
      map.setZoom(12);
    }
  }, [map, selectedClients]);

  // 2. Directions route calculation with double-update prevention to stop React infinite rendering loop
  useEffect(() => {
    if (!directionsService) return;

    const currentIds = selectedClients.map(c => c.id);
    const isSameRoute = lastRouteRef.current && 
      lastRouteRef.current.ids.length === currentIds.length &&
      lastRouteRef.current.ids.every((id, idx) => id === currentIds[idx]);

    if (selectedClients.length < 2) {
      setRoutePath([]);
      if (!isSameRoute || lastRouteRef.current?.distance !== 0) {
        lastRouteRef.current = { ids: currentIds, distance: 0 };
        onRouteCalculated(selectedClients, 0);
      }
      return;
    }

    const origin = { lat: selectedClients[0].lat, lng: selectedClients[0].lng };
    const destination = {
      lat: selectedClients[selectedClients.length - 1].lat,
      lng: selectedClients[selectedClients.length - 1].lng,
    };

    const waypoints = selectedClients.slice(1, -1).map((client) => ({
      location: { lat: client.lat, lng: client.lng },
      stopover: true,
    }));

    directionsService
      .route({
        origin,
        destination,
        waypoints,
        travelMode: google.maps.TravelMode.DRIVING,
        optimizeWaypoints: false,
      })
      .then((response) => {
        const route = response.routes[0];
        if (route && route.overview_path) {
          setRoutePath(route.overview_path.map(p => ({ lat: p.lat(), lng: p.lng() })));
        }
        
        let totalDistance = 0;
        if (route && route.legs) {
          route.legs.forEach(leg => {
             totalDistance += leg.distance?.value || 0;
          });
        }
        
        const isSame = lastRouteRef.current &&
          lastRouteRef.current.ids.length === currentIds.length &&
          lastRouteRef.current.ids.every((id, idx) => id === currentIds[idx]) &&
          lastRouteRef.current.distance === totalDistance;

        if (!isSame) {
          lastRouteRef.current = { ids: currentIds, distance: totalDistance };
          onRouteCalculated(selectedClients, totalDistance);
        }
      })
      .catch((e) => {
        console.error("Directions request failed", e);
      });
  }, [directionsService, selectedClients, onRouteCalculated]);

  return (
    <>
      {routePath.length > 0 && (
        <Polyline 
          path={routePath} 
          strokeColor="#3b82f6" 
          strokeWeight={4} 
        />
      )}
    </>
  );
};

const MapController = () => {
  const map = useMap();

  const regions = {
    nordeste: { lat: -8.05428, lng: -34.8813 },
    sul: { lat: -25.4284, lng: -49.2733 },
    sudeste: { lat: -23.55052, lng: -46.633308 },
  };

  const handlePan = (region: keyof typeof regions) => {
    if (!map) return;
    map.panTo(regions[region]);
    map.setZoom(10);
  };

  return (
    <div className="absolute top-4 left-4 bg-background/90 p-2 rounded-md shadow-md flex gap-2 z-[1000]">
      <span className="text-xs font-semibold self-center mr-1 text-muted-foreground">Ir para:</span>
      <button onClick={() => handlePan("nordeste")} className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded hover:bg-secondary/80 font-medium">Nordeste</button>
      <button onClick={() => handlePan("sul")} className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded hover:bg-secondary/80 font-medium">Sul</button>
      <button onClick={() => handlePan("sudeste")} className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded hover:bg-secondary/80 font-medium">Sudeste</button>
    </div>
  );
};

export function RouteMap({ clients, onRouteCalculated, readOnly, onClientClick, selectedClientIds: externalIds, onSelectedClientIdsChange }: RouteMapProps) {
  const [internalIds, setInternalIds] = useState<string[]>([]);
  
  const selectedClientIds = externalIds ?? internalIds;
  const setSelectedClientIds = onSelectedClientIdsChange ?? setInternalIds;
  
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

  const selectedClients = useMemo(() => {
    return selectedClientIds
      .map((id) => clients.find((c) => c.id === id))
      .filter((c): c is ClientMapData => c !== undefined);
  }, [selectedClientIds, clients]);

  const handleClientClick = useCallback((client: ClientMapData) => {
    if (readOnly) {
      if (onClientClick) {
        onClientClick(client);
      }
      return;
    }

    setSelectedClientIds((prev) => {
      if (prev.includes(client.id)) {
        return prev.filter((id) => id !== client.id);
      }
      return [...prev, client.id];
    });
  }, [readOnly, onClientClick, setSelectedClientIds]);

  if (!apiKey) {
    return (
      <div className="p-4 border border-destructive text-destructive bg-destructive/10 rounded-md">
        Chave do Google Maps não configurada. Verifique seu arquivo .env
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col border rounded-lg overflow-hidden bg-card" style={{ height: '650px' }}>
      <div className="flex-1 relative">
        <APIProvider apiKey={apiKey} version="beta" libraries={['places', 'routes', 'geometry']}>
          <Map
            style={{ width: '100%', height: '100%' }}
            defaultCenter={{ lat: -23.55052, lng: -46.633308 }}
            defaultZoom={10}
            gestureHandling={"greedy"}
            disableDefaultUI={true}
            mapId="route-map"
          >
            <MapController />
            <MapSearchBox />
            {clients.map((client) => {
              const isSelected = selectedClientIds.includes(client.id);
              const selectedIndex = selectedClientIds.indexOf(client.id);
              return (
                <AdvancedMarker
                  key={client.id}
                  position={{ lat: client.lat, lng: client.lng }}
                  onClick={() => handleClientClick(client)}
                >
                  <div
                    className={`flex items-center justify-center w-8 h-8 rounded-full border-2 font-bold text-sm cursor-pointer shadow-md transition-colors ${
                      isSelected
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-foreground border-muted-foreground"
                    }`}
                  >
                    {isSelected ? selectedIndex + 1 : ""}
                  </div>
                </AdvancedMarker>
              );
            })}

            <DirectionsManager
              selectedClients={selectedClients}
              onRouteCalculated={onRouteCalculated}
            />
          </Map>
        </APIProvider>
      </div>
      <div className="p-4 bg-muted/30 border-t flex items-center justify-between">
         <p className="text-sm text-muted-foreground">
            Clique nos clientes na ordem em que deseja atendê-los para formar a rota. Clique novamente para remover.
         </p>
         <button 
             className="text-sm bg-destructive text-destructive-foreground px-4 py-2 rounded-md font-medium hover:bg-destructive/90 transition-colors disabled:opacity-50"
             onClick={() => setSelectedClientIds([])}
             disabled={selectedClientIds.length === 0}
          >
            Limpar Rota
         </button>
      </div>
    </div>
  );
}
