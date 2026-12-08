import { useLanguage } from "../../context/LanguageContext";
import { isReportOwnedByUser } from "../../utils/lostFoundService";

export default function CampusMap({
  activeMapReports,
  mapFilter,
  setMapFilter,
  selectedMarkerReport,
  setSelectedMarkerReport,
  handleMarkAsFound,
  campusBuildings,
  locationCoordinates,
  formatTimeAgo,
  setActiveSection,
  currentUserId,
}) {
  const { t, td, tl } = useLanguage();
  const canResolveSelected = selectedMarkerReport
    ? isReportOwnedByUser(selectedMarkerReport, currentUserId)
    : false;

  return (
    <section
      className="lostfound-section lostfound-map-section"
      aria-label={t("lostFound.campusMapTab", "Campus Map & Listings")}
    >
      <div className="map-controls-header">
        <div className="map-legend">
          <div className="legend-item">
            <span className="marker-dot-legend red-dot" aria-hidden="true"></span>
            <span>{t("lostFound.legendLost", "Red (L): Lost Item (Needs Recovery)")}</span>
          </div>

          <div className="legend-item">
            <span className="marker-dot-legend green-dot" aria-hidden="true"></span>
            <span>{t("lostFound.legendFound", "Green (F): Found Item (Awaiting Owner)")}</span>
          </div>

          <div className="legend-item expiry-note">
            <span>
              {t(
                "lostFound.expiryNote",
                "* Active reports expire from map after 3 hours (archived in My Reports)"
              )}
            </span>
          </div>
        </div>

        <div className="map-filter-group" role="group" aria-label={td("Filter map markers by report type")}>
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
            {t("lostFound.lostOnly", "Lost Only")} (
            {activeMapReports.filter((r) => r.type === "lost").length})
          </button>

          <button
            type="button"
            aria-pressed={mapFilter === "found"}
            className={`filter-chip ${mapFilter === "found" ? "active" : ""}`}
            onClick={() => setMapFilter("found")}
          >
            {t("lostFound.foundOnly", "Found Only")} (
            {activeMapReports.filter((r) => r.type === "found").length})
          </button>
        </div>
      </div>

      {/* CAMPUS MAP CANVAS */}
      <div className="campus-map-wrapper">
        <div
          className="campus-map-canvas"
          role="region"
          aria-label={td("Interactive Campus Lost and Found Map")}
        >
          <div className="map-pathway path-horizontal" aria-hidden="true"></div>
          <div className="map-pathway path-vertical" aria-hidden="true"></div>

          <div className="map-central-plaza">
            <span>{td("University Plaza")}</span>
          </div>

          {/* BUILDINGS */}
          {campusBuildings.map((building) => (
            <div
              key={building.id}
              className={`map-building building-${building.id}`}
              style={{
                left: `${building.x}%`,
                top: `${building.y}%`,
                width: `${building.width}%`,
                height: `${building.height}%`,
              }}
            >
              <div className="building-header">
                <span className="building-name">{td(building.name)}</span>
                <span className="building-tag">{td(building.tag)}</span>
              </div>
            </div>
          ))}

          {/* REPORT MARKERS (KEYBOARD-ACCESSIBLE BUTTONS) */}
          {activeMapReports.map((report, idx) => {
            const coords = locationCoordinates[report.location] || {
              x: 50,
              y: 50,
            };

            const offset = ((report.id.length + idx) % 5) * 2;
            const posX = Math.min(92, Math.max(8, coords.x + offset));
            const posY = Math.min(88, Math.max(12, coords.y + offset));

            const isSelected = selectedMarkerReport?.id === report.id;
            const typeText = report.type === "lost" ? "Lost" : "Found";

            return (
              <button
                key={report.id}
                type="button"
                className={`lostfound-map-marker marker-${report.type} ${
                  isSelected ? "marker-active-selected" : ""
                }`}
                style={{
                  left: `${posX}%`,
                  top: `${posY}%`,
                }}
                onClick={() => setSelectedMarkerReport(report)}
                aria-pressed={isSelected}
                aria-label={`${typeText} item pin: ${report.itemName} at ${report.location}`}
                title={`${report.itemName} (${typeText.toUpperCase()}) - ${report.location}`}
              >
                <span className="marker-pulse-ring" aria-hidden="true"></span>
                <span className="marker-core-circle" aria-hidden="true">
                  <span className="marker-type-glyph">
                    {report.type === "lost" ? "L" : "F"}
                  </span>
                </span>

                {/* User-entered report itemName is never passed to td() */}
                <span className="marker-tooltip" aria-hidden="true">
                  <span className="tooltip-title">{report.itemName}</span>
                  <span className="tooltip-loc">
                    {report.type === "lost" ? `${td("Lost at")} ` : `${td("Found at")} `}
                    {tl(report.location)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SELECTED MARKER POPUP / DETAILS */}
      {selectedMarkerReport && (
        <div
          className="map-selected-popup-card"
          role="region"
          aria-labelledby="selected-marker-title"
        >
          <div className="popup-card-header">
            <div className="popup-header-left">
              <span className={`status-pill pill-${selectedMarkerReport.type}`}>
                <span aria-hidden="true">
                  {selectedMarkerReport.type === "lost" ? "● " : "✓ "}
                </span>
                {selectedMarkerReport.type === "lost"
                  ? td("LOST ITEM")
                  : td("FOUND ITEM")}
              </span>
              <h3 id="selected-marker-title" className="popup-item-title">
                {selectedMarkerReport.itemName}
              </h3>
            </div>
            <button
              type="button"
              className="popup-close-btn"
              aria-label={td("Close selected item details")}
              onClick={() => setSelectedMarkerReport(null)}
            >
              <span aria-hidden="true">✕</span>
            </button>
          </div>

          <p className="popup-item-desc">{selectedMarkerReport.description}</p>

          <div className="popup-meta-grid">
            <div>
              <span className="meta-label">{td("Location:")} </span>
              <span className="meta-val">{tl(selectedMarkerReport.location)}</span>
            </div>
            <div>
              <span className="meta-label">{td("Reported:")} </span>
              <span className="meta-val">
                {formatTimeAgo(selectedMarkerReport.createdAt)}
              </span>
            </div>
            <div>
              <span className="meta-label">{td("Reporter:")} </span>
              <span className="meta-val">
                {selectedMarkerReport.reportedBy || td("Student")}
              </span>
            </div>
            {selectedMarkerReport.markerNote && (
              <div className="full-col">
                <span className="meta-label">{td("Note:")} </span>
                <span className="meta-val">{selectedMarkerReport.markerNote}</span>
              </div>
            )}
          </div>

          <div className="popup-actions-bar">
            {selectedMarkerReport.status !== "resolved" ? (
              canResolveSelected ? (
                <button
                  type="button"
                  className="unisphere-btn unisphere-btn-success"
                  onClick={() =>
                    handleMarkAsFound(selectedMarkerReport.id, selectedMarkerReport)
                  }
                >
                  {selectedMarkerReport.type === "lost"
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
              onClick={() => setSelectedMarkerReport(null)}
            >
              {t("common.close", "Close")}
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE REPORTS STRIP */}
      <div className="map-recent-strip">
        <div className="strip-title-row">
          <h2 className="strip-heading">
            {td("Live Active Campus Reports")} ({activeMapReports.length})
          </h2>
          <span className="strip-sub">
            {td(
              "Select any pin on the map or an item below to inspect details."
            )}
          </span>
        </div>

        <div className="map-cards-row">
          {activeMapReports.length === 0 ? (
            <div className="empty-state-box">
              <p>{td("No active reports currently on the campus map.")}</p>
              <button
                type="button"
                className="unisphere-btn unisphere-btn-outline"
                onClick={() => setActiveSection("report")}
              >
                {td("Submit a New Report")}
              </button>
            </div>
          ) : (
            activeMapReports.map((item) => {
              const isOwner = isReportOwnedByUser(item, currentUserId);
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
                    onClick={() => setSelectedMarkerReport(item)}
                    aria-label={`${td("Inspect")} ${item.itemName} ${td("on campus map")}`}
                  >
                    <h3 className="mini-card-title">{item.itemName}</h3>
                  </button>
                  <span className="mini-card-loc">
                    <span aria-hidden="true">📍 </span>
                    {tl(item.location)}
                  </span>

                  <div className="mini-card-action">
                    {isOwner ? (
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
                    ) : (
                      <button
                        type="button"
                        className="unisphere-btn unisphere-btn-outline mini-resolve-btn"
                        onClick={() => setSelectedMarkerReport(item)}
                      >
                        {td("Inspect Details")}
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
