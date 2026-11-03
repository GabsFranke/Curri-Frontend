import { isGlobeDragStart, turnByDrag } from "../globeDrag";

type Turn = { x: number; y: number; z: number; w: number };

const identity = (): Turn => ({ x: 0, y: 0, z: 0, w: 1 });

/** Where the point on the globe facing the viewer, (0, 0, 1), ends up after the turn. */
function front(q: Turn): { x: number; y: number; z: number } {
  return { x: 2 * (q.x * q.z + q.w * q.y), y: 2 * (q.y * q.z - q.w * q.x), z: 1 - 2 * (q.x * q.x + q.y * q.y) };
}

/** The angle of the turn, in radians. */
const angleOf = (q: Turn) => 2 * Math.acos(q.w);

describe("turnByDrag", () => {
  it("turns the front of the globe to the right when the drag goes right", () => {
    const orient = identity();

    turnByDrag(orient, 50, 0, 100);

    const point = front(orient);
    expect(point.x).toBeGreaterThan(0);
    expect(point.y).toBeCloseTo(0, 10);
  });

  it("turns the front of the globe down when the drag goes down", () => {
    const orient = identity();

    turnByDrag(orient, 0, 50, 100);

    const point = front(orient);
    expect(point.y).toBeLessThan(0);
    expect(point.x).toBeCloseTo(0, 10);
  });

  it("turns by one radian for a drag of one radius, whichever way it goes", () => {
    const orient = identity();

    turnByDrag(orient, 60, 80, 100);

    expect(angleOf(orient)).toBeCloseTo(1, 10);
  });

  it("adds a drag to the turn the globe already has, and keeps the turn a unit", () => {
    const orient = identity();

    turnByDrag(orient, 100, 0, 100);
    turnByDrag(orient, 100, 0, 100);

    expect(angleOf(orient)).toBeCloseTo(2, 10);
    expect(Math.hypot(orient.x, orient.y, orient.z, orient.w)).toBeCloseTo(1, 10);
  });

  it("changes nothing for a zero drag or a zero radius", () => {
    const orient = identity();

    turnByDrag(orient, 0, 0, 100);
    turnByDrag(orient, 30, 30, 0);

    expect(orient).toEqual(identity());
  });
});

describe("isGlobeDragStart", () => {
  it("is false on a button or a link, and on what is inside them", () => {
    document.body.innerHTML = '<button id="b"><span id="in-b">Go</span></button><a id="a" href="/x"><b id="in-a">Link</b></a>';

    for (const id of ["b", "in-b", "a", "in-a"]) {
      expect(isGlobeDragStart(document.getElementById(id))).toBe(false);
    }
  });

  it("is true on a plain div or a heading", () => {
    document.body.innerHTML = '<div id="d"><h1 id="h">Title</h1></div>';

    expect(isGlobeDragStart(document.getElementById("d"))).toBe(true);
    expect(isGlobeDragStart(document.getElementById("h"))).toBe(true);
  });

  it("is false on the marked text block and what is inside it, so the text stays selectable", () => {
    document.body.innerHTML = '<div id="d"><div id="text" data-globe-nodrag=""><h1 id="h">Title</h1><p id="p"><b id="b">Lede</b></p></div></div>';

    for (const id of ["text", "h", "p", "b"]) {
      expect(isGlobeDragStart(document.getElementById(id))).toBe(false);
    }
    expect(isGlobeDragStart(document.getElementById("d"))).toBe(true);
  });

  it("is false without a target", () => {
    expect(isGlobeDragStart(null)).toBe(false);
  });
});
