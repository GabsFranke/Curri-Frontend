/**
 * How a visitor's drag turns the globe: which presses start a drag, and the
 * turn a drag makes. No three.js at run time, so Jest can test it.
 */
import type { Quaternion } from "three";

/**
 * What a press must not land on to start a drag: the hero's links, buttons and fields keep their clicks, and
 * anything marked `data-globe-nodrag` (the hero's text) keeps its text selectable.
 */
const INTERACTIVE = 'a, button, input, textarea, select, label, [role="button"], [data-globe-nodrag]';

/** True when a press on `target` may start a drag: it is not on, or inside, an interactive or marked element. */
export function isGlobeDragStart(target: EventTarget | null): boolean {
  return target instanceof Element && !target.closest(INTERACTIVE);
}

/**
 * Turns `orient` by a drag of (`dx`, `dy`) CSS px (screen y grows downward), as
 * a trackball: about the screen axis perpendicular to the drag, by the drag's
 * length over `radiusPx` radians, so the surface follows the pointer. The turn
 * is applied in world space, after whatever `orient` already holds. A zero drag
 * or radius changes nothing.
 */
export function turnByDrag(orient: Pick<Quaternion, "x" | "y" | "z" | "w">, dx: number, dy: number, radiusPx: number): void {
  const length = Math.hypot(dx, dy);
  if (length === 0 || radiusPx <= 0) return;
  // A drag to the right turns about +y, a drag down about +x, so the front of the globe follows the pointer.
  const half = length / radiusPx / 2;
  const scale = Math.sin(half) / length;
  const qx = dy * scale;
  const qy = dx * scale;
  const qw = Math.cos(half);
  const { x, y, z, w } = orient;
  // The turn (qx, qy, 0, qw) times the orientation.
  const nx = qw * x + qx * w + qy * z;
  const ny = qw * y - qx * z + qy * w;
  const nz = qw * z + qx * y - qy * x;
  const nw = qw * w - qx * x - qy * y;
  const norm = Math.hypot(nx, ny, nz, nw);
  orient.x = nx / norm;
  orient.y = ny / norm;
  orient.z = nz / norm;
  orient.w = nw / norm;
}
