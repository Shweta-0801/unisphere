import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  MapPin,
  Search,
  LocateFixed,
  RotateCcw,
  X,
  Crosshair,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import {
  CHITKARA_CAMPUS_CENTER,
  buildCampusLocationOptions,
  fetchOsmCampusLocations,
  searchNominatimCampus,
  isWithinCampusBounds,
} from "../../data/chitkaraCampusData";
import {
  createReportMarkerIcon,
  createCampusPoiIcon,
  escapeHtml,
} from "../../utils/leafletMarkers";

export default function CampusLocationPicker({
  formType,
  locationName,
  setLocationName,
  locationDescription,
  setLocationDescription,
  latitude,
  longitude,
  onCoordinatesChange,
  fieldErrors = {},
  clearFieldError,
}) {
  const { td } = useLanguage();

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const selectedMarkerRef = useRef(null);
  const poiLayerRef = useRef(null);

  const [osmPois, setOsmPois] = useState([]);
  const [nominatimResults, setNominatimResults] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSearchingOsm, setIsSearchingOsm] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [statusNote, setStatusNote] = useState("");
  const [geoError, setGeoError] = useState("");

  const hasPin =
    typeof latitude === "number" &&
    Number.isFinite(latitude) &&
    typeof longitude === "number" &&
    Number.isFinite(longitude);

  // Load verified OpenStreetMap POIs inside Chitkara University, Rajpura
  useEffect(() => {
    const controller = new AbortController();
    fetchOsmCampusLocations(controller.signal).then((pois) => {
      if (Array.isArray(pois) && pois.length > 0) {
        setOsmPois(pois);
      }
    });
    return () => controller.abort();
  }, []);

  // Debounced Nominatim search bounded to Chitkara University, Rajpura
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setNominatimResults([]);
      setIsSearchingOsm(false);
      return undefined;
    }

    const controller = new AbortController();
    setIsSearchingOsm(true);
    const timer = setTimeout(async () => {
      const results = await searchNominatimCampus(trimmed, controller.signal);
      setNominatimResults(results);
      setIsSearchingOsm(false);
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const combinedOptions = useMemo(() => {
    const base = buildCampusLocationOptions(osmPois);
    const merged = [...base];
    const seen = new Set(base.map((o) => `${o.name.toLowerCase()}::${o.latitude ?? "none"}`));

    for (const nom of nominatimResults) {
      const key = `${nom.name.toLowerCase()}::${nom.latitude}`;
      if (!seen.has(key)) {
        merged.push(nom);
        seen.add(key);
      }
    }
    return merged;
  }, [osmPois, nominatimResults]);

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return combinedOptions.slice(0, 10);
    return combinedOptions
      .filter(
        (opt) =>
          opt.name.toLowerCase().includes(q) ||
          String(opt.tag || "").toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [combinedOptions, searchQuery]);

  // Keep latest callbacks accessible inside Leaflet event listeners
  const latestRef = useRef({
    locationName,
    setLocationName,
    onCoordinatesChange,
    clearFieldError,
    td,
  });
  useEffect(() => {
    latestRef.current = {
      locationName,
      setLocationName,
      onCoordinatesChange,
      clearFieldError,
      td,
    };
  });

  // Initialize Leaflet Picker Map centered on Chitkara University, Rajpura
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return undefined;

    const initialLat = hasPin ? latitude : CHITKARA_CAMPUS_CENTER.latitude;
    const initialLng = hasPin ? longitude : CHITKARA_CAMPUS_CENTER.longitude;
    const initialZoom = hasPin
      ? CHITKARA_CAMPUS_CENTER.focusZoom
      : CHITKARA_CAMPUS_CENTER.defaultZoom;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: initialZoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    poiLayerRef.current = L.layerGroup().addTo(map);

    map.on("click", (e) => {
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      const {
        locationName: currentName,
        setLocationName: updateName,
        onCoordinatesChange: updateCoords,
        clearFieldError: clearErr,
      } = latestRef.current;

      updateCoords(lat, lng);
      if (!String(currentName || "").trim()) {
        updateName("Chitkara University Campus (Pinned Spot)");
      }
      clearErr?.("location");
      clearErr?.("coordinates");
      setGeoError("");
      setStatusNote(`Pin placed manually at ${lat.toFixed(5)}, ${lng.toFixed(5)}.`);
    });

    mapInstanceRef.current = map;

    // Ensure tiles size properly if form tab just mounted
    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      selectedMarkerRef.current = null;
      poiLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Render verified OSM POIs as clickable helper dots on the picker map
  useEffect(() => {
    const layer = poiLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const poi of osmPois) {
      if (!Number.isFinite(poi.latitude) || !Number.isFinite(poi.longitude)) continue;
      const marker = L.marker([poi.latitude, poi.longitude], {
        icon: createCampusPoiIcon(),
        title: poi.name,
      });

      marker.bindTooltip(
        `<div class="lf-poi-tooltip"><strong>${escapeHtml(poi.name)}</strong><span>${escapeHtml(
          poi.tag || "Campus Landmark"
        )}</span></div>`,
        { direction: "top", offset: [0, -6] }
      );

      marker.on("click", () => {
        const {
          setLocationName: updateName,
          onCoordinatesChange: updateCoords,
          clearFieldError: clearErr,
        } = latestRef.current;
        updateName(poi.name);
        updateCoords(poi.latitude, poi.longitude);
        clearErr?.("location");
        clearErr?.("coordinates");
        setGeoError("");
        setStatusNote(`Selected OpenStreetMap landmark: ${poi.name}`);
      });

      marker.addTo(layer);
    }
  }, [osmPois]);

  // Sync selected marker pin (red for Lost, green for Found) and drag events
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (!hasPin) {
      if (selectedMarkerRef.current) {
        selectedMarkerRef.current.remove();
        selectedMarkerRef.current = null;
      }
      return;
    }

    const icon = createReportMarkerIcon(formType, { selected: true, draggable: true });

    if (!selectedMarkerRef.current) {
      const marker = L.marker([latitude, longitude], {
        icon,
        draggable: true,
        zIndexOffset: 500,
      }).addTo(map);

      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        const lat = Number(pos.lat.toFixed(6));
        const lng = Number(pos.lng.toFixed(6));
        latestRef.current.onCoordinatesChange(lat, lng);
        latestRef.current.clearFieldError?.("coordinates");
        setStatusNote(`Pin moved to ${lat.toFixed(5)}, ${lng.toFixed(5)}.`);
      });

      selectedMarkerRef.current = marker;
    } else {
      selectedMarkerRef.current.setLatLng([latitude, longitude]);
      selectedMarkerRef.current.setIcon(icon);
    }
  }, [hasPin, latitude, longitude, formType]);

  const handleSelectOption = (option) => {
    setLocationName(option.name);
    setSearchQuery(option.name);
    setIsSearchOpen(false);
    clearFieldError?.("location");
    clearFieldError?.("coordinates");
    setGeoError("");

    const map = mapInstanceRef.current;
    if (Number.isFinite(option.latitude) && Number.isFinite(option.longitude)) {
      onCoordinatesChange(option.latitude, option.longitude);
      setStatusNote(
        `Pinned "${option.name}" using verified coordinates (${option.latitude.toFixed(
          5
        )}, ${option.longitude.toFixed(5)}). Drag or click map to adjust.`
      );
      if (map) {
        map.flyTo([option.latitude, option.longitude], CHITKARA_CAMPUS_CENTER.focusZoom, {
          duration: 0.6,
        });
      }
    } else {
      // Never fabricate coordinates for unmapped buildings
      onCoordinatesChange(null, null);
      setStatusNote(
        `Location name set to "${option.name}". Click on the Chitkara University map below to place your exact pin manually.`
      );
      if (map) {
        map.flyTo(
          [CHITKARA_CAMPUS_CENTER.latitude, CHITKARA_CAMPUS_CENTER.longitude],
          CHITKARA_CAMPUS_CENTER.defaultZoom,
          { duration: 0.6 }
        );
      }
    }
  };

  const handleUseCurrentLocation = () => {
    setGeoError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoError("Browser geolocation is not supported on this device. Please click on the map to place a pin manually.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));

        onCoordinatesChange(lat, lng);
        if (!String(locationName || "").trim()) {
          setLocationName(
            isWithinCampusBounds(lat, lng)
              ? "Chitkara University Campus (Current Location)"
              : "Reported Pin Location"
          );
        }
        clearFieldError?.("location");
        clearFieldError?.("coordinates");

        const nearCampus = isWithinCampusBounds(lat, lng);
        setStatusNote(
          nearCampus
            ? `Current location pinned on Chitkara campus (${lat.toFixed(5)}, ${lng.toFixed(5)}).`
            : `Current location pinned (${lat.toFixed(5)}, ${lng.toFixed(5)}). Note: this appears outside Chitkara University Rajpura bounds — drag the pin or reset map if needed.`
        );

        mapInstanceRef.current?.flyTo([lat, lng], CHITKARA_CAMPUS_CENTER.focusZoom, {
          duration: 0.7,
        });
      },
      (err) => {
        setIsLocating(false);
        if (err.code === 1) {
          setGeoError(
            "Location permission was denied. You can search a campus spot or click directly on the map to place a pin."
          );
        } else {
          setGeoError(
            "Unable to retrieve your current GPS position. Please place a pin manually on the map."
          );
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleResetMapView = () => {
    mapInstanceRef.current?.flyTo(
      [CHITKARA_CAMPUS_CENTER.latitude, CHITKARA_CAMPUS_CENTER.longitude],
      CHITKARA_CAMPUS_CENTER.defaultZoom,
      { duration: 0.5 }
    );
  };

  const handleClearPin = () => {
    onCoordinatesChange(null, null);
    setStatusNote("Map pin cleared. Click anywhere on the map to place a new pin.");
  };

  const mainQuestionLabel =
    formType === "found"
      ? td("Where did you find it?")
      : td("Where did you lose it?");

  return (
    <div className="location-picker-section">
      {/* Main dynamic question label */}
      <div className="form-group">
        <label className="form-label" htmlFor="campusLocationSearch">
          {mainQuestionLabel}{" "}
          <span className="field-required" aria-hidden="true">*</span>
          <span className="sr-only"> ({td("required")})</span>
        </label>

        {/* Search + Geolocation Row */}
        <div className="location-search-toolbar">
          <div className="location-search-input-wrap">
            <Search size={15} className="location-search-icon" aria-hidden="true" />
            <input
              id="campusLocationSearch"
              type="text"
              autoComplete="off"
              className="form-input location-search-input"
              placeholder={td("Search Chitkara University locations (e.g. Turing Block, Library)...")}
              value={searchQuery}
              onFocus={() => setIsSearchOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setIsSearchOpen(true);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="location-search-clear-btn"
                aria-label={td("Clear location search")}
                onClick={() => {
                  setSearchQuery("");
                  setNominatimResults([]);
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}

            {isSearchOpen && (
              <div
                className="location-search-dropdown"
                role="listbox"
                aria-label={td("Chitkara University campus locations")}
              >
                {isSearchingOsm && (
                  <div className="location-dropdown-status">
                    {td("Searching OpenStreetMap for Chitkara University...")}
                  </div>
                )}

                {filteredOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={locationName === opt.name}
                    className="location-dropdown-option"
                    onClick={() => handleSelectOption(opt)}
                  >
                    <div className="location-option-main">
                      <MapPin size={14} aria-hidden="true" />
                      <span className="location-option-name">{opt.name}</span>
                    </div>
                    <span
                      className={`location-option-badge ${
                        opt.verified ? "badge-verified" : "badge-manual"
                      }`}
                    >
                      {opt.verified ? td("Map Pin") : td("Manual Pin")}
                    </span>
                  </button>
                ))}

                {filteredOptions.length === 0 && !isSearchingOsm && (
                  <div className="location-dropdown-empty">
                    {td("No matching landmark found. Type the name below and click the map to pin it manually.")}
                  </div>
                )}

                <button
                  type="button"
                  className="location-dropdown-close"
                  onClick={() => setIsSearchOpen(false)}
                >
                  {td("Close suggestions")}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="unisphere-btn unisphere-btn-outline location-geo-btn"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            aria-busy={isLocating}
          >
            <LocateFixed size={15} aria-hidden="true" />
            <span>
              {isLocating ? td("Locating...") : td("Use Current Location")}
            </span>
          </button>
        </div>

        <p className="no-photo-hint">
          {td(
            "Search a Chitkara University Rajpura location, click a landmark, or click anywhere on the map below to drop/drag your pin. Current location is strictly optional and never accessed automatically."
          )}
        </p>
      </div>

      {/* Interactive Leaflet Picker Map */}
      <div className="picker-map-card">
        <div className="picker-map-toolbar">
          <div className="picker-coords-status">
            <Crosshair size={14} aria-hidden="true" />
            {hasPin ? (
              <span>
                <strong>{td("Pin Active:")}</strong> {latitude.toFixed(5)}, {longitude.toFixed(5)}{" "}
                <span className="picker-drag-hint">({td("Drag pin or click map to adjust")})</span>
              </span>
            ) : (
              <span>
                {td("Click anywhere on the Chitkara University map to place a manual pin")}
              </span>
            )}
          </div>

          <div className="picker-map-actions">
            {hasPin && (
              <button
                type="button"
                className="picker-action-btn"
                onClick={handleClearPin}
                title={td("Remove map pin")}
              >
                <X size={13} aria-hidden="true" />
                <span>{td("Clear Pin")}</span>
              </button>
            )}
            <button
              type="button"
              className="picker-action-btn"
              onClick={handleResetMapView}
              title={td("Center map on Chitkara University, Rajpura")}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{td("Reset Map")}</span>
            </button>
          </div>
        </div>

        <div
          ref={mapContainerRef}
          className="leaflet-picker-canvas"
          role="application"
          aria-label={td("Interactive Chitkara University Rajpura location picker map")}
        />
      </div>

      {statusNote && (
        <p className="picker-status-note" role="status" aria-live="polite">
          {statusNote}
        </p>
      )}

      {geoError && (
        <p className="field-error-text" role="alert">
          {td(geoError)}
        </p>
      )}

      {/* Explicit Location Name & Optional Location Description */}
      <div className="location-fields-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="itemLocation">
            {td("Location Name")}{" "}
            <span className="field-required" aria-hidden="true">*</span>
            <span className="sr-only"> ({td("required")})</span>
          </label>
          <input
            id="itemLocation"
            name="locationName"
            type="text"
            required
            aria-required="true"
            aria-invalid={Boolean(fieldErrors.location)}
            aria-describedby={fieldErrors.location ? "itemLocation-error" : undefined}
            className={`form-input ${fieldErrors.location ? "form-input-error" : ""}`}
            placeholder={td("e.g. Turing Block, Central Library, Exploretorium")}
            value={locationName}
            onChange={(e) => {
              setLocationName(e.target.value);
              clearFieldError?.("location");
            }}
          />
          {fieldErrors.location && (
            <p id="itemLocation-error" className="field-error-text" role="alert">
              {td(fieldErrors.location)}
            </p>
          )}
          {fieldErrors.coordinates && (
            <p className="field-error-text" role="alert">
              {td(fieldErrors.coordinates)}
            </p>
          )}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="itemLocationDescription">
            {td("Location Description (Optional)")}
          </label>
          <input
            id="itemLocationDescription"
            name="locationDescription"
            type="text"
            className="form-input"
            placeholder={td("e.g. 2nd floor near Room 204 or main lawn bench")}
            value={locationDescription}
            onChange={(e) => setLocationDescription(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
