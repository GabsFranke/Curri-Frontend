/**
 * The dotted Earth's land, decoded from earthData.ts.
 *
 * The lattice is a Fibonacci sphere of EARTH_N points. Point i sits at
 *   y     = 1 - 2 * (i + 0.5) / EARTH_N,  r = sqrt(1 - y * y)
 *   theta = i * PI * (3 - sqrt(5))
 *   lat   = asin(y)                               in degrees
 *   lon   = atan2(sin(theta) * r, cos(theta) * r) in degrees, east positive, -180 to 180
 * (the same formula as the generator, so earthData.ts stores only the land bitset and
 * the country byte per land point).
 */
import { EARTH_ANCHORS, EARTH_CODES, EARTH_COUNTRY, EARTH_LAND_BITS, EARTH_N } from "./earthData";

type EarthLand = {
  lat: Float32Array;
  lon: Float32Array;
  country: Uint8Array;
  codes: string[];
};

let cached: EarthLand | null = null;
let cachedAnchors: Record<string, { lat: number; lon: number }> | null = null;

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The land points of the dotted Earth, decoded once and memoized. lat and lon in degrees (lon east positive, -180 to 180); country is an index into codes (255 = land with no ISO code). */
export function earthLand(): { lat: Float32Array; lon: Float32Array; country: Uint8Array; codes: string[] } {
  if (cached) return cached;

  const bits = decodeBase64(EARTH_LAND_BITS);
  const country = decodeBase64(EARTH_COUNTRY);
  const count = country.length;
  const lat = new Float32Array(count);
  const lon = new Float32Array(count);
  const toDeg = 180 / Math.PI;
  const golden = Math.PI * (3 - Math.sqrt(5));

  let k = 0;
  for (let i = 0; i < EARTH_N; i++) {
    if (((bits[i >> 3] >> (i & 7)) & 1) === 0) continue;
    const y = 1 - (2 * (i + 0.5)) / EARTH_N;
    const r = Math.sqrt(1 - y * y);
    const theta = i * golden;
    lat[k] = Math.asin(y) * toDeg;
    lon[k] = Math.atan2(Math.sin(theta) * r, Math.cos(theta) * r) * toDeg;
    k++;
  }

  cached = { lat, lon, country, codes: EARTH_CODES };
  return cached;
}

/** A representative point (degrees) for each alpha-2 code whose country is too small to hold a lattice point (e.g. SG, HK, LU), so its jobs still sit where they are. Memoized. */
export function earthAnchors(): Record<string, { lat: number; lon: number }> {
  if (cachedAnchors) return cachedAnchors;
  const out: Record<string, { lat: number; lon: number }> = {};
  for (const [code, lat, lon] of EARTH_ANCHORS) out[code] = { lat, lon };
  cachedAnchors = out;
  return out;
}
