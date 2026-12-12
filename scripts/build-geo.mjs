import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DISTRICTS } from "../src/data/divisionMap.js";
import { ALIASES, aliasTarget } from "../src/lib/places.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [adm2Path, adm0Path] = process.argv.slice(2);
if (!adm2Path || !adm0Path) {
  console.error("usage: node scripts/build-geo.mjs <adm2.geojson> <adm0.geojson>");
  process.exit(1);
}

const DISTRICT_TOLERANCE = 0.004;
const BORDER_TOLERANCE = 0.003;
const MIN_RING_AREA = 3e-5;
const SCALE = 1e4;

const squash = (text) => String(text).toLowerCase().replace(/[^a-z0-9]/g, "");
const byKey = new Map(DISTRICTS.map((district) => [squash(district.id), district]));
const SHAPE_ALIASES = { bogra: "bogra", brahamanbaria: "brahamanbaria", jhalokati: "jhalokati", maulvibazar: "maulvibazar", nawabganj: "nawabganj" };

function ringsOf(geometry) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return polygons.map((polygon) => polygon.map((ring) => ring.map(([lng, lat]) => [lat, lng])));
}

function perpendicular(point, a, b) {
  const [py, px] = point;
  const [ay, ax] = a;
  const [by, bx] = b;
  const dx = bx - ax;
  const dy = by - ay;
  if (dx === 0 && dy === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function douglasPeucker(points, tolerance) {
  if (points.length <= 2) return points;
  const keep = new Array(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [from, to] = stack.pop();
    let far = -1;
    let farDistance = tolerance;
    for (let i = from + 1; i < to; i += 1) {
      const distance = perpendicular(points[i], points[from], points[to]);
      if (distance > farDistance) {
        far = i;
        farDistance = distance;
      }
    }
    if (far !== -1) {
      keep[far] = true;
      stack.push([from, far], [far, to]);
    }
  }
  return points.filter((_, index) => keep[index]);
}

function simplifyRing(ring, tolerance) {
  const open = ring.slice(0, -1);
  if (open.length < 4) return null;
  let far = 0;
  let best = -1;
  open.forEach((point, index) => {
    const distance = Math.hypot(point[0] - open[0][0], point[1] - open[0][1]);
    if (distance > best) {
      best = distance;
      far = index;
    }
  });
  const first = douglasPeucker(open.slice(0, far + 1), tolerance);
  const second = douglasPeucker([...open.slice(far), open[0]], tolerance);
  const merged = [...first, ...second.slice(1, -1)];
  if (merged.length < 3) return null;
  return [...merged, merged[0]];
}

function ringArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i += 1) sum += ring[i][1] * ring[i + 1][0] - ring[i + 1][1] * ring[i][0];
  return Math.abs(sum / 2);
}

function quantize(ring) {
  const out = [];
  ring.forEach(([lat, lng]) => {
    const point = [Math.round(lat * SCALE), Math.round(lng * SCALE)];
    const last = out[out.length - 1];
    if (!last || last[0] !== point[0] || last[1] !== point[1]) out.push(point);
  });
  return out.length >= 4 ? out : null;
}

function prepare(geometry, tolerance) {
  const result = [];
  ringsOf(geometry).forEach((polygon) => {
    polygon.forEach((ring, ringIndex) => {
      if (ringArea(ring) < MIN_RING_AREA && ringIndex === 0) return;
      if (ringIndex > 0 && ringArea(ring) < MIN_RING_AREA) return;
      const simple = simplifyRing(ring, tolerance);
      const fixed = simple && quantize(simple);
      if (fixed) result.push(fixed);
    });
  });
  return result;
}

function deltaEncode(ring) {
  const flat = [];
  let prevLat = 0;
  let prevLng = 0;
  ring.forEach(([lat, lng]) => {
    flat.push(lat - prevLat, lng - prevLng);
    prevLat = lat;
    prevLng = lng;
  });
  return flat;
}

function centroidOfLargest(rings) {
  let best = null;
  rings.forEach((ring) => {
    const area = ringArea(ring);
    if (!best || area > best.area) best = { ring, area };
  });
  let cx = 0;
  let cy = 0;
  let a = 0;
  const ring = best.ring;
  for (let i = 0; i < ring.length - 1; i += 1) {
    const cross = ring[i][1] * ring[i + 1][0] - ring[i + 1][1] * ring[i][0];
    a += cross;
    cx += (ring[i][1] + ring[i + 1][1]) * cross;
    cy += (ring[i][0] + ring[i + 1][0]) * cross;
  }
  a /= 2;
  return { lat: cy / (6 * a) / SCALE, lng: cx / (6 * a) / SCALE };
}

const adm2 = JSON.parse(fs.readFileSync(adm2Path, "utf8"));
const adm0 = JSON.parse(fs.readFileSync(adm0Path, "utf8"));

