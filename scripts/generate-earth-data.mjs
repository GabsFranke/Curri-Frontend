// Generates components/landing/globe/earthData.ts (the land of a dotted globe).
// Plain Node, no packages. Inputs are parsed as JSON data only, never executed.
//   node scripts/generate-earth-data.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
// The two sources are downloaded once into the system temp folder, outside the repo.
const DL = join(tmpdir(), "curri-earth-data");
const OUT = join(HERE, "..", "components", "landing", "globe", "earthData.ts");

const ATLAS_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json";
const CODES_URL = "https://cdn.jsdelivr.net/npm/i18n-iso-countries@7.14.0/codes.json";
const N = 60000;
const NO_CODE = 255;

// Fetch the two sources once into DL (data only; parsed as JSON below).
async function fetchOnce(url, name) {
  mkdirSync(DL, { recursive: true });
  const path = join(DL, name);
  try {
    readFileSync(path);
  } catch {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`download failed ${res.status}: ${url}`);
    writeFileSync(path, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(readFileSync(path, "utf8"));
}

// Fibonacci lattice. Same formula as earth.ts:
//   y = 1 - 2 * (i + 0.5) / N, r = sqrt(1 - y*y), theta = i * PI * (3 - sqrt(5))
//   lat = asin(y), lon = atan2(sin(theta) * r, cos(theta) * r), both in degrees.
function latticePoint(i) {
  const y = 1 - (2 * (i + 0.5)) / N;
  const r = Math.sqrt(1 - y * y);
  const theta = i * Math.PI * (3 - Math.sqrt(5));
  const lat = (Math.asin(y) * 180) / Math.PI;
  const lon = (Math.atan2(Math.sin(theta) * r, Math.cos(theta) * r) * 180) / Math.PI;
  return [lat, lon];
}

// TopoJSON: decode arcs (delta encoded, quantized) into lon/lat point lists.
function decodeArcs(topo) {
  const [sx, sy] = topo.transform.scale;
  const [tx, ty] = topo.transform.translate;
  return topo.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [x * sx + tx, y * sy + ty];
    });
  });
}

// A ring is a list of arc indices; ~i means arc i reversed. Drop the first point of
// each arc after the first.
// world-atlas does not split polygons at the antimeridian: a ring that crosses it jumps
// between lon 180 and -180. So unwrap the longitudes (steps of at most 180 degrees). If the
// unwrapped ring ends 360 degrees from where it started it goes around a pole (Antarctica),
// so close it through that pole.
function buildRing(arcIdx, arcs) {
  const pts = [];
  arcIdx.forEach((a, k) => {
    const arcPts = a < 0 ? arcs[~a].slice().reverse() : arcs[a];
    for (let j = k === 0 ? 0 : 1; j < arcPts.length; j++) pts.push(arcPts[j]);
  });
  let shift = 0;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const d = pts[i][0] - pts[i - 1][0];
    if (d > 180) shift -= 360;
    else if (d < -180) shift += 360;
    out.push([pts[i][0] + shift, pts[i][1]]);
  }
  const first = out[0];
  const last = out[out.length - 1];
  if (Math.abs(last[0] - first[0]) > 180) {
    const pole = out.reduce((a, p) => a + p[1], 0) < 0 ? -90 : 90;
    out.push([last[0], pole], [first[0], pole]);
  }
  return out;
}

// polygon = { rings, bbox }, all rings of one polygon (outer, holes).
function buildPolygon(ringsArcs, arcs) {
  const rings = ringsArcs.map((r) => buildRing(r, arcs));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  // Union of all rings: world-atlas can give a polar polygon whose outer ring is a
  // degenerate sliver at the pole and whose coast is the second ring.
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { rings, minX, minY, maxX, maxY };
}

// Even-odd over all rings of the polygon, so holes are respected. The polygon may be
// unwrapped past +-180, so also try the point shifted by one turn of longitude.
function inPolygon(poly, x0, y) {
  if (y < poly.minY || y > poly.maxY) return false;
  for (const x of [x0, x0 - 360, x0 + 360]) {
    if (x < poly.minX || x > poly.maxX) continue;
    let inside = false;
    for (const ring of poly.rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
    }
    if (inside) return true;
  }
  return false;
}

const topo = await fetchOnce(ATLAS_URL, "countries-50m.json");
const codesRaw = await fetchOnce(CODES_URL, "codes.json");

