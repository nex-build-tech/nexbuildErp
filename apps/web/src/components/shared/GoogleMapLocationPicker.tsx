import React, { useEffect, useRef, useState, useCallback } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  MapPinIcon,
  MagnifyingGlassIcon,
  XMarkIcon,
  CheckIcon,
  ArrowPathIcon,
  GlobeAmericasIcon,
  Cog6ToothIcon,
} from "@heroicons/react/24/outline";

export interface LocationResult {
  latitude: number;
  longitude: number;
  geofenceRadius: number;
  address?: string;
  city?: string;
  pincode?: string;
}

interface GoogleMapLocationPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (location: LocationResult) => void;
  initialLat?: number | string | null;
  initialLng?: number | string | null;
  initialRadius?: number;
  initialAddress?: string;
  initialCity?: string;
  title?: string;
}

// Fallback coordinate: Mumbai default (BKC / Kurla East)
const DEFAULT_LAT = 19.0628;
const DEFAULT_LNG = 72.8804;

// Custom SVG Pin Icon for Leaflet
const createLeafletPinIcon = () => {
  return L.divIcon({
    className: "custom-map-marker-pin",
    html: `
      <div style="position: relative; transform: translate(-50%, -100%); cursor: grab; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.35));">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#DC2626" width="40px" height="40px">
          <path fill-rule="evenodd" d="M11.54 22.351l.07.04.028.016a.76.76 0 00.723 0l.028-.015.071-.041a16.975 16.975 0 001.144-.742 19.58 19.58 0 002.683-2.282c1.944-1.99 3.963-4.98 3.963-8.827a8.25 8.25 0 00-16.5 0c0 3.846 2.02 6.837 3.963 8.827a19.58 19.58 0 002.682 2.282 16.975 16.975 0 001.145.742zM12 13.5a3 3 0 100-6 3 3 0 000 6z" clip-rule="evenodd" />
        </svg>
        <div style="position: absolute; top: 10px; left: 14px; width: 12px; height: 12px; border-radius: 50%; background: #ffffff; border: 2px solid #DC2626;"></div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
};

export function GoogleMapLocationPicker({
  isOpen,
  onClose,
  onSelect,
  initialLat,
  initialLng,
  initialRadius = 200,
  initialAddress = "",
  initialCity = "Mumbai",
  title = "Pick Project Site Location & Geofence",
}: GoogleMapLocationPickerProps) {
  // Parse initial coordinates
  const parseCoord = (val: any, fallback: number) => {
    const num = parseFloat(String(val));
    return isNaN(num) || num === 0 ? fallback : num;
  };

  const parsedLat = parseCoord(initialLat, DEFAULT_LAT);
  const parsedLng = parseCoord(initialLng, DEFAULT_LNG);

  const [currentLat, setCurrentLat] = useState<number>(parsedLat);
  const [currentLng, setCurrentLng] = useState<number>(parsedLng);
  const [radius, setRadius] = useState<number>(initialRadius || 200);

  // Address lookup state
  const [address, setAddress] = useState<string>(initialAddress);
  const [city, setCity] = useState<string>(initialCity);
  const [pincode, setPincode] = useState<string>("");
  const [syncAddress, setSyncAddress] = useState<boolean>(true);

  // Search & suggestions
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [searchResults, setSearchResults] = useState<
    Array<{ display_name: string; lat: string; lon: string }>
  >([]);

  // Engine: "google" or "leaflet"
  const envGoogleKey =
    (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY ||
    localStorage.getItem("nexbuild_google_maps_key") ||
    "";
  const [googleApiKey, setGoogleApiKey] = useState<string>(envGoogleKey);
  const [showKeyConfig, setShowKeyConfig] = useState<boolean>(false);
  const [mapEngine, setMapEngine] = useState<"google" | "leaflet">(
    envGoogleKey ? "google" : "leaflet"
  );
  const [mapType, setMapType] = useState<"roadmap" | "satellite">("roadmap");
  const [locatingUser, setLocatingUser] = useState<boolean>(false);
  const [googleLoaded, setGoogleLoaded] = useState<boolean>(false);
  const [googleLoadError, setGoogleLoadError] = useState<string | null>(null);

  // Refs for containers & instances
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const leafletMarkerRef = useRef<L.Marker | null>(null);
  const leafletCircleRef = useRef<L.Circle | null>(null);
  const leafletTileLayerRef = useRef<L.TileLayer | null>(null);

  const googleMapRef = useRef<any>(null);
  const googleMarkerRef = useRef<any>(null);
  const googleCircleRef = useRef<any>(null);
  const googleSearchInputRef = useRef<HTMLInputElement | null>(null);
  const googleAutocompleteRef = useRef<any>(null);

  // Sync coords when modal opens
  useEffect(() => {
    if (isOpen) {
      const lat = parseCoord(initialLat, DEFAULT_LAT);
      const lng = parseCoord(initialLng, DEFAULT_LNG);
      setCurrentLat(lat);
      setCurrentLng(lng);
      setRadius(initialRadius || 200);
      setAddress(initialAddress || "");
      setCity(initialCity || "Mumbai");
      setSearchResults([]);
    }
  }, [isOpen, initialLat, initialLng, initialRadius, initialAddress, initialCity]);

  // Load Google Maps API Script dynamically if engine is google
  useEffect(() => {
    if (!isOpen || mapEngine !== "google") return;

    if ((window as any).google && (window as any).google.maps) {
      setGoogleLoaded(true);
      return;
    }

    if (!googleApiKey) {
      // No key provided
      setGoogleLoaded(false);
      return;
    }

    const scriptId = "google-maps-api-script";
    const existing = document.getElementById(scriptId);
    if (existing) {
      if ((window as any).google?.maps) {
        setGoogleLoaded(true);
      }
      return;
    }

    const script = document.createElement("script");
    script.id = scriptId;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${googleApiKey}&libraries=places,geometry`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      setGoogleLoaded(true);
      setGoogleLoadError(null);
    };

    script.onerror = () => {
      setGoogleLoadError("Could not load Google Maps API. Switched to OpenStreetMap.");
      setMapEngine("leaflet");
    };

    document.head.appendChild(script);
  }, [isOpen, mapEngine, googleApiKey]);

  // Reverse Geocode using Nominatim / OSM or Google
  const reverseGeocode = useCallback(
    async (lat: number, lng: number) => {
      try {
        if (mapEngine === "google" && (window as any).google?.maps) {
          const geocoder = new (window as any).google.maps.Geocoder();
          geocoder.geocode({ location: { lat, lng } }, (results: any, status: any) => {
            if (status === "OK" && results && results[0]) {
              const res = results[0];
              setAddress(res.formatted_address || "");
              for (const comp of res.address_components || []) {
                if (comp.types.includes("locality")) {
                  setCity(comp.long_name);
                }
                if (comp.types.includes("postal_code")) {
                  setPincode(comp.long_name);
                }
              }
            }
          });
          return;
        }

        // Fallback: Free Nominatim OpenStreetMap Reverse Geocoding
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
          { headers: { "Accept-Language": "en" } }
        );
        if (res.ok) {
          const data = await res.json();
          if (data && data.address) {
            const formatted = data.display_name || "";
            setAddress(formatted);
            const detectedCity =
              data.address.city ||
              data.address.town ||
              data.address.district ||
              data.address.suburb ||
              data.address.state_district ||
              "";
            if (detectedCity) setCity(detectedCity);
            if (data.address.postcode) setPincode(data.address.postcode);
          }
        }
      } catch (err) {
        console.warn("Reverse geocode failed:", err);
      }
    },
    [mapEngine]
  );

  // Initialize or update Leaflet Map
  useEffect(() => {
    if (!isOpen || mapEngine !== "leaflet" || !mapContainerRef.current) return;

    // Small delay to ensure modal DOM is fully rendered
    const timer = setTimeout(() => {
      if (!mapContainerRef.current) return;

      if (!leafletMapRef.current) {
        const map = L.map(mapContainerRef.current, {
          zoomControl: false,
          attributionControl: true,
        }).setView([currentLat, currentLng], 16);

        L.control.zoom({ position: "bottomright" }).addTo(map);

        // Street tiles
        const tileLayer = L.tileLayer(
          mapType === "satellite"
            ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 19,
            attribution:
              mapType === "satellite"
                ? "&copy; Esri &mdash; World Imagery"
                : "&copy; OpenStreetMap contributors",
          }
        ).addTo(map);
        leafletTileLayerRef.current = tileLayer;

        // Custom Draggable Marker
        const marker = L.marker([currentLat, currentLng], {
          icon: createLeafletPinIcon(),
          draggable: true,
        }).addTo(map);

        marker.on("dragend", (e: any) => {
          const pos = e.target.getLatLng();
          const newLat = parseFloat(pos.lat.toFixed(7));
          const newLng = parseFloat(pos.lng.toFixed(7));
          setCurrentLat(newLat);
          setCurrentLng(newLng);
          if (leafletCircleRef.current) {
            leafletCircleRef.current.setLatLng(pos);
          }
          reverseGeocode(newLat, newLng);
        });
        leafletMarkerRef.current = marker;

        // Geofence Circle
        const circle = L.circle([currentLat, currentLng], {
          radius: radius,
          color: "#2563EB",
          fillColor: "#3B82F6",
          fillOpacity: 0.2,
          weight: 2,
        }).addTo(map);
        leafletCircleRef.current = circle;

        // Click to place
        map.on("click", (e: L.LeafletMouseEvent) => {
          const newLat = parseFloat(e.latlng.lat.toFixed(7));
          const newLng = parseFloat(e.latlng.lng.toFixed(7));
          setCurrentLat(newLat);
          setCurrentLng(newLng);
          if (leafletMarkerRef.current) leafletMarkerRef.current.setLatLng(e.latlng);
          if (leafletCircleRef.current) leafletCircleRef.current.setLatLng(e.latlng);
          reverseGeocode(newLat, newLng);
        });

        leafletMapRef.current = map;
      } else {
        leafletMapRef.current.invalidateSize();
        leafletMapRef.current.setView([currentLat, currentLng]);
        if (leafletMarkerRef.current) {
          leafletMarkerRef.current.setLatLng([currentLat, currentLng]);
        }
        if (leafletCircleRef.current) {
          leafletCircleRef.current.setLatLng([currentLat, currentLng]);
          leafletCircleRef.current.setRadius(radius);
        }
      }
    }, 100);

    return () => {
      clearTimeout(timer);
    };
  }, [isOpen, mapEngine]);

  // Update Leaflet tile layer on mapType switch
  useEffect(() => {
    if (leafletMapRef.current && leafletTileLayerRef.current) {
      leafletMapRef.current.removeLayer(leafletTileLayerRef.current);
      const newLayer = L.tileLayer(
        mapType === "satellite"
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution:
            mapType === "satellite"
              ? "&copy; Esri &mdash; World Imagery"
              : "&copy; OpenStreetMap contributors",
        }
      ).addTo(leafletMapRef.current);
      leafletTileLayerRef.current = newLayer;
    }
  }, [mapType]);

  // Update Leaflet circle radius
  useEffect(() => {
    if (leafletCircleRef.current) {
      leafletCircleRef.current.setRadius(radius);
    }
  }, [radius]);

  // Initialize or update Google Map
  useEffect(() => {
    if (!isOpen || mapEngine !== "google" || !googleLoaded || !mapContainerRef.current) return;

    const timer = setTimeout(() => {
      const g = (window as any).google;
      if (!g?.maps || !mapContainerRef.current) return;

      const center = { lat: currentLat, lng: currentLng };

      if (!googleMapRef.current) {
        const map = new g.maps.Map(mapContainerRef.current, {
          center,
          zoom: 16,
          mapTypeId: mapType === "satellite" ? g.maps.MapTypeId.HYBRID : g.maps.MapTypeId.ROADMAP,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
        });

        const marker = new g.maps.Marker({
          position: center,
          map,
          draggable: true,
          animation: g.maps.Animation.DROP,
          title: "Site Location",
        });

        const circle = new g.maps.Circle({
          map,
          center,
          radius: radius,
          fillColor: "#3B82F6",
          fillOpacity: 0.2,
          strokeColor: "#2563EB",
          strokeWeight: 2,
        });

        marker.addListener("dragend", () => {
          const pos = marker.getPosition();
          if (pos) {
            const newLat = parseFloat(pos.lat().toFixed(7));
            const newLng = parseFloat(pos.lng().toFixed(7));
            setCurrentLat(newLat);
            setCurrentLng(newLng);
            circle.setCenter(pos);
            reverseGeocode(newLat, newLng);
          }
        });

        map.addListener("click", (e: any) => {
          if (e.latLng) {
            const newLat = parseFloat(e.latLng.lat().toFixed(7));
            const newLng = parseFloat(e.latLng.lng().toFixed(7));
            setCurrentLat(newLat);
            setCurrentLng(newLng);
            marker.setPosition(e.latLng);
            circle.setCenter(e.latLng);
            reverseGeocode(newLat, newLng);
          }
        });

        // Setup Autocomplete if search input exists
        if (googleSearchInputRef.current) {
          const autocomplete = new g.maps.places.Autocomplete(googleSearchInputRef.current, {
            fields: ["geometry", "formatted_address", "name", "address_components"],
          });
          autocomplete.addListener("place_changed", () => {
            const place = autocomplete.getPlace();
            if (place.geometry && place.geometry.location) {
              const loc = place.geometry.location;
              map.setCenter(loc);
              map.setZoom(17);
              marker.setPosition(loc);
              circle.setCenter(loc);
              const newLat = parseFloat(loc.lat().toFixed(7));
              const newLng = parseFloat(loc.lng().toFixed(7));
              setCurrentLat(newLat);
              setCurrentLng(newLng);
              setAddress(place.formatted_address || place.name || "");
              for (const comp of place.address_components || []) {
                if (comp.types.includes("locality")) setCity(comp.long_name);
                if (comp.types.includes("postal_code")) setPincode(comp.long_name);
              }
            }
          });
          googleAutocompleteRef.current = autocomplete;
        }

        googleMapRef.current = map;
        googleMarkerRef.current = marker;
        googleCircleRef.current = circle;
      } else {
        googleMapRef.current.setCenter(center);
        googleMarkerRef.current?.setPosition(center);
        googleCircleRef.current?.setCenter(center);
        googleCircleRef.current?.setRadius(radius);
        googleMapRef.current.setMapTypeId(
          mapType === "satellite" ? g.maps.MapTypeId.HYBRID : g.maps.MapTypeId.ROADMAP
        );
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [isOpen, mapEngine, googleLoaded]);

  // Update Google Maps radius
  useEffect(() => {
    if (googleCircleRef.current) {
      googleCircleRef.current.setRadius(radius);
    }
  }, [radius]);

  // Clean up when switching engines or closing
  useEffect(() => {
    if (!isOpen) {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
        leafletMarkerRef.current = null;
        leafletCircleRef.current = null;
        leafletTileLayerRef.current = null;
      }
      googleMapRef.current = null;
      googleMarkerRef.current = null;
      googleCircleRef.current = null;
    }
  }, [isOpen]);

  // Search Address handler for OpenStreetMap / Nominatim
  const handleSearchOSM = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const q = encodeURIComponent(searchQuery.trim());
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${q}&limit=5`,
        { headers: { "Accept-Language": "en" } }
      );
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data || []);
        if (data && data.length > 0) {
          applyLocation(parseFloat(data[0].lat), parseFloat(data[0].lon), data[0].display_name);
        }
      }
    } catch (err) {
      console.error("Search failed:", err);
    } finally {
      setIsSearching(false);
    }
  };

  const applyLocation = (lat: number, lng: number, placeName?: string) => {
    const fixedLat = parseFloat(lat.toFixed(7));
    const fixedLng = parseFloat(lng.toFixed(7));
    setCurrentLat(fixedLat);
    setCurrentLng(fixedLng);
    if (placeName) setAddress(placeName);

    if (mapEngine === "leaflet" && leafletMapRef.current) {
      leafletMapRef.current.setView([fixedLat, fixedLng], 16);
      if (leafletMarkerRef.current) leafletMarkerRef.current.setLatLng([fixedLat, fixedLng]);
      if (leafletCircleRef.current) leafletCircleRef.current.setLatLng([fixedLat, fixedLng]);
    } else if (mapEngine === "google" && googleMapRef.current) {
      const center = { lat: fixedLat, lng: fixedLng };
      googleMapRef.current.setCenter(center);
      googleMarkerRef.current?.setPosition(center);
      googleCircleRef.current?.setCenter(center);
    }

    reverseGeocode(fixedLat, fixedLng);
    setSearchResults([]);
  };

  // Detect GPS
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        applyLocation(pos.coords.latitude, pos.coords.longitude);
        setLocatingUser(false);
      },
      (err) => {
        alert(`Could not fetch location: ${err.message}`);
        setLocatingUser(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Preset location quick jumps
  const presets = [
    { name: "Mumbai (BKC)", lat: 19.0628, lng: 72.8804 },
    { name: "Andheri East", lat: 19.1136, lng: 72.8697 },
    { name: "Thane", lat: 19.2183, lng: 72.9781 },
    { name: "Navi Mumbai", lat: 19.033, lng: 73.0297 },
    { name: "Pune", lat: 18.5204, lng: 73.8567 },
  ];

  // Save / Confirm
  const handleConfirm = () => {
    onSelect({
      latitude: currentLat,
      longitude: currentLng,
      geofenceRadius: radius,
      address: syncAddress ? address : undefined,
      city: syncAddress ? city : undefined,
      pincode: syncAddress ? pincode : undefined,
    });
    onClose();
  };

  const handleSaveApiKey = () => {
    if (googleApiKey.trim()) {
      localStorage.setItem("nexbuild_google_maps_key", googleApiKey.trim());
      setMapEngine("google");
    } else {
      localStorage.removeItem("nexbuild_google_maps_key");
    }
    setShowKeyConfig(false);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-4xl max-h-[95vh] flex flex-col rounded-2xl shadow-2xl bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 text-slate-900 dark:text-dark-100 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-dark-700 bg-slate-50/80 dark:bg-dark-750/80 shrink-0">
          <div className="flex items-center gap-3">
            <span className="flex items-center justify-center w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-950/40 text-primary-600 dark:text-primary-400 border border-primary-200/50 dark:border-primary-800/40 shrink-0">
              <MapPinIcon className="size-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                {title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-dark-300">
                Click on the map or drag the pin to set the site GPS coordinates and attendance geofence radius.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Engine Switcher */}
            <div className="hidden sm:flex items-center bg-slate-200 dark:bg-dark-700 p-0.5 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  if (!googleApiKey && mapEngine !== "google") {
                    setShowKeyConfig(true);
                  }
                  setMapEngine("google");
                }}
                className={`px-2.5 py-1 rounded-md transition ${
                  mapEngine === "google"
                    ? "bg-white dark:bg-dark-800 text-primary-600 dark:text-primary-400 shadow-xs"
                    : "text-slate-600 dark:text-dark-300 hover:text-slate-900"
                }`}
              >
                Google Maps
              </button>
              <button
                type="button"
                onClick={() => setMapEngine("leaflet")}
                className={`px-2.5 py-1 rounded-md transition ${
                  mapEngine === "leaflet"
                    ? "bg-white dark:bg-dark-800 text-primary-600 dark:text-primary-400 shadow-xs"
                    : "text-slate-600 dark:text-dark-300 hover:text-slate-900"
                }`}
              >
                OpenStreetMap
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowKeyConfig(!showKeyConfig)}
              title="Google Maps API Key Settings"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-700"
            >
              <Cog6ToothIcon className="size-5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-700"
            >
              <XMarkIcon className="size-5" />
            </button>
          </div>
        </div>

        {/* Load Error Banner */}
        {googleLoadError && (
          <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
            <span>{googleLoadError}</span>
            <button
              type="button"
              onClick={() => setGoogleLoadError(null)}
              className="text-rose-500 hover:text-rose-700 font-bold ml-2"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* API Key Config Dropdown Banner */}
        {showKeyConfig && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/50 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex-1">
                <span className="font-bold text-amber-800 dark:text-amber-300">
                  Google Maps JavaScript API Key:
                </span>
                <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                  Enter your key below or set <code className="bg-amber-100 dark:bg-amber-900/60 px-1 py-0.5 rounded font-mono">VITE_GOOGLE_MAPS_API_KEY</code>. If you don't have one, OpenStreetMap works without any key!
                </p>
                <div className="mt-2 flex items-center gap-2 max-w-md">
                  <input
                    type="text"
                    autoComplete="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    placeholder="AIzaSy..."
                    value={googleApiKey}
                    onChange={(e) => setGoogleApiKey(e.target.value)}
                    style={{ WebkitTextSecurity: "disc" } as any}
                    className="flex-1 px-2.5 py-1 text-xs rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-dark-800 font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleSaveApiKey}
                    className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold"
                  >
                    Save Key
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Search & Tool Bar */}
        <div className="p-3 bg-white dark:bg-dark-800 border-b border-slate-200 dark:border-dark-700 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          {/* Search Box */}
          <div className="relative flex-1 min-w-[240px]">
            {mapEngine === "google" && googleLoaded ? (
              <div className="relative">
                <MagnifyingGlassIcon className="size-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  ref={googleSearchInputRef}
                  type="text"
                  placeholder="Search landmark, road, or project address via Google Places..."
                  className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-750 text-slate-900 dark:text-dark-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            ) : (
              <form onSubmit={handleSearchOSM} className="relative flex items-center">
                <MagnifyingGlassIcon className="size-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search site address, landmark, or area (e.g. Kurla East, Mumbai)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-20 py-2 text-xs rounded-xl border border-slate-200 dark:border-dark-700 bg-slate-50 dark:bg-dark-750 text-slate-900 dark:text-dark-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                <button
                  type="submit"
                  disabled={isSearching}
                  className="absolute right-1.5 px-2.5 py-1 bg-primary-600 hover:bg-primary-700 text-white text-[11px] font-bold rounded-lg shadow-xs"
                >
                  {isSearching ? <ArrowPathIcon className="size-3.5 animate-spin" /> : "Search"}
                </button>
              </form>
            )}

            {/* Suggestions dropdown for OSM */}
            {searchResults.length > 1 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 rounded-xl shadow-xl z-50 overflow-hidden divide-y divide-slate-100 dark:divide-dark-700 text-xs">
                {searchResults.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      applyLocation(parseFloat(item.lat), parseFloat(item.lon), item.display_name)
                    }
                    className="w-full text-left p-2.5 hover:bg-slate-50 dark:hover:bg-dark-700 flex items-center gap-2 text-slate-700 dark:text-dark-200"
                  >
                    <MapPinIcon className="size-4 shrink-0 text-primary-500" />
                    <span className="truncate">{item.display_name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick presets & action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleDetectGPS}
              disabled={locatingUser}
              className="px-2.5 py-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800 hover:bg-blue-100 rounded-lg text-xs font-semibold flex items-center gap-1 transition"
            >
              <MapPinIcon className="size-3.5" />
              {locatingUser ? "Locating..." : "My GPS"}
            </button>

            {/* View Mode: Map / Satellite */}
            <div className="flex items-center bg-slate-100 dark:bg-dark-700 p-0.5 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => setMapType("roadmap")}
                className={`px-2 py-1 rounded-md text-[11px] ${
                  mapType === "roadmap"
                    ? "bg-white dark:bg-dark-800 text-slate-900 dark:text-white shadow-xs font-bold"
                    : "text-slate-500 dark:text-dark-400"
                }`}
              >
                Roadmap
              </button>
              <button
                type="button"
                onClick={() => setMapType("satellite")}
                className={`px-2 py-1 rounded-md text-[11px] ${
                  mapType === "satellite"
                    ? "bg-white dark:bg-dark-800 text-slate-900 dark:text-white shadow-xs font-bold"
                    : "text-slate-500 dark:text-dark-400"
                }`}
              >
                Satellite
              </button>
            </div>
          </div>
        </div>

        {/* Preset City Pills */}
        <div className="px-3 py-1.5 bg-slate-50 dark:bg-dark-750 border-b border-slate-200 dark:border-dark-700 flex items-center gap-1.5 overflow-x-auto text-[11px] shrink-0">
          <span className="text-slate-400 font-medium shrink-0">Quick Jumps:</span>
          {presets.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => applyLocation(p.lat, p.lng, p.name)}
              className="px-2 py-0.5 rounded-md bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 text-slate-700 dark:text-dark-200 hover:border-primary-500 hover:text-primary-600 transition shrink-0"
            >
              {p.name}
            </button>
          ))}
        </div>

        {/* Map Canvas */}
        <div className="relative w-full h-[380px] sm:h-[430px] bg-slate-100 dark:bg-dark-900 overflow-hidden">
          {mapEngine === "google" && !googleApiKey && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center p-6 text-center bg-white/90 dark:bg-dark-800/95 backdrop-blur-xs">
              <GlobeAmericasIcon className="size-12 text-primary-500 mb-2" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Google Maps API Key Not Set
              </h3>
              <p className="text-xs text-slate-500 dark:text-dark-300 max-w-md mt-1">
                You can configure a Google Maps API Key in settings, or use the interactive OpenStreetMap engine right now with zero setup.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMapEngine("leaflet")}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-xl text-xs font-bold shadow-md transition"
                >
                  Switch to OpenStreetMap (Works Free & Offline)
                </button>
                <button
                  type="button"
                  onClick={() => setShowKeyConfig(true)}
                  className="px-3 py-2 bg-slate-200 dark:bg-dark-700 text-slate-700 dark:text-dark-200 rounded-xl text-xs font-semibold"
                >
                  Enter Google Key
                </button>
              </div>
            </div>
          )}

          <div ref={mapContainerRef} className="w-full h-full" style={{ zIndex: 1 }} />

          {/* Floating Live Geofence Banner on Map */}
          <div className="absolute top-3 right-3 z-10 bg-white/90 dark:bg-dark-800/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-slate-200 dark:border-dark-700 shadow-md text-xs pointer-events-auto">
            <span className="font-semibold text-primary-700 dark:text-primary-300 flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-blue-500 animate-pulse"></span>
              Geofence Radius: <strong className="font-mono">{radius}m</strong>
            </span>
          </div>
        </div>

        {/* Footer: Selected Coordinates, Radius Control, Address Preview & Confirm */}
        <div className="p-4 bg-slate-50 dark:bg-dark-750 border-t border-slate-200 dark:border-dark-700 space-y-3 shrink-0">
          {/* Coordinates & Radius Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-2.5 rounded-xl bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Latitude
              </label>
              <div className="font-mono text-xs font-bold text-slate-800 dark:text-dark-100">
                {currentLat.toFixed(7)}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700">
              <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Longitude
              </label>
              <div className="font-mono text-xs font-bold text-slate-800 dark:text-dark-100">
                {currentLng.toFixed(7)}
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white dark:bg-dark-800 border border-slate-200 dark:border-dark-700 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                <span>Geofence Radius</span>
                <span className="font-mono text-primary-600 dark:text-primary-400 text-xs">
                  {radius} meters
                </span>
              </div>
              <input
                type="range"
                min="50"
                max="2500"
                step="25"
                value={radius}
                onChange={(e) => setRadius(Number(e.target.value))}
                className="w-full accent-primary-600 cursor-pointer h-1.5 bg-slate-200 dark:bg-dark-600 rounded-lg"
              />
            </div>
          </div>

          {/* Detected Address Summary */}
          {address && (
            <div className="text-xs bg-white dark:bg-dark-800 p-2.5 rounded-xl border border-slate-200 dark:border-dark-700 flex items-start justify-between gap-3">
              <div className="flex items-start gap-1.5 flex-1 min-w-0">
                <MapPinIcon className="size-4 shrink-0 text-red-500 mt-0.5" />
                <div className="truncate">
                  <p className="font-semibold text-slate-800 dark:text-dark-100 truncate">
                    {address}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    City: <span className="font-medium text-slate-600 dark:text-dark-300">{city || "Mumbai"}</span>
                    {pincode ? ` • PIN: ${pincode}` : ""}
                  </p>
                </div>
              </div>

              <label className="flex items-center gap-1.5 shrink-0 text-[11px] text-slate-600 dark:text-dark-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={syncAddress}
                  onChange={(e) => setSyncAddress(e.target.checked)}
                  className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                />
                <span>Auto-fill Site Address</span>
              </label>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Engine: <strong className="text-slate-600 dark:text-dark-300 uppercase">{mapEngine}</strong> ({mapType})
            </span>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-dark-600 text-slate-700 dark:text-dark-200 hover:bg-slate-100 dark:hover:bg-dark-700 text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold shadow-md flex items-center gap-1.5 transition"
              >
                <CheckIcon className="size-4" /> Use Selected Location
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
