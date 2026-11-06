"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  X,
  Search,
  Crosshair,
  Loader2,
  Check,
  MapPin,
  Compass,
  CornerDownRight,
  Layers,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface GoogleMapPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialLat: number | null;
  initialLng: number | null;
  initialStreet?: string;
  initialLandmark?: string;
  onConfirm: (data: {
    street: string;
    landmark: string;
    city: string;
    lat: number;
    lng: number;
  }) => void;
}

import {
  searchOpenMapX,
  reverseGeocodeOpenMapX,
  VERIFIED_LAGOS_STREETS,
  type MapSuggestion,
} from "../lib/openmapx-client";

export type SearchSuggestion = MapSuggestion;
export { VERIFIED_LAGOS_STREETS };

export function GoogleMapPickerModal({
  isOpen,
  onClose,
  initialLat,
  initialLng,
  initialStreet = "",
  initialLandmark = "",
  onConfirm,
}: GoogleMapPickerModalProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const tileLayerRef = useRef<any>(null);
  const accuracyCircleRef = useRef<any>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);

  const defaultLat = initialLat || 6.5244;
  const defaultLng = initialLng || 3.3792;

  const [currentLat, setCurrentLat] = useState<number>(defaultLat);
  const [currentLng, setCurrentLng] = useState<number>(defaultLng);
  const [streetAddress, setStreetAddress] = useState<string>(initialStreet);
  const [landmarkNotes, setLandmarkNotes] = useState<string>(initialLandmark);
  const [city, setCity] = useState<string>("Lagos");

  const [mapType, setMapType] = useState<"google" | "osm">("google");

  const [searchQuery, setSearchQuery] = useState<string>(initialStreet || "");
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [isMapPanning, setIsMapPanning] = useState<boolean>(false);

  // Suggestions state
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState<boolean>(false);

  // High-precision reverse geocode using OpenMapX (Pelias) with Nominatim & Esri fallback
  const reverseGeocode = useCallback(
    async (lat: number, lng: number) => {
      try {
        const result = await reverseGeocodeOpenMapX(lat, lng);
        if (result) {
          if (result.street) setStreetAddress(result.street);
          if (result.landmark) setLandmarkNotes(result.landmark);
          if (result.city) setCity(result.city);
        }
      } catch (e) {
        console.warn("Reverse geocode warning:", e);
      }
    },
    []
  );

  // Multi-Engine Search with OpenMapX Pelias, Verified Registry, Photon, Nominatim & Esri
  const performSmartSearch = async (rawQuery: string, autoFly = true) => {
    const q = rawQuery.trim();
    if (!q || !mapInstanceRef.current) return;

    setIsSearching(true);

    try {
      const results = await searchOpenMapX(q);
      const candidatesList = [...results];

      // If query has length >= 3, allow user to select their exact typed text as a 1-tap option
      if (q.length >= 3) {
        const topLat = candidatesList[0] ? candidatesList[0].lat : currentLat;
        const topLng = candidatesList[0] ? candidatesList[0].lng : currentLng;
        const topSec = candidatesList[0] ? candidatesList[0].secondary : "Lagos, Nigeria";

        candidatesList.unshift({
          id: "exact-typed-label",
          primary: q,
          secondary: topSec,
          lat: topLat,
          lng: topLng,
          rank: 1000,
          source: "verified",
        });
      }

      setIsSearching(false);

      if (candidatesList.length > 0) {
        setSuggestions(candidatesList);
        setShowSuggestions(true);

        if (autoFly && mapInstanceRef.current) {
          const bestTarget =
            candidatesList.find((c) => c.id !== "exact-typed-label") || candidatesList[0];
          if (bestTarget) {
            mapInstanceRef.current.flyTo([bestTarget.lat, bestTarget.lng], 17, { animate: true });
            setCurrentLat(bestTarget.lat);
            setCurrentLng(bestTarget.lng);
            setStreetAddress(q);
            setLandmarkNotes(bestTarget.secondary || "");
          }
        }
      } else {
        setSuggestions([]);
        setShowSuggestions(false);
      }
    } catch (e) {
      console.warn("Smart search error:", e);
      setIsSearching(false);
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  // Live address typing in modal search input
  const handleQueryChange = (val: string) => {
    setSearchQuery(val);

    const trimmed = val.trim();

    if (trimmed.length > 0) {
      if (trimmed.includes(",")) {
        const parts = trimmed.split(",").map((p) => p.trim()).filter(Boolean);
        setStreetAddress(parts[0] || trimmed);
        if (parts.length > 1) {
          setLandmarkNotes(parts.slice(1).join(", "));
        }
      } else {
        setStreetAddress(trimmed);
      }
    }

    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);

    if (trimmed.length >= 2) {
      searchDebounceRef.current = setTimeout(() => {
        performSmartSearch(trimmed, true);
      }, 250);
    } else {
      setSuggestions([]);
      setShowSuggestions(false);
    }
  };

  // When user selects a suggestion from dropdown
  const handleSelectSuggestion = (item: SearchSuggestion) => {
    if (!mapInstanceRef.current) return;
    mapInstanceRef.current.flyTo([item.lat, item.lng], 18, { animate: true });
    setCurrentLat(item.lat);
    setCurrentLng(item.lng);
    setShowSuggestions(false);
    setSearchQuery(item.primary);

    if (item.primary.includes(",")) {
      const parts = item.primary.split(",").map((p) => p.trim());
      setStreetAddress(parts[0]);
      setLandmarkNotes(parts.slice(1).join(", ") + (item.secondary ? ` (${item.secondary})` : ""));
    } else {
      setStreetAddress(item.primary);
      setLandmarkNotes(item.secondary || item.primary);
    }

    setCity("Lagos");
  };

  // Helper to switch street map tiles: Google Roads vs OpenStreetMap (No Satellite)
  const applyTileLayer = (map: any, type: "google" | "osm") => {
    const L = (window as any).L;
    if (!L || !map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    if (type === "google") {
      // Google Official Street Roadmap: Full street names, bus stops, junctions, shops & landmarks
      const layer = L.tileLayer(
        "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
        {
          subdomains: ["0", "1", "2", "3"],
          maxZoom: 20,
          attribution: "© Google Maps",
        }
      );

      layer.on("tileerror", () => {
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "© OpenStreetMap contributors",
        }).addTo(map);
      });

      layer.addTo(map);
      tileLayerRef.current = layer;
    } else {
      // OpenStreetMap: Clean community street & road network
      const osm = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution: "© OpenStreetMap contributors",
        }
      );
      osm.addTo(map);
      tileLayerRef.current = osm;
    }
  };

  // Switch street map layer
  const switchLayer = (nextType: "google" | "osm") => {
    setMapType(nextType);
    if (mapInstanceRef.current) {
      applyTileLayer(mapInstanceRef.current, nextType);
    }
  };

  // Micro-nudge pin controls (~5 meters per tap)
  const handleNudge = (direction: "up" | "down" | "left" | "right") => {
    if (!mapInstanceRef.current) return;
    const center = mapInstanceRef.current.getCenter();
    const delta = 0.000045; // ~5 meters
    let newLat = center.lat;
    let newLng = center.lng;

    if (direction === "up") newLat += delta;
    if (direction === "down") newLat -= delta;
    if (direction === "right") newLng += delta;
    if (direction === "left") newLng -= delta;

    mapInstanceRef.current.panTo([newLat, newLng], { animate: true });
  };

  // Draw accuracy circle
  const updateAccuracyCircle = (map: any, lat: number, lng: number, accuracy: number) => {
    const L = (window as any).L;
    if (!L || !map) return;

    if (accuracyCircleRef.current) {
      map.removeLayer(accuracyCircleRef.current);
      accuracyCircleRef.current = null;
    }

    const circle = L.circle([lat, lng], {
      radius: Math.min(accuracy, 2000),
      color: "#0FFFFF",
      weight: 1.5,
      fillColor: "#0FFFFF",
      fillOpacity: 0.12,
      dashArray: "4, 4",
    }).addTo(map);

    accuracyCircleRef.current = circle;
  };

  // Initialize map when modal opens
  useEffect(() => {
    if (!isOpen) return;

    let isSubscribed = true;

    // Check if initialStreet matches verified registry
    const effectiveStreet = (initialStreet || "").trim();
    const lowerStreet = effectiveStreet.toLowerCase();
    const matched = VERIFIED_LAGOS_STREETS.find((v) =>
      v.keywords.some((kw) => lowerStreet.includes(kw))
    );

    if (matched) {
      setCurrentLat(matched.lat);
      setCurrentLng(matched.lng);
      setStreetAddress(matched.primary);
      setLandmarkNotes(matched.secondary);
      setSearchQuery(matched.primary);
    } else {
      if (initialLat && initialLng) {
        setCurrentLat(initialLat);
        setCurrentLng(initialLng);
      }
      if (initialStreet) {
        setStreetAddress(initialStreet);
        setSearchQuery(initialLandmark ? `${initialStreet}, ${initialLandmark}` : initialStreet);
      }
      if (initialLandmark) {
        setLandmarkNotes(initialLandmark);
      }
    }

    const loadLeafletAndInit = () => {
      if (!document.getElementById("leaflet-css")) {
        const link = document.createElement("link");
        link.id = "leaflet-css";
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        document.head.appendChild(link);
      }

      const initMapInstance = () => {
        if (!isSubscribed || !mapContainerRef.current) return;
        const L = (window as any).L;
        if (!L) return;

        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }

        const startLat = matched ? matched.lat : defaultLat;
        const startLng = matched ? matched.lng : defaultLng;

        const map = L.map(mapContainerRef.current, {
          center: [startLat, startLng],
          zoom: matched ? 18 : 17,
          maxZoom: 20,
          zoomControl: false,
        });

        applyTileLayer(map, mapType);

        map.on("movestart", () => {
          setIsMapPanning(true);
          setShowSuggestions(false);
        });

        map.on("moveend", () => {
          setIsMapPanning(false);
          const center = map.getCenter();
          setCurrentLat(center.lat);
          setCurrentLng(center.lng);

          if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
          debounceTimerRef.current = setTimeout(() => {
            reverseGeocode(center.lat, center.lng);
          }, 350);
        });

        map.on("click", (e: any) => {
          setShowSuggestions(false);
          map.panTo(e.latlng, { animate: true });
        });

        mapInstanceRef.current = map;

        const queryToRun = (initialStreet || searchQuery || "").trim();
        if (queryToRun.length >= 2) {
          performSmartSearch(queryToRun, true);
        } else if (matched) {
          reverseGeocode(matched.lat, matched.lng);
        } else {
          reverseGeocode(defaultLat, defaultLng);
        }
      };

      if ((window as any).L) {
        initMapInstance();
      } else {
        const existingScript = document.getElementById("leaflet-js");
        if (existingScript) {
          existingScript.addEventListener("load", initMapInstance);
        } else {
          const script = document.createElement("script");
          script.id = "leaflet-js";
          script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
          script.async = true;
          script.onload = initMapInstance;
          document.body.appendChild(script);
        }
      }
    };

    loadLeafletAndInit();

    return () => {
      isSubscribed = false;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isOpen, defaultLat, defaultLng, reverseGeocode]);

  // Handle Search Form Submit
  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    performSmartSearch(searchQuery, true);
  };

  // High-accuracy live GPS refinement
  const handleRecenterGps = () => {
    if (!navigator.geolocation || !mapInstanceRef.current) return;
    setIsLocating(true);
    setShowSuggestions(false);

    let watchId: number | null = null;
    let bestAccuracy = Infinity;

    const stopWatch = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      setIsLocating(false);
    };

    const timeoutTimer = setTimeout(stopWatch, 6000);

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;

        if (accuracy < bestAccuracy) {
          bestAccuracy = accuracy;
          if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([latitude, longitude], accuracy < 50 ? 19 : 18, {
              animate: true,
            });
            updateAccuracyCircle(mapInstanceRef.current, latitude, longitude, accuracy);
          }
        }

        if (accuracy <= 25) {
          clearTimeout(timeoutTimer);
          stopWatch();
        }
      },
      (err) => {
        console.warn("Recenter GPS error:", err);
        clearTimeout(timeoutTimer);
        stopWatch();
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  // Zoom helpers
  const handleZoomIn = () => {
    if (mapInstanceRef.current) mapInstanceRef.current.zoomIn();
  };
  const handleZoomOut = () => {
    if (mapInstanceRef.current) mapInstanceRef.current.zoomOut();
  };

  const handleConfirm = () => {
    onConfirm({
      street: streetAddress || searchQuery || "Selected Location",
      landmark: landmarkNotes || "",
      city: city || "Lagos",
      lat: currentLat,
      lng: currentLng,
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg h-full sm:h-[640px] max-h-screen sm:rounded-3xl bg-white dark:bg-[#0d1629] border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] z-20">
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-[#0FFFFF] shadow-xs">
              <Compass size={16} />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-900 dark:text-white leading-tight">
                Pin Exact Location
              </h3>
              <p className="text-[11px] text-slate-400">
                Move map to position the center pin directly on your gate
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Map View Area */}
        <div className="relative flex-1 w-full bg-slate-100 dark:bg-slate-900 overflow-hidden">
          {/* Floating Search Container */}
          <div className="absolute top-3 left-3 right-3 z-[400]">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-1.5 rounded-2xl bg-white/95 dark:bg-[#0d1629]/95 backdrop-blur-md px-3 py-2 shadow-xl border border-slate-200 dark:border-slate-700 ring-1 ring-cyan-500/20"
            >
              <Search size={15} className="text-cyan-600 dark:text-[#0FFFFF] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleQueryChange(e.target.value)}
                onFocus={() => {
                  if (suggestions.length > 0) setShowSuggestions(true);
                }}
                placeholder="Type street, area or landmark (e.g. 14 Admiralty Way, Lekki Phase 1)..."
                className="flex-1 bg-transparent text-xs font-semibold text-slate-900 dark:text-white placeholder-slate-400 outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSuggestions([]);
                    setShowSuggestions(false);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
              {isSearching ? (
                <Loader2 size={14} className="animate-spin text-cyan-600 dark:text-[#0FFFFF] shrink-0" />
              ) : (
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-xl bg-[#0FFFFF] text-slate-900 text-[11px] font-bold shadow-xs hover:opacity-90 cursor-pointer shrink-0"
                >
                  Search
                </button>
              )}
            </form>

            {/* Suggestions Dropdown (Shows dynamically as user types) */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="mt-1.5 rounded-2xl bg-white/98 dark:bg-[#0d1629]/98 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-2xl p-1.5 max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 animate-in fade-in slide-in-from-top-1 duration-150">
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectSuggestion(item)}
                    className="w-full flex items-start gap-2.5 p-2 rounded-xl text-left hover:bg-cyan-50/50 dark:hover:bg-slate-800/80 transition-colors cursor-pointer group"
                  >
                    <div className="grid h-6 w-6 place-items-center rounded-lg bg-cyan-100/70 dark:bg-cyan-950/70 text-cyan-700 dark:text-[#0FFFFF] shrink-0 mt-0.5 group-hover:scale-105 transition-transform">
                      <MapPin size={13} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {item.primary}
                      </p>
                      <p className="text-[10px] text-slate-400 truncate">
                        {item.secondary}
                      </p>
                    </div>
                    <CornerDownRight size={13} className="text-slate-300 dark:text-slate-600 shrink-0 mt-1" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Leaflet/Google Map DOM Container */}
          <div ref={mapContainerRef} className="w-full h-full z-0" />

          {/* Top-Right: Street Map Layer Options (No Satellite) */}
          <div className="absolute top-16 right-3 z-[350] flex items-center bg-white/95 dark:bg-[#0d1629]/95 backdrop-blur-md rounded-2xl p-1 shadow-xl border border-slate-200 dark:border-slate-700 gap-1">
            <button
              type="button"
              onClick={() => switchLayer("google")}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mapType === "google"
                  ? "bg-[#0FFFFF] text-slate-900 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
              title="Google Official Roadmap with street names, bus stops and landmarks"
            >
              <MapPin size={13} />
              <span>Google Roads</span>
            </button>
            <button
              type="button"
              onClick={() => switchLayer("osm")}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                mapType === "osm"
                  ? "bg-[#0FFFFF] text-slate-900 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
              title="OpenStreetMap community road map"
            >
              <Compass size={13} />
              <span>OpenStreetMap</span>
            </button>
          </div>

          {/* Ground Shadow positioned at dead-center (50%, 50%) */}
          <div className="absolute top-1/2 left-1/2 pointer-events-none z-[290] -translate-x-1/2 -translate-y-1/2">
            <div
              className={`w-3.5 h-1.5 bg-black/60 rounded-full blur-[1px] transition-all duration-150 ${
                isMapPanning ? "scale-50 opacity-30" : "scale-100 opacity-90"
              }`}
            />
          </div>

          {/* Center Pin Marker: Point/Tip sits EXACTLY at the center (50%, 50%) */}
          <div className="absolute top-1/2 left-1/2 pointer-events-none z-[300] -translate-x-1/2 -translate-y-full">
            <div
              className={`flex flex-col items-center transition-transform duration-150 ${
                isMapPanning ? "-translate-y-2.5 scale-105" : "translate-y-0 scale-100"
              }`}
            >
              <div className="relative grid h-10 w-10 place-items-center rounded-full bg-rose-600 text-white shadow-2xl ring-4 ring-white dark:ring-[#070d18]">
                <MapPin size={22} className="fill-white stroke-rose-600" />
              </div>
              <div className="w-1.5 h-3.5 bg-rose-700 rounded-b-full -mt-0.5" />
            </div>
          </div>

          {/* Bottom-Left: Micro-Nudge D-Pad */}
          <div className="absolute bottom-3 left-3 z-[350] bg-white/95 dark:bg-[#0d1629]/95 backdrop-blur-md rounded-2xl p-1.5 shadow-xl border border-slate-200 dark:border-slate-700">
            <p className="text-[9px] uppercase font-black text-center text-slate-400 dark:text-slate-500 mb-1">
              Micro-Adjust
            </p>
            <div className="grid grid-cols-3 gap-1 w-20 place-items-center">
              <div />
              <button
                type="button"
                onClick={() => handleNudge("up")}
                className="h-6 w-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-[#0FFFFF]/20 grid place-items-center text-slate-700 dark:text-slate-200 cursor-pointer shadow-2xs"
                title="Nudge pin North (~5m)"
              >
                <ChevronUp size={14} />
              </button>
              <div />
              <button
                type="button"
                onClick={() => handleNudge("left")}
                className="h-6 w-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-[#0FFFFF]/20 grid place-items-center text-slate-700 dark:text-slate-200 cursor-pointer shadow-2xs"
                title="Nudge pin West (~5m)"
              >
                <ChevronLeft size={14} />
              </button>
              <div className="h-2 w-2 rounded-full bg-[#0FFFFF]" />
              <button
                type="button"
                onClick={() => handleNudge("right")}
                className="h-6 w-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-[#0FFFFF]/20 grid place-items-center text-slate-700 dark:text-slate-200 cursor-pointer shadow-2xs"
                title="Nudge pin East (~5m)"
              >
                <ChevronRight size={14} />
              </button>
              <div />
              <button
                type="button"
                onClick={() => handleNudge("down")}
                className="h-6 w-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-[#0FFFFF]/20 grid place-items-center text-slate-700 dark:text-slate-200 cursor-pointer shadow-2xs"
                title="Nudge pin South (~5m)"
              >
                <ChevronDown size={14} />
              </button>
              <div />
            </div>
          </div>

          {/* Bottom-Right: GPS Recenter & Zoom */}
          <div className="absolute bottom-3 right-3 z-[350] flex flex-col gap-2">
            <button
              type="button"
              onClick={handleRecenterGps}
              disabled={isLocating}
              className="p-2.5 rounded-2xl bg-white dark:bg-[#0d1629] text-slate-700 dark:text-[#0FFFFF] shadow-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-all cursor-pointer disabled:opacity-50"
              title="Refine device GPS location"
            >
              {isLocating ? (
                <Loader2 size={18} className="animate-spin text-cyan-600 dark:text-[#0FFFFF]" />
              ) : (
                <Crosshair size={18} />
              )}
            </button>
            <div className="flex flex-col rounded-2xl bg-white dark:bg-[#0d1629] shadow-lg border border-slate-200 dark:border-slate-700 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
              <button
                type="button"
                onClick={handleZoomIn}
                className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-black cursor-pointer"
              >
                +
              </button>
              <button
                type="button"
                onClick={handleZoomOut}
                className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-black cursor-pointer"
              >
                −
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Action: Clean Single Confirmation Bar */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] z-10 space-y-2">
          {/* Active Address Status Line */}
          <div className="flex items-center justify-between text-xs px-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin size={13} className="text-rose-500 shrink-0" />
              <span className="font-bold text-slate-900 dark:text-white truncate">
                {streetAddress || searchQuery || "Selected Pin Location"}
              </span>
            </div>
            <span className="text-[10px] font-mono text-cyan-700 dark:text-[#0FFFFF] shrink-0 font-bold ml-2">
              {currentLat.toFixed(4)}, {currentLng.toFixed(4)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleConfirm}
            className="w-full rounded-2xl bg-[#0FFFFF] py-3.5 font-black text-slate-900 shadow-md hover:opacity-95 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Check size={18} strokeWidth={3} />
            <span>Confirm & Update Address</span>
          </button>
        </div>
      </div>
    </div>
  );
}
