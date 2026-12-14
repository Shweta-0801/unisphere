import L from "leaflet";

/**
 * Escapes HTML special characters for safe interpolation inside Leaflet popup markup.
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Creates a crisp, high-contrast color-coded Leaflet DivIcon pin.
 * - Red (`lost`): Lost items
 * - Green (`found`): Found items
 */
export function createReportMarkerIcon(type = "lost", { selected = false, draggable = false } = {}) {
  const isLost = type === "lost";
  const fill = isLost ? "#B91C1C" : "#15803D";
  const ring = isLost ? "rgba(185, 28, 28, 0.28)" : "rgba(21, 128, 61, 0.28)";
  const glyph = isLost ? "L" : "F";
  const size = selected ? 40 : 34;

  const html = `
    <div class="lf-leaflet-pin ${isLost ? "lf-pin-lost" : "lf-pin-found"} ${
      selected ? "lf-pin-selected" : ""
    } ${draggable ? "lf-pin-draggable" : ""}" style="--pin-ring: ${ring};">
      <svg viewBox="0 0 32 42" width="${size}" height="${Math.round(size * 1.3)}" aria-hidden="true">
        <path d="M16 1C7.716 1 1 7.716 1 16c0 10.5 15 24.5 15 24.5S31 26.5 31 16C31 7.716 24.284 1 16 1z"
              fill="${fill}" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="16" cy="15" r="8.2" fill="#FFFFFF" fill-opacity="0.18"/>
        <text x="16" y="19.5" text-anchor="middle" fill="#FFFFFF" font-family="system-ui, sans-serif" font-size="12" font-weight="800">${glyph}</text>
      </svg>
    </div>
  `;

  return L.divIcon({
    className: "lf-custom-div-icon",
    html,
    iconSize: [size, Math.round(size * 1.3)],
    iconAnchor: [size / 2, Math.round(size * 1.25)],
    popupAnchor: [0, -Math.round(size * 1.05)],
  });
}

/**
 * Creates a subtle reference marker for verified OpenStreetMap campus POIs inside the location picker.
 */
export function createCampusPoiIcon() {
  return L.divIcon({
    className: "lf-poi-div-icon",
    html: `<span class="lf-poi-dot" aria-hidden="true"></span>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
    popupAnchor: [0, -8],
  });
}
