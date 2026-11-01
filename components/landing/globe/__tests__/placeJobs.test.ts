import { earthAnchors, earthLand } from "../earth";
import { placeJobs } from "../placeJobs";

const SEED = 20261031;

/** The unit direction of a lat/lon in degrees, in `placeJobs`'s convention. */
function direction(lat: number, lon: number): [number, number, number] {
  const la = (lat * Math.PI) / 180;
  const lo = (lon * Math.PI) / 180;
  return [Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)];
}

/** The unit directions of every land point, and the country code of each. */
function landDirections() {
  const land = earthLand();
  const dirs = new Float32Array(land.lat.length * 3);
  const codes: (string | undefined)[] = [];
  for (let i = 0; i < land.lat.length; i += 1) {
    dirs.set(direction(land.lat[i], land.lon[i]), i * 3);
    codes.push(land.codes[land.country[i]]);
  }
  return { dirs, codes };
}

/** The country code of the land point nearest to job `job` of `placement`. */
function nearestCountry(dir: Float32Array, job: number, land: ReturnType<typeof landDirections>): string | undefined {
  let best = -2;
  let nearest = 0;
  for (let i = 0; i < land.codes.length; i += 1) {
    const dot = dir[job * 3] * land.dirs[i * 3] + dir[job * 3 + 1] * land.dirs[i * 3 + 1] + dir[job * 3 + 2] * land.dirs[i * 3 + 2];
    if (dot > best) {
      best = dot;
      nearest = i;
    }
  }
  return land.codes[nearest];
}

describe("placeJobs", () => {
  it("places the same jobs the same way for a seed, and differently for another", () => {
    const counts = { countries: { US: 5, DE: 3 }, placeless: 2 };

    const first = placeJobs(500, SEED, counts);
    const again = placeJobs(500, SEED, counts);
    const other = placeJobs(500, SEED + 1, counts);

    expect(Array.from(again.dir)).toEqual(Array.from(first.dir));
    expect(Array.from(again.ring)).toEqual(Array.from(first.ring));
    expect(Array.from(other.dir)).not.toEqual(Array.from(first.dir));
  });

  it("gives every job a unit direction, on the ring or not", () => {
    const { dir, ring } = placeJobs(2000, SEED, { countries: { US: 5, SG: 1, ZZ: 1 }, placeless: 2 });

    expect(dir).toHaveLength(2000 * 3);
    expect(ring).toHaveLength(2000);
    for (let job = 0; job < 2000; job += 1) {
      expect(Math.hypot(dir[job * 3], dir[job * 3 + 1], dir[job * 3 + 2])).toBeCloseTo(1, 5);
    }
  });

  it("puts about the placeless share of the jobs on the ring", () => {
    const { ring } = placeJobs(20000, SEED, { countries: { US: 600, DE: 200 }, placeless: 200 });

    const onRing = ring.reduce((sum, value) => sum + value, 0);
    expect(onRing / 20000).toBeCloseTo(0.2, 1);
  });

  it("puts a country's jobs on that country's land", () => {
    const land = landDirections();
    for (const code of ["BR", "DE", "AU"]) {
      const { dir, ring } = placeJobs(150, SEED, { countries: { [code]: 10 }, placeless: 0 });

      let inside = 0;
      for (let job = 0; job < 150; job += 1) if (nearestCountry(dir, job, land) === code) inside += 1;
      expect(ring.every((value) => value === 0)).toBe(true);
      // The jitter is under half the lattice spacing: only a point at a border can be nearest to a neighbour.
      expect(inside / 150).toBeGreaterThan(0.95);
    }
  });

  it("puts a country with no land point near its anchor", () => {
    const anchor = earthAnchors().SG;
    const [ax, ay, az] = direction(anchor.lat, anchor.lon);

    const { dir, ring } = placeJobs(100, SEED, { countries: { SG: 4 }, placeless: 0 });

    expect(ring.every((value) => value === 0)).toBe(true);
    for (let job = 0; job < 100; job += 1) {
      const dot = dir[job * 3] * ax + dir[job * 3 + 1] * ay + dir[job * 3 + 2] * az;
      // The anchor jitter is 0.3 of the lattice spacing (0.0145 rad), 0.0043 rad, plus float32 rounding.
      expect(Math.acos(Math.min(1, dot))).toBeLessThan(0.006);
    }
  });

  it("puts a code with no place on the map on the ring", () => {
    const { ring } = placeJobs(100, SEED, { countries: { ZZ: 7 }, placeless: 0 });

    expect(ring.every((value) => value === 1)).toBe(true);
  });

  it("puts every job on the ring when the board has no jobs", () => {
    const { ring } = placeJobs(50, SEED, { countries: {}, placeless: 0 });

    expect(ring.every((value) => value === 1)).toBe(true);
  });
});