// Format check: [alpha2, alpha3, numeric, ...].
for (const row of codesRaw) {
  if (!/^[A-Z]{2}$/.test(row[0]) || !/^[A-Z]{3}$/.test(row[1]) || !/^\d{3}$/.test(row[2])) {
    throw new Error("unexpected codes.json row: " + JSON.stringify(row));
  }
}
const numericToAlpha2 = new Map(codesRaw.map((r) => [r[2], r[0]]));

const arcs = decodeArcs(topo);
const features = topo.objects.countries.geometries.map((g) => {
  const polys =
    g.type === "Polygon"
      ? [buildPolygon(g.arcs, arcs)]
      : g.type === "MultiPolygon"
        ? g.arcs.map((p) => buildPolygon(p, arcs))
        : [];
  const id = g.id === undefined ? null : String(g.id);
  const alpha2 = id === null ? null : (numericToAlpha2.get(id.padStart(3, "0")) ?? null);
  return { name: g.properties?.name ?? "?", id, alpha2, polys };
});

const noAlpha2 = features.filter((f) => f.alpha2 === null);

// Classify every lattice point: feature index or -1.
const landFeature = new Int16Array(N).fill(-1);
for (let i = 0; i < N; i++) {
  const [lat, lon] = latticePoint(i);
  for (let f = 0; f < features.length && landFeature[i] < 0; f++) {
    for (const poly of features[f].polys) {
      if (inPolygon(poly, lon, lat)) {
        landFeature[i] = f;
        break;
      }
    }
  }
}

// Codes actually used, sorted; country bytes index into this list.
const usedCodes = [...new Set(features.filter((f) => f.alpha2).map((f) => f.alpha2))].sort();
const featuresWithPoints = new Set();
const codeCount = new Map();
let landCount = 0;
for (let i = 0; i < N; i++) {
  const f = landFeature[i];
  if (f < 0) continue;
  landCount++;
  featuresWithPoints.add(f);
  const c = features[f].alpha2;
  if (c) codeCount.set(c, (codeCount.get(c) ?? 0) + 1);
}
const codes = usedCodes.filter((c) => codeCount.has(c));
if (codes.length >= NO_CODE) throw new Error("too many codes for a byte");
const codeIndex = new Map(codes.map((c, k) => [c, k]));
const emptyCodes = usedCodes.filter((c) => !codeCount.has(c));

// Anchor point for each code with no lattice point: area-weighted centroid (shoelace, unwrapped
// lon) of the code's largest polygon. If that falls outside the polygon, the vertex mean; if that
// is outside too, the vertex nearest the centroid. Rounded to 0.01 degrees.
function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return a / 2;
}
const wrapLon = (x) => ((((x + 180) % 360) + 360) % 360) - 180;
const anchors = emptyCodes.map((code) => {
  let best = null;
  let bestArea = -1;
  for (const f of features) {
    if (f.alpha2 !== code) continue;
    for (const poly of f.polys) {
      const area = Math.abs(ringArea(poly.rings[0]));
      if (area > bestArea) {
        bestArea = area;
        best = poly;
      }
    }
  }
  const ring = best.rings[0];
  let a2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    a2 += cross;
    cx += (ring[j][0] + ring[i][0]) * cross;
    cy += (ring[j][1] + ring[i][1]) * cross;
  }
  let pt = a2 === 0 ? [NaN, NaN] : [cx / (3 * a2), cy / (3 * a2)];
  if (!(inPolygon(best, wrapLon(pt[0]), pt[1]))) {
    const mean = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length];
    if (inPolygon(best, wrapLon(mean[0]), mean[1])) {
      pt = mean;
    } else {
      const ref = Number.isNaN(pt[0]) ? mean : pt;
      pt = ring.reduce((b, p) => (Math.hypot(p[0] - ref[0], p[1] - ref[1]) < Math.hypot(b[0] - ref[0], b[1] - ref[1]) ? p : b));
    }
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  return [code, r2(pt[1]), r2(wrapLon(pt[0]))];
});

// Bitset (LSB first within each byte) and country byte per land point, in lattice order.
const bits = new Uint8Array(Math.ceil(N / 8));
const country = new Uint8Array(landCount);
{
  let k = 0;
  for (let i = 0; i < N; i++) {
    const f = landFeature[i];
    if (f < 0) continue;
    bits[i >> 3] |= 1 << (i & 7);
    const c = features[f].alpha2;
    country[k++] = c ? codeIndex.get(c) : NO_CODE;
  }
}

const b64 = (u8) => Buffer.from(u8).toString("base64");
const chunk = (s, n = 100) => {
  const out = [];
  for (let i = 0; i < s.length; i += n) out.push(`  "${s.slice(i, i + n)}",`);
  return out.join("\n");
};

