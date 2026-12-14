import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import {
  Search,
  RotateCcw,
  Filter,
  MapPin,
  X,
  Calendar,
  Tag,
  Eye,
  Compass,
} from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import {
  CHITKARA_CAMPUS_CENTER,
  REPORT_CATEGORIES,
  CAMPUS_LOCATION_SUGGESTIONS,
  fetchOsmCampusLocations,
  buildCampusLocationOptions,
} from "../../data/chitkaraCampusData";
import {
  hasValidCoordinates,
  isReportOwnedByUser,
  toPublicReportView,
} from "../../utils/lostFoundService";
import {
  createCampusPoiIcon,
  createReportMarkerIcon,
  escapeHtml,
} from "../../utils/leafletMarkers";

function formatShortDescription(text, maxLen = 110) {
  const clean = String(text || "").trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trim()}…`;
}

function getLocalDateKey(timestamp) {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function CampusMap({
  activeMapReports,
  mapFilter,
  setMapFilter,
  selectedMarkerReport,
  setSelectedMarkerReport,
  handleMarkAsFound,
  formatTimeAgo,
  formatDate,
  setActiveSection,
  currentUserId,
}) {
  const { t, td, tl } = useLanguage();

  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const campusPlacesLayerRef = useRef(null);
  const markerInstancesRef = useRef(new Map());

  // Filters & Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("all");
  const [customDate, setCustomDate] = useState(() => getLocalDateKey(Date.now()));
  const [locationFilter, setLocationFilter] = useState("all");
  const [osmPois, setOsmPois] = useState([]);
  const [fullReportModalItem, setFullReportModalItem] = useState(null);
  const [mapNotice, setMapNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetchOsmCampusLocations(controller.signal).then((pois) => {
      if (Array.isArray(pois) && pois.length > 0) {
        setOsmPois(pois);
      }
    });
    return () => controller.abort();
  }, []);

  // Unique location options derived from active reports + Chitkara suggestions
  const locationFilterOptions = useMemo(() => {
    const set = new Set();
    for (const r of activeMapReports) {
      const loc = String(r.locationName || r.location || "").trim();
      if (loc) set.add(loc);
    }
    for (const s of CAMPUS_LOCATION_SUGGESTIONS) {
      set.add(s.name);
    }
    return Array.from(set);
  }, [activeMapReports]);

  // Apply all dynamic filters (Type, Category, Date, Location, Search)
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nowMs = Date.now();
    const todayKey = getLocalDateKey(nowMs);

    return activeMapReports.filter((item) => {
      if (mapFilter === "lost" && item.type !== "lost") return false;
      if (mapFilter === "found" && item.type !== "found") return false;

      if (categoryFilter !== "all" && (item.category || "Other") !== categoryFilter) {
        return false;
      }

      if (locationFilter !== "all") {
        const itemLoc = String(item.locationName || item.location || "").trim().toLowerCase();
        if (itemLoc !== locationFilter.toLowerCase()) return false;
      }

      if (dateFilter === "1h") {
        if (nowMs - item.createdAt > 60 * 60 * 1000) return false;
      } else if (dateFilter === "today") {
        if (getLocalDateKey(item.createdAt) !== todayKey) return false;
      } else if (dateFilter === "custom" && customDate) {
        if (getLocalDateKey(item.createdAt) !== customDate) return false;
      }

      if (q) {
        const haystack = [
          item.itemName,
          item.description,
          item.category,
          item.locationName,
          item.location,
          item.locationDescription,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    activeMapReports,
    mapFilter,
    categoryFilter,
    locationFilter,
    dateFilter,
    customDate,
    searchQuery,
  ]);

  // Only reports with verified/user-placed coordinates are rendered as map markers
  const pinnedReports = useMemo(
    () => filteredReports.filter((item) => hasValidCoordinates(item)),
    [filteredReports]
  );

  // Matching campus locations for search dropdown
  const matchingCampusLocations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return buildCampusLocationOptions(osmPois)
      .filter((loc) => loc.name.toLowerCase().includes(q))
      .slice(0, 5);
  }, [osmPois, searchQuery]);

  const hasActiveAdvancedFilters =
    mapFilter !== "all" ||
    categoryFilter !== "all" ||
    dateFilter !== "all" ||
    locationFilter !== "all" ||
    searchQuery.trim() !== "";

  const latestCallbacksRef = useRef({
    setSelectedMarkerReport,
    setFullReportModalItem,
    formatDate,
    formatTimeAgo,
    currentUserId,
    td,
  });
  useEffect(() => {
    latestCallbacksRef.current = {
      setSelectedMarkerReport,
      setFullReportModalItem,
      formatDate,
      formatTimeAgo,
      currentUserId,
      td,
    };
  });

  // Escape key closes full report modal
  useEffect(() => {
    if (!fullReportModalItem) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setFullReportModalItem(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullReportModalItem]);

  // Initialize Leaflet map centered on Chitkara University, Rajpura
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return undefined;

    const map = L.map(mapContainerRef.current, {
      center: [CHITKARA_CAMPUS_CENTER.latitude, CHITKARA_CAMPUS_CENTER.longitude],
      zoom: CHITKARA_CAMPUS_CENTER.defaultZoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    campusPlacesLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    const resizeTimer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
      campusPlacesLayerRef.current = null;
      markerInstancesRef.current.clear();
    };
  }, []);

  // Show named campus features from OpenStreetMap (buildings, grounds, gates and amenities).
  // Unmapped suggestions deliberately stay searchable but are never assigned invented pins.
  useEffect(() => {
    const layer = campusPlacesLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const place of osmPois) {
      if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude)) continue;
      const marker = L.marker([place.latitude, place.longitude], {
        icon: createCampusPoiIcon(),
        title: place.name,
        keyboard: true,
        alt: place.name,
      });
      marker.bindTooltip(escapeHtml(place.name), {
        permanent: true,
        direction: "top",
        offset: [0, -5],
        className: "lf-campus-place-label",
      });
      marker.bindPopup(
        `<div class="lf-campus-place-popup"><strong>${escapeHtml(place.name)}</strong><span>${escapeHtml(place.tag || "OpenStreetMap campus feature")}</span><small>OpenStreetMap</small></div>`
      );
      marker.addTo(layer);
    }

  }, [osmPois]);

  // Build HTML content for a privacy-safe marker popup
  const buildPopupElement = (report) => {
    const { formatDate: fmtDate, currentUserId: uid, td: translate } = latestCallbacksRef.current;
    const pub = toPublicReportView(report, uid);
    const isLost = pub.type === "lost";
    const statusText = isLost ? translate("LOST ITEM") : translate("FOUND ITEM");
    const reportedDateText = fmtDate
      ? fmtDate(pub.createdAt)
      : new Date(pub.createdAt).toLocaleString();
    const shortDesc = formatShortDescription(pub.description, 105);
    const locLabel = pub.locationName || translate("Chitkara University Campus");
    const locDesc = pub.locationDescription
      ? `<div class="lf-popup-loc-desc">${escapeHtml(pub.locationDescription)}</div>`
      : "";

    const mediaHtml = pub.photo
      ? `<div class="lf-popup-media"><img src="${escapeHtml(pub.photo)}" alt="${escapeHtml(
          pub.itemName
        )}" class="lf-popup-img" /></div>`
      : `<div class="lf-popup-no-img">${escapeHtml(translate("No photo provided"))}</div>`;

    const container = document.createElement("div");
    container.className = "lf-leaflet-popup-card";
    container.innerHTML = `
      ${mediaHtml}
      <div class="lf-popup-body">
        <div class="lf-popup-badges">
          <span class="lf-popup-status ${isLost ? "is-lost" : "is-found"}">${escapeHtml(
      statusText
    )}</span>
          <span class="lf-popup-category">${escapeHtml(pub.category || "Other")}</span>
        </div>
        <h4 class="lf-popup-title">${escapeHtml(pub.itemName)}</h4>
        <p class="lf-popup-desc">${escapeHtml(shortDesc)}</p>
        <div class="lf-popup-meta">
          <div><strong>${escapeHtml(translate("Location:"))}</strong> ${escapeHtml(locLabel)}</div>
          ${locDesc}
          <div><strong>${escapeHtml(translate("Reported:"))}</strong> ${escapeHtml(
      reportedDateText
    )}</div>
        </div>
        <button type="button" class="lf-popup-view-btn" data-report-id="${escapeHtml(pub.id)}">
          ${escapeHtml(translate("View Complete Report"))}
        </button>
      </div>
    `;

    const viewBtn = container.querySelector("[data-report-id]");
    if (viewBtn) {
      viewBtn.addEventListener("click", (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        latestCallbacksRef.current.setFullReportModalItem(report);
      });
    }

    return container;
  };

  // Sync Leaflet markers dynamically whenever filtered pinned reports or selection change
  useEffect(() => {
    const layer = markersLayerRef.current;
    const map = mapInstanceRef.current;
    if (!layer || !map) return;

    layer.clearLayers();
    markerInstancesRef.current.clear();

    for (const report of pinnedReports) {
      const isSelected = selectedMarkerReport?.id === report.id;
      const icon = createReportMarkerIcon(report.type, { selected: isSelected });

      const marker = L.marker([report.latitude, report.longitude], {
        icon,
        title: `${report.itemName} (${report.type.toUpperCase()})`,
        zIndexOffset: isSelected ? 400 : 100,
      });

      marker.bindPopup(() => buildPopupElement(report), {
        maxWidth: 290,
        minWidth: 240,
        className: "lf-custom-popup-wrapper",
      });

      marker.on("click", () => {
        latestCallbacksRef.current.setSelectedMarkerReport(report);
        setMapNotice("");
      });

      marker.addTo(layer);
      markerInstancesRef.current.set(report.id, marker);
    }

    // If the currently selected marker is still on the map, keep its popup synced if desired
    if (selectedMarkerReport && markerInstancesRef.current.has(selectedMarkerReport.id)) {
      const activeMarker = markerInstancesRef.current.get(selectedMarkerReport.id);
      if (activeMarker && !activeMarker.isPopupOpen()) {
        activeMarker.openPopup();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinnedReports, selectedMarkerReport]);

  const focusItemOnMap = (report) => {
    setSelectedMarkerReport(report);
    setIsSearchDropdownOpen(false);

    if (hasValidCoordinates(report)) {
      setMapNotice("");
      const map = mapInstanceRef.current;
      if (map) {
        map.flyTo(
          [report.latitude, report.longitude],
          CHITKARA_CAMPUS_CENTER.focusZoom,
          { duration: 0.65 }
        );
        const marker = markerInstancesRef.current.get(report.id);
        if (marker) {
          setTimeout(() => {
            marker.openPopup();
          }, 260);
        }
      }
    } else {
      setMapNotice(
        `"${report.itemName}" does not have map coordinates attached. Showing complete report details instead.`
      );
      setFullReportModalItem(report);
    }
  };

  const handleSelectLocationSearch = (locOption) => {
    setIsSearchDropdownOpen(false);
    if (
      Number.isFinite(locOption.latitude) &&
      Number.isFinite(locOption.longitude)
    ) {
      mapInstanceRef.current?.flyTo(
        [locOption.latitude, locOption.longitude],
        CHITKARA_CAMPUS_CENTER.focusZoom,
        { duration: 0.65 }
      );
      setMapNotice(`Centered map on ${locOption.name}.`);
    } else {
      setLocationFilter(locOption.name);
      setSearchQuery("");
      setMapNotice(`Filtered reports for location: ${locOption.name}.`);
    }
  };

  const handleResetMap = () => {
    setSelectedMarkerReport(null);
    setMapNotice("");
    mapInstanceRef.current?.closePopup();
    mapInstanceRef.current?.flyTo(
      [CHITKARA_CAMPUS_CENTER.latitude, CHITKARA_CAMPUS_CENTER.longitude],
      CHITKARA_CAMPUS_CENTER.defaultZoom,
      { duration: 0.55 }
    );
  };

  const handleClearAllFilters = () => {
    setMapFilter("all");
    setCategoryFilter("all");
    setDateFilter("all");
    setLocationFilter("all");
    setSearchQuery("");
    setMapNotice("");
  };

  const modalPublicReport = fullReportModalItem
    ? toPublicReportView(fullReportModalItem, currentUserId)
    : null;

  return (
    <section
      className="lostfound-section lostfound-map-section"
      aria-label={t("lostFound.campusMapTab", "Campus Map & Listings")}
    >
      {/* TOP LEGEND & TYPE FILTER CHIPS */}
      <div className="map-controls-header">
        <div className="map-legend">
          <div className="legend-item">
            <span className="marker-dot-legend red-dot" aria-hidden="true"></span>
            <span>{t("lostFound.legendLost", "Red (L): Lost Item")}</span>
          </div>

          <div className="legend-item">
            <span className="marker-dot-legend green-dot" aria-hidden="true"></span>
            <span>{t("lostFound.legendFound", "Green (F): Found Item")}</span>
          </div>

          <div className="legend-item expiry-note">
            <span>
              {t(
                "lostFound.campusAnchorNote",
                "Chitkara University, Rajpura • Active pins shown for 3 hours"
              )}
            </span>
          </div>
        </div>

        <div
          className="map-filter-group"
          role="group"
          aria-label={td("Filter map markers by report type")}
        >
          <button
            type="button"
            aria-pressed={mapFilter === "all"}
            className={`filter-chip ${mapFilter === "all" ? "active" : ""}`}
            onClick={() => setMapFilter("all")}
          >
            {t("lostFound.allActive", "All Active")} ({activeMapReports.length})
          </button>

          <button
            type="button"
            aria-pressed={mapFilter === "lost"}
            className={`filter-chip ${mapFilter === "lost" ? "active" : ""}`}
            onClick={() => setMapFilter("lost")}
          >
            {t("lostFound.lostOnly", "Lost Items")} (
            {activeMapReports.filter((r) => r.type === "lost").length})
          </button>

          <button
            type="button"
            aria-pressed={mapFilter === "found"}
            className={`filter-chip ${mapFilter === "found" ? "active" : ""}`}
            onClick={() => setMapFilter("found")}
          >
            {t("lostFound.foundOnly", "Found Items")} (
            {activeMapReports.filter((r) => r.type === "found").length})
          </button>
        </div>
      </div>

      {/* SEARCH & MULTI-FACET FILTER BAR */}
      <div className="map-toolbar-card">
        <div className="map-search-wrap">
          <Search size={16} className="map-search-icon" aria-hidden="true" />
          <input
            type="text"
            className="form-input map-search-input"
            aria-label={td("Search items or Chitkara campus locations")}
            placeholder={t(
              "lostFound.searchPlaceholder",
              "Search items by name, category, or Chitkara location..."
            )}
            value={searchQuery}
            onFocus={() => setIsSearchDropdownOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchDropdownOpen(true);
            }}
          />
          {searchQuery && (
            <button
              type="button"
              className="map-search-clear"
              aria-label={td("Clear search")}
              onClick={() => {
                setSearchQuery("");
                setIsSearchDropdownOpen(false);
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}

          {isSearchDropdownOpen && searchQuery.trim() !== "" && (
            <div
              className="map-search-results-dropdown"
              role="listbox"
              aria-label={td("Search results")}
            >
              {filteredReports.length > 0 && (
                <div className="search-dropdown-section">
                  <span className="search-dropdown-heading">
                    {td("Matching Reports")} ({filteredReports.length})
                  </span>
                  {filteredReports.slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="search-result-row"
                      onClick={() => focusItemOnMap(item)}
                    >
                      <div className="search-result-left">
                        <span className={`status-pill pill-${item.type}`}>
                          {item.type === "lost" ? td("LOST") : td("FOUND")}
                        </span>
                        <div className="search-result-text">
                          <span className="search-result-title">{item.itemName}</span>
                          <span className="search-result-sub">
                            {tl(item.locationName || item.location)}
                          </span>
                        </div>
                      </div>
                      <span className="search-result-pin-tag">
                        {hasValidCoordinates(item) ? td("Focus Pin") : td("View Details")}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {matchingCampusLocations.length > 0 && (
                <div className="search-dropdown-section">
                  <span className="search-dropdown-heading">
                    {td("Campus Locations")}
                  </span>
                  {matchingCampusLocations.map((loc) => (
                    <button
                      key={loc.id}
                      type="button"
                      className="search-result-row"
                      onClick={() => handleSelectLocationSearch(loc)}
                    >
                      <div className="search-result-left">
                        <MapPin size={14} aria-hidden="true" />
                        <div className="search-result-text">
                          <span className="search-result-title">{loc.name}</span>
                          <span className="search-result-sub">{loc.tag}</span>
                        </div>
                      </div>
                      <span className="search-result-pin-tag">
                        {loc.verified ? td("Center Map") : td("Filter Area")}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {filteredReports.length === 0 && matchingCampusLocations.length === 0 && (
                <div className="search-dropdown-empty">
                  {td("No matching reports or campus locations found.")}
                </div>
              )}

              <button
                type="button"
                className="location-dropdown-close"
                onClick={() => setIsSearchDropdownOpen(false)}
              >
                {td("Close search results")}
              </button>
            </div>
          )}
        </div>

        <div className="map-filters-row">
          {/* Category Filter */}
          <div className="map-filter-field">
            <label htmlFor="mapCategoryFilter" className="map-filter-label">
              <Tag size={13} aria-hidden="true" />
              <span>{td("Category")}</span>
            </label>
            <select
              id="mapCategoryFilter"
              className="form-select map-filter-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">{td("All Categories")}</option>
              {REPORT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {td(cat)}
                </option>
              ))}
            </select>
          </div>

          {/* Date Filter */}
          <div className="map-filter-field">
            <label htmlFor="mapDateFilter" className="map-filter-label">
              <Calendar size={13} aria-hidden="true" />
              <span>{td("Date")}</span>
            </label>
            <div className="date-filter-inputs">
              <select
                id="mapDateFilter"
                className="form-select map-filter-select"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              >
                <option value="all">{td("All Active Dates")}</option>
                <option value="1h">{td("Last 1 Hour")}</option>
                <option value="today">{td("Today")}</option>
                <option value="custom">{td("Specific Date")}</option>
              </select>
              {dateFilter === "custom" && (
                <input
                  type="date"
                  aria-label={td("Select specific report date")}
                  className="form-input map-date-input"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                />
              )}
            </div>
          </div>

          {/* Location Filter */}
          <div className="map-filter-field">
            <label htmlFor="mapLocationFilter" className="map-filter-label">
              <MapPin size={13} aria-hidden="true" />
              <span>{td("Location")}</span>
            </label>
            <select
              id="mapLocationFilter"
              className="form-select map-filter-select"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            >
              <option value="all">{td("All Locations")}</option>
              {locationFilterOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {tl(loc)}
                </option>
              ))}
            </select>
          </div>

          {/* Reset & Clear Controls */}
          <div className="map-toolbar-actions">
            {hasActiveAdvancedFilters && (
              <button
                type="button"
                className="unisphere-btn unisphere-btn-outline map-compact-btn"
                onClick={handleClearAllFilters}
              >
                <Filter size={13} aria-hidden="true" />
                <span>{td("Clear Filters")}</span>
              </button>
            )}
            <button
              type="button"
              className="unisphere-btn unisphere-btn-secondary map-compact-btn"
              onClick={handleResetMap}
              title={td("Reset map to Chitkara University, Rajpura")}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{td("Reset Map")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* LIVE LEAFLET INTERACTIVE MAP */}
      <div className="campus-map-wrapper">
        <div className="map-status-bar">
          <div className="map-status-left">
            <Compass size={14} aria-hidden="true" />
            <span>
              <strong>{td("Chitkara University, Rajpura")}</strong> —{" "}
              {pinnedReports.length}{" "}
              {pinnedReports.length === 1 ? td("marker on map") : td("markers on map")} (
              {filteredReports.length}{" "}
              {filteredReports.length === 1 ? td("matching report") : td("matching reports")})
            </span>
          </div>
          {mapNotice && (
            <span className="map-notice-pill" role="status">
              {mapNotice}
            </span>
          )}
        </div>

        <div
          ref={mapContainerRef}
          className="leaflet-campus-map-canvas"
          role="region"
          aria-label={td("Interactive Chitkara University Rajpura Lost and Found Map")}
        />
      </div>

      {/* ACTIVE REPORTS STRIP */}
      <div className="map-recent-strip">
        <div className="strip-title-row">
          <h2 className="strip-heading">
            {td("Active Campus Reports")} ({filteredReports.length})
          </h2>
          <span className="strip-sub">
            {td(
              "Click a marker on the map or select an item below to inspect or center on its location."
            )}
          </span>
        </div>

        <div className="map-cards-row">
          {filteredReports.length === 0 ? (
            <div className="empty-state-box">
              <p>{td("No active reports match your current filters.")}</p>
              {hasActiveAdvancedFilters ? (
                <button
                  type="button"
                  className="unisphere-btn unisphere-btn-outline"
                  onClick={handleClearAllFilters}
                >
                  {td("Clear Filters")}
                </button>
              ) : (
                <button
                  type="button"
                  className="unisphere-btn unisphere-btn-outline"
                  onClick={() => setActiveSection("report")}
                >
                  {td("Submit a New Report")}
                </button>
              )}
            </div>
          ) : (
            filteredReports.map((item) => {
              const isOwner = isReportOwnedByUser(item, currentUserId);
              const pinned = hasValidCoordinates(item);

              return (
                <article
                  key={item.id}
                  className={`map-mini-card ${
                    selectedMarkerReport?.id === item.id ? "mini-card-selected" : ""
                  }`}
                >
                  <div className="mini-card-top">
                    <span className={`status-pill pill-${item.type}`}>
                      <span aria-hidden="true">{item.type === "lost" ? "● " : "✓ "}</span>
                      {item.type === "lost" ? td("LOST") : td("FOUND")}
                    </span>
                    <span className="mini-card-time">
                      {formatTimeAgo(item.createdAt)}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="mini-card-select-btn"
                    onClick={() => focusItemOnMap(item)}
                    aria-label={`${td("Inspect")} ${item.itemName}`}
                  >
                    <h3 className="mini-card-title">{item.itemName}</h3>
                  </button>

                  <div className="mini-card-meta-row">
                    <span className="mini-card-loc">
                      <MapPin size={12} aria-hidden="true" />
                      <span>{tl(item.locationName || item.location)}</span>
                    </span>
                    <span className={`mini-pin-badge ${pinned ? "is-pinned" : "no-pin"}`}>
                      {pinned ? td("Pinned") : td("No pin")}
                    </span>
                  </div>

                  <div className="mini-card-action-row">
                    <button
                      type="button"
                      className="unisphere-btn unisphere-btn-outline mini-resolve-btn"
                      onClick={() => setFullReportModalItem(item)}
                    >
                      <Eye size={13} aria-hidden="true" />
                      <span>{td("View Report")}</span>
                    </button>
                    {isOwner && (
                      <button
                        type="button"
                        className="unisphere-btn unisphere-btn-success mini-resolve-btn"
                        aria-label={`${
                          item.type === "lost"
                            ? td("Mark Found (+100)")
                            : td("Mark Returned (+100)")
                        }: ${item.itemName}`}
                        onClick={() => handleMarkAsFound(item.id, item)}
                      >
                        {item.type === "lost"
                          ? td("Mark Found (+100)")
                          : td("Mark Returned (+100)")}
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>

      {/* COMPLETE REPORT DETAILS MODAL (Privacy-Safe) */}
      {fullReportModalItem && modalPublicReport && (
        <div
          className="unisphere-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="complete-report-modal-title"
          onClick={() => setFullReportModalItem(null)}
        >
          <div className="unisphere-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-top-bar">
              <div className="modal-type-wrap">
                <span className={`status-pill pill-${modalPublicReport.type}`}>
                  {modalPublicReport.type === "lost" ? td("LOST ITEM") : td("FOUND ITEM")}
                </span>
                <span className="modal-loc-tag">
                  {modalPublicReport.category || td("Other")}
                </span>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label={td("Close complete report details")}
                onClick={() => setFullReportModalItem(null)}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </div>

            <div className="modal-body-content">
              {modalPublicReport.photo ? (
                <div className="modal-image-wrap">
                  <img
                    src={modalPublicReport.photo}
                    alt={`${modalPublicReport.itemName}`}
                    className="modal-photo"
                  />
                </div>
              ) : (
                <div className="modal-no-photo-box">
                  <span>{td("No photo provided")}</span>
                </div>
              )}

              <h2 id="complete-report-modal-title" className="modal-item-name">
                {modalPublicReport.itemName}
              </h2>
              <p className="modal-item-desc">{modalPublicReport.description}</p>

              <div className="modal-info-table">
                <div className="modal-info-row">
                  <span className="info-key">{td("Status")}</span>
                  <span className="info-val font-semibold">
                    {modalPublicReport.status === "resolved"
                      ? td("Resolved & Returned")
                      : td("Active")}
                  </span>
                </div>
                <div className="modal-info-row">
                  <span className="info-key">{td("Date Reported")}</span>
                  <span className="info-val">
                    {formatDate
                      ? formatDate(modalPublicReport.createdAt)
                      : formatTimeAgo(modalPublicReport.createdAt)}
                  </span>
                </div>
                <div className="modal-info-row">
                  <span className="info-key">{td("Location")}</span>
                  <span className="info-val">{tl(modalPublicReport.locationName)}</span>
                </div>
                {modalPublicReport.locationDescription && (
                  <div className="modal-info-row">
                    <span className="info-key">{td("Location Details")}</span>
                    <span className="info-val">{modalPublicReport.locationDescription}</span>
                  </div>
                )}
                <div className="modal-info-row">
                  <span className="info-key">{td("Coordinates")}</span>
                  <span className="info-val">
                    {hasValidCoordinates(modalPublicReport)
                      ? `${modalPublicReport.latitude.toFixed(5)}, ${modalPublicReport.longitude.toFixed(5)}`
                      : td("No map pin attached")}
                  </span>
                </div>
                <div className="modal-info-row">
                  <span className="info-key">{td("Visibility")}</span>
                  <span className="info-val">{td(modalPublicReport.visibilityLabel)}</span>
                </div>
              </div>

              <div className="popup-actions-bar">
                {modalPublicReport.status !== "resolved" ? (
                  modalPublicReport.isOwner ? (
                    <button
                      type="button"
                      className="unisphere-btn unisphere-btn-success"
                      onClick={() => {
                        const target = fullReportModalItem;
                        setFullReportModalItem(null);
                        handleMarkAsFound(target.id, target);
                      }}
                    >
                      {modalPublicReport.type === "lost"
                        ? td("Confirm Found & Return (+100 Pts)")
                        : td("Confirm Handover to Owner (+100 Pts)")}
                    </button>
                  ) : (
                    <span className="popup-owner-notice">
                      {td("Only the original reporter can confirm handover for this item.")}
                    </span>
                  )
                ) : (
                  <span className="badge-resolved">
                    <span aria-hidden="true">✓ </span>
                    {td("Item Resolved • 100 Pts Awarded")}
                  </span>
                )}
                <button
                  type="button"
                  className="unisphere-btn unisphere-btn-outline"
                  onClick={() => setFullReportModalItem(null)}
                >
                  {t("common.close", "Close")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
