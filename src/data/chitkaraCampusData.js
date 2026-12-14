/**
 * Verified geographic metadata & OpenStreetMap helpers for Chitkara University, Rajpura (Punjab).
 *
 * Data Accuracy Policy:
 * - Only verified coordinates (Chitkara University Rajpura main campus center and live OpenStreetMap
 *   Overpass / Nominatim records) are attached automatically.
 * - Unmapped internal building suggestions carry `latitude: null, longitude: null` so students
 *   place an exact pin manually on the map rather than relying on fabricated coordinates.
 */

export const CHITKARA_CAMPUS_CENTER = {
  name: "Chitkara University, Rajpura (Main Campus)",
  address: "Chandigarh-Patiala National Highway (NH-64), Village Jansla, Rajpura, Punjab 140401",
  latitude: 30.5157,
  longitude: 76.659,
  defaultZoom: 17,
  focusZoom: 18,
  source: "verified-campus-anchor",
};

// Bounding box covering Chitkara University, Punjab (Rajpura) campus & immediate perimeter
export const CHITKARA_CAMPUS_BOUNDS = {
  south: 30.5105,
  west: 76.652,
  north: 30.5225,
  east: 76.6665,
};

export const REPORT_CATEGORIES = [
  "Electronics",
  "Identity / Cards",
  "Books & Stationery",
  "Personal Items",
  "Bags & Accessories",
  "Keys & Wallets",
  "Other",
];

/**
 * Common Chitkara University campus location names to aid quick labeling.
 * Note: Only the main campus anchor carries static verified coordinates.
 * Specific buildings are matched against live OpenStreetMap data when available,
 * or pinned manually by the student on the Leaflet map.
 */
export const CAMPUS_LOCATION_SUGGESTIONS = [
  {
    id: "chitkara-main-campus",
    name: "Chitkara University, Rajpura (Main Campus)",
    tag: "Verified Campus Center",
    latitude: CHITKARA_CAMPUS_CENTER.latitude,
    longitude: CHITKARA_CAMPUS_CENTER.longitude,
    verified: true,
  },
  { id: "turing-block", name: "Turing Block", tag: "Academic / Computing", latitude: null, longitude: null, verified: false },
  { id: "babbage-block", name: "Babbage Block", tag: "Computing & Research", latitude: null, longitude: null, verified: false },
  { id: "newton-block", name: "Newton Block", tag: "Academic Block", latitude: null, longitude: null, verified: false },
  { id: "exploretorium", name: "Exploretorium", tag: "Student Hub & Auditorium", latitude: null, longitude: null, verified: false },
  { id: "library", name: "Library", tag: "Central Library", latitude: null, longitude: null, verified: false },
  { id: "academic-block", name: "Academic Block", tag: "Lectures & Labs", latitude: null, longitude: null, verified: false },
  { id: "cafeteria", name: "Cafeteria", tag: "Food Court & Dining", latitude: null, longitude: null, verified: false },
  { id: "hostel", name: "Hostel", tag: "Student Residence", latitude: null, longitude: null, verified: false },
  { id: "main-gate", name: "Main Gate", tag: "NH-64 Campus Entry", latitude: null, longitude: null, verified: false },
  { id: "sports-ground", name: "Sports Ground", tag: "Athletics & Courts", latitude: null, longitude: null, verified: false },
];

const OSM_CACHE_KEY = "unisphere_chitkara_osm_pois_v1";
let memoryPoiCache = null;

export function isWithinCampusBounds(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  // Slightly wider tolerance (~1.5km) around Chitkara University Rajpura
  return (
    latitude >= 30.505 &&
    latitude <= 30.528 &&
    longitude >= 76.645 &&
    longitude <= 76.675
  );
}

/**
 * Fetch real mapped OpenStreetMap POIs and buildings inside Chitkara University, Rajpura.
 * Returns [] cleanly if offline or if Overpass is unreachable (never fabricates coordinates).
 */
