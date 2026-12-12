import { BD_GEO, GEO_SCALE } from "../data/bdGeo.js";
import { DISTRICTS } from "../data/divisionMap.js";
import { distanceMeters } from "./duplicates.js";

export const BD_BOUNDS = { minLat: 20.5, maxLat: 26.8, minLng: 88.0, maxLng: 92.8 };
export const BORDER_TOLERANCE_KM = 5;
export const BD_CENTER = [23.685, 90.356];

const NAMES = Object.fromEntries(DISTRICTS.map((district) => [district.id, district]));

function decodeRing(flat) {
  const points = [];
  let lat = 0;
  let lng = 0;
  for (let i = 0; i < flat.length; i += 2) {
    lat += flat[i];
    lng += flat[i + 1];
    points.push([lat / GEO_SCALE, lng / GEO_SCALE]);
  }
  return points;
}

let decoded = null;
function data() {
  if (decoded) return decoded;
  decoded = {
    districts: BD_GEO.districts.map((district) => ({
      id: district.id,
      lat: district.lat,
      lng: district.lng,
      box: district.box.map((value) => value / GEO_SCALE),
      rings: district.rings.map(decodeRing),
    })),
    border: BD_GEO.border.map(decodeRing),
  };
  return decoded;
}

export function parseLatLng(latitude, longitude) {
  const text = (value) => (value === null || value === undefined ? "" : String(value).trim());
  if (text(latitude) === "" || text(longitude) === "") return null;
  const lat = Number(text(latitude));
  const lng = Number(text(longitude));
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
}

export function inBoundingBox(lat, lng) {
  return lat >= BD_BOUNDS.minLat && lat <= BD_BOUNDS.maxLat && lng >= BD_BOUNDS.minLng && lng <= BD_BOUNDS.maxLng;
}

export function insideRings(lat, lng, rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const [latI, lngI] = ring[i];
      const [latJ, lngJ] = ring[j];
      if (latI > lat !== latJ > lat && lng < ((lngJ - lngI) * (lat - latI)) / (latJ - latI) + lngI) inside = !inside;
    }
  }
  return inside;
}

function kmToSegment(lat, lng, a, b) {
  const kx = 111.32 * Math.cos((lat * Math.PI) / 180);
  const ky = 110.57;
  const px = lng * kx;
  const py = lat * ky;
  const ax = a[1] * kx;
  const ay = a[0] * ky;
  const bx = b[1] * kx;
  const by = b[0] * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function kmToRings(lat, lng, rings) {
  let best = Infinity;
  for (const ring of rings) {
    for (let i = 0; i < ring.length - 1; i += 1) {
      const distance = kmToSegment(lat, lng, ring[i], ring[i + 1]);
      if (distance < best) best = distance;
    }
  }
  return best;
}

function describe(id) {
  const district = NAMES[id];
  return district ? { id, name: district.name, division: district.division } : null;
}

export function divisionLabel(id) {
  return id ? id.charAt(0).toUpperCase() + id.slice(1) : "";
}

function nearestByEdge(lat, lng, list) {
  let best = null;
  list.forEach((district) => {
    const distance = kmToRings(lat, lng, district.rings);
    if (!best || distance < best.distance) best = { id: district.id, distance };
  });
  return best;
}

export function locate(latitude, longitude) {
  const point = parseLatLng(latitude, longitude);
  if (!point) return { status: "invalid", district: null, division: null, distanceKm: null };
  const { lat, lng } = point;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return { status: "invalid", district: null, division: null, distanceKm: null };
  if (!inBoundingBox(lat, lng)) return { status: "outside", reason: "bounds", district: null, division: null, distanceKm: null };

  const { districts, border } = data();
  const hit = districts.find(
    (district) =>
      lat >= district.box[0] && lat <= district.box[2] && lng >= district.box[1] && lng <= district.box[3] && insideRings(lat, lng, district.rings)
  );
  if (hit) {
    const district = describe(hit.id);
    return { status: "inside", district, division: district.division, distanceKm: 0 };
  }

  const insideCountry = insideRings(lat, lng, border);
  const distanceKm = insideCountry ? 0 : kmToRings(lat, lng, border);
  if (!insideCountry && distanceKm > BORDER_TOLERANCE_KM) {
    return { status: "outside", reason: "border", district: null, division: null, distanceKm };
  }
  const near = nearestByEdge(lat, lng, districts);
  const district = near ? describe(near.id) : null;
  return {
    status: insideCountry ? "inside" : "near_border",
    district,
    division: district?.division ?? null,
    distanceKm,
  };
}

export function warningFor(result) {
  if (!result) return "";
  if (result.status === "outside") {
    return result.reason === "bounds"
      ? "These coordinates are far outside Bangladesh. Check the numbers or choose the spot on the map."
      : `This point is about ${Math.round(result.distanceKm)} km outside Bangladesh. CivicBD only accepts reports inside Bangladesh.`;
  }
  if (result.status === "near_border") {
    return "This point is just outside the border, so it will be filed under the nearest district. Move the pin if that is not right.";
  }
  return "";
}

export function areaLabel(result) {
  if (!result?.district) return "";
  return `${result.district.name} district, ${divisionLabel(result.division)} division`;
}

export { distanceMeters };