const districts = [];
const seen = new Set();
adm2.features.forEach((feature) => {
  const key = squash(SHAPE_ALIASES[squash(feature.properties.shapeName)] ?? feature.properties.shapeName);
  const match = byKey.get(key);
  if (!match) throw new Error(`No project district for "${feature.properties.shapeName}"`);
  if (seen.has(match.id)) throw new Error(`Duplicate district ${match.id}`);
  seen.add(match.id);
  const rings = prepare(feature.geometry, DISTRICT_TOLERANCE);
  if (rings.length === 0) throw new Error(`No usable rings for ${match.id}`);
  const lats = rings.flatMap((ring) => ring.map((p) => p[0]));
  const lngs = rings.flatMap((ring) => ring.map((p) => p[1]));
  const centre = centroidOfLargest(rings);
  districts.push({
    id: match.id,
    name: match.name,
    division: match.division,
    lat: Number(centre.lat.toFixed(4)),
    lng: Number(centre.lng.toFixed(4)),
    box: [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)],
    rings,
  });
});
const missing = DISTRICTS.filter((district) => !seen.has(district.id));
if (missing.length) throw new Error(`Missing districts: ${missing.map((m) => m.id).join(", ")}`);
districts.sort((a, b) => a.id.localeCompare(b.id));

const border = prepare(adm0.features[0].geometry, BORDER_TOLERANCE);

const data = {
  districts: districts.map((district) => ({
    id: district.id,
    lat: district.lat,
    lng: district.lng,
    box: district.box,
    rings: district.rings.map(deltaEncode),
  })),
  border: border.map(deltaEncode),
};

const header = `// GENERATED by scripts/build-geo.mjs. Do not edit by hand.
// Boundaries © geoBoundaries (geoboundaries.org), CC BY 4.0. Underlying data: Bangladesh Bureau of Statistics (BBS) / OCHA ROAP.
// Coordinates are integers of 0.0001 degree. Each ring is a flat list of [dLat, dLng] steps from the previous point.
// "box" is [minLat, minLng, maxLat, maxLng] in the same units. Simplified to about 440 m, which is plenty for
// "which district is this pin in" but not for surveying.
`;
fs.writeFileSync(
  path.join(root, "src/data/bdGeo.js"),
  `${header}export const GEO_SCALE = ${SCALE};\nexport const BD_GEO = ${JSON.stringify(data)};\n`
);

const sqlRows = districts
  .map((d) => `  ('${d.id}', '${d.name.replace(/'/g, "''")}', '${d.division}', ${d.lat}, ${d.lng})`)
  .join(",\n");
const borderRows = [];
border.forEach((ring, ringIndex) => {
  ring.forEach(([lat, lng], seq) => borderRows.push(`  (${ringIndex}, ${seq}, ${(lat / SCALE).toFixed(4)}, ${(lng / SCALE).toFixed(4)})`));
});
const clean = (text) => String(text).toLowerCase().replace(/['\u2019`]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const aliasRows = [];
Object.entries(ALIASES).forEach(([alias, target]) => {
  const id = aliasTarget(target);
  if (id) aliasRows.push(`  ('${clean(alias)}', '${id}')`);
});
districts.forEach((d) => aliasRows.push(`  ('${clean(d.name)}', '${d.id}')`));

const seed = `insert into public.bd_districts (id, name, division, lat, lng) values
${sqlRows}
on conflict (id) do update set name = excluded.name, division = excluded.division, lat = excluded.lat, lng = excluded.lng;

delete from public.bd_district_aliases;
insert into public.bd_district_aliases (alias, district_id) values
${[...new Set(aliasRows)].join(",\n")}
on conflict (alias) do nothing;

delete from public.bd_border_points;
insert into public.bd_border_points (ring, seq, lat, lng) values
${borderRows.join(",\n")};
`;
const migrationPath = path.join(root, "supabase/migrations/20261208000000_phase7_verification_alerts_geo.sql");
const begin = "-- BEGIN GENERATED GEO SEED";
const endMark = "-- END GENERATED GEO SEED";
const current = fs.readFileSync(migrationPath, "utf8");
const from = current.indexOf(begin);
const to = current.indexOf(endMark);
if (from === -1 || to === -1) throw new Error("Seed markers not found in the migration");
fs.writeFileSync(migrationPath, `${current.slice(0, from + begin.length)}\n${seed}${current.slice(to)}`);

const vertices = districts.reduce((sum, d) => sum + d.rings.reduce((s, r) => s + r.length, 0), 0);
console.log(`districts: ${districts.length}, district vertices: ${vertices}, border rings: ${border.length}, border vertices: ${borderRows.length}`);
console.log(`bdGeo.js: ${(fs.statSync(path.join(root, "src/data/bdGeo.js")).size / 1024).toFixed(0)} KB`);