export async function fetchOsmCampusLocations(signal) {
  if (Array.isArray(memoryPoiCache)) {
    return memoryPoiCache;
  }

  try {
    const cachedRaw = sessionStorage.getItem(OSM_CACHE_KEY);
    if (cachedRaw) {
      const parsed = JSON.parse(cachedRaw);
      if (Array.isArray(parsed)) {
        memoryPoiCache = parsed;
        return parsed;
      }
    }
  } catch {
    // Ignore sessionStorage errors
  }

  const { south, west, north, east } = CHITKARA_CAMPUS_BOUNDS;
  const overpassQuery = `[out:json][timeout:10];(node["name"](${south},${west},${north},${east});way["name"](${south},${west},${north},${east}););out center 80;`;

  try {
    const response = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: `data=${encodeURIComponent(overpassQuery)}`,
      signal,
    });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    const elements = Array.isArray(data?.elements) ? data.elements : [];
    const seen = new Set();
    const locations = [];

    for (const el of elements) {
      const name = typeof el?.tags?.name === "string" ? el.tags.name.trim() : "";
      const lat = el.type === "node" ? el.lat : el.center?.lat;
      const lng = el.type === "node" ? el.lon : el.center?.lon;

      if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      const dedupeKey = `${name.toLowerCase()}::${lat.toFixed(4)}::${lng.toFixed(4)}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const tagType =
        el.tags.building ||
        el.tags.amenity ||
        el.tags.leisure ||
        el.tags.shop ||
        el.tags.tourism ||
        "Campus Landmark";

      locations.push({
        id: `osm-${el.type}-${el.id}`,
        name,
        tag: String(tagType).replace(/_/g, " "),
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lng.toFixed(6)),
        verified: true,
        source: "openstreetmap",
      });
    }

    memoryPoiCache = locations;
    try {
      sessionStorage.setItem(OSM_CACHE_KEY, JSON.stringify(locations));
    } catch {
      // Ignore storage quota errors
    }
    return locations;
  } catch {
    return [];
  }
}

/**
 * Query OpenStreetMap Nominatim bounded strictly to Chitkara University, Rajpura.
 * Falls back cleanly to [] on network error.
 */
export async function searchNominatimCampus(query, signal) {
  const trimmed = typeof query === "string" ? query.trim() : "";
  if (trimmed.length < 2) return [];

  const { south, west, north, east } = CHITKARA_CAMPUS_BOUNDS;
  const searchTerms = trimmed.toLowerCase().includes("chitkara")
    ? trimmed
    : `${trimmed} Chitkara University Rajpura`;

  const url =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&bounded=1` +
    `&viewbox=${west},${north},${east},${south}` +
    `&q=${encodeURIComponent(searchTerms)}`;

  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal,
    });
    if (!response.ok) return [];
    const results = await response.json();
    if (!Array.isArray(results)) return [];

    return results
      .map((item) => {
        const lat = Number.parseFloat(item.lat);
        const lng = Number.parseFloat(item.lon);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
        const primaryName =
          item.name?.trim() ||
          String(item.display_name || "")
            .split(",")[0]
            .trim();
        if (!primaryName) return null;

        return {
          id: `nom-${item.place_id}`,
          name: primaryName,
          tag: item.type ? String(item.type).replace(/_/g, " ") : "OpenStreetMap",
          displayName: item.display_name || primaryName,
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          verified: true,
          source: "openstreetmap",
        };
      })
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Merge live OSM POIs with campus suggestions without fabricating coordinates.
 * If an OSM record matches a suggestion name, enrich that suggestion with the real OSM coordinates.
 */
export function buildCampusLocationOptions(osmPois = []) {
  const byLowerName = new Map();

  for (const poi of osmPois) {
    if (poi?.name && Number.isFinite(poi.latitude) && Number.isFinite(poi.longitude)) {
      byLowerName.set(poi.name.toLowerCase(), poi);
    }
  }

  const combined = [];
  const addedKeys = new Set();

  for (const suggestion of CAMPUS_LOCATION_SUGGESTIONS) {
    const lower = suggestion.name.toLowerCase();
    const osmMatch =
      byLowerName.get(lower) ||
      osmPois.find(
        (p) =>
          p.name.toLowerCase().includes(lower) ||
          lower.includes(p.name.toLowerCase())
      );

    if (osmMatch) {
      combined.push({
        ...suggestion,
        latitude: osmMatch.latitude,
        longitude: osmMatch.longitude,
        verified: true,
        source: "openstreetmap",
      });
    } else {
      combined.push({ ...suggestion });
    }
    addedKeys.add(lower);
  }

  for (const poi of osmPois) {
    const lower = poi.name.toLowerCase();
    if (!addedKeys.has(lower)) {
      combined.push(poi);
      addedKeys.add(lower);
    }
  }

  return combined;
}