const ts = `/**
 * GENERATED FILE, do not edit by hand.
 * Generator: scripts/generate-earth-data.mjs (plain Node, no packages). Run it from the
 * frontend folder with: node scripts/generate-earth-data.mjs
 *
 * What it is: the land of a dotted globe. A fixed Fibonacci lattice of EARTH_N points
 * over the sphere, keeping the ones that fall on land, each tagged with its country.
 *
 * Lattice (the same formula earth.ts uses to recompute every point's position):
 *   y     = 1 - 2 * (i + 0.5) / EARTH_N,  r = sqrt(1 - y * y)
 *   theta = i * PI * (3 - sqrt(5))
 *   lat   = asin(y)                               in degrees
 *   lon   = atan2(sin(theta) * r, cos(theta) * r) in degrees, east positive, -180 to 180
 *
 * Sources (data only, parsed as JSON):
 *   Country shapes: ${ATLAS_URL}
 *     Natural Earth 1:50m admin 0 countries via world-atlas 2.0.2 (TopoJSON). Public domain.
 *   ISO 3166-1 numeric to alpha-2: ${CODES_URL}
 *     codes.json of i18n-iso-countries 7.14.0.
 * Land test: even-odd point in polygon in lon/lat, holes respected. Features without an
 * ISO numeric id, or without an alpha-2 for it, get country 255.
 *
 * Counts: ${landCount} land points of ${N}, ${codes.length} country codes.
 *
 * EARTH_ANCHORS: [code, lat, lon] for each code whose country is too small to hold a lattice
 *   point, sorted by code. Area-weighted centroid of the code's largest polygon (or, when that
 *   falls outside the polygon, the vertex mean or the vertex nearest the centroid), rounded to
 *   0.01 degrees.
 *
 * EARTH_LAND_BITS: base64 of ceil(EARTH_N / 8) bytes, bit (i & 7) of byte (i >> 3) set when
 *   lattice point i is land (least significant bit first).
 * EARTH_COUNTRY: base64 of one byte per land point, in lattice order: an index into
 *   EARTH_CODES, or 255 for land with no ISO code.
 */
export const EARTH_N = ${N};

export const EARTH_CODES: string[] = ${JSON.stringify(codes)};

export const EARTH_ANCHORS: [string, number, number][] = ${JSON.stringify(anchors)};

export const EARTH_LAND_BITS = [
${chunk(b64(bits))}
].join("");

export const EARTH_COUNTRY = [
${chunk(b64(country))}
].join("");
`;
writeFileSync(OUT, ts);

console.log("sources:", ATLAS_URL, CODES_URL);
console.log("features:", features.length, "polygons:", features.reduce((a, f) => a + f.polys.length, 0));
console.log("land points:", landCount, "of", N, `(${((100 * landCount) / N).toFixed(1)}%)`);
console.log("features with at least one point:", featuresWithPoints.size);
console.log("alpha-2 codes with at least one point:", codes.length, "of", usedCodes.length);
console.log("alpha-2 codes with no point (" + emptyCodes.length + "):", emptyCodes.join(" "));
console.log(
  "features with no alpha-2 (" + noAlpha2.length + "):",
  noAlpha2
    .map((f) => `${f.name}[id=${f.id}]${featuresWithPoints.has(features.indexOf(f)) ? "*" : ""}`)
    .join(", "),
);
console.log("anchors:", anchors.length, anchors.map((a) => a.join(":")).join(" "));
console.log("(* = got land points, tagged 255)");
console.log("points tagged 255:", [...country].filter((c) => c === NO_CODE).length);

// Self check: decode the strings back and compare with the in-memory result.
{
  const bits2 = Uint8Array.from(Buffer.from(b64(bits), "base64"));
  const country2 = Uint8Array.from(Buffer.from(b64(country), "base64"));
  let k = 0;
  for (let i = 0; i < N; i++) {
    const isLand = (bits2[i >> 3] >> (i & 7)) & 1;
    if (isLand !== (landFeature[i] >= 0 ? 1 : 0)) throw new Error("bitset mismatch at " + i);
    if (isLand) {
      const c = features[landFeature[i]].alpha2;
      const want = c ? codeIndex.get(c) : NO_CODE;
      if (country2[k++] !== want) throw new Error("country mismatch at " + i);
    }
  }
  if (k !== country2.length) throw new Error("country length mismatch");
  console.log("self check ok");
}
