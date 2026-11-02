/**
 * The landing globe's tuned settings and where it sits on the canvas. No
 * three.js, so Jest can test it.
 */
import { FIELD_NARROW_WIDTH, fieldFov } from "../fieldPoints";

/** Where the globe sits on the canvas, as shares of its width and height, and how large it is. */
export interface GlobeLayout {
  /** Center x: 0 at the left edge, 1 at the right. */
  x: number;
  /** Center y: 0 at the top edge, 1 at the bottom. */
  y: number;
  /** Diameter, as a share of the canvas's smaller side. */
  size: number;
}

export interface GlobeSettings {
  /** A job's dot diameter, in CSS px at 9 world units from the camera (older and farther dots are smaller). */
  dotSize: number;
  /** The opacity of one job's dot, 0 to 1. */
  dotAlpha: number;
  /** Multiplies the jobs each dot stands for in its brightness, as if it stood for that many times as many. */
  stack: number;
  /** How fast time runs: days of job age per second. */
  speed: number;
  /** Days a new job's amber tint takes to fade out. */
  tintDays: number;
  /** The extra size a new job has at full tint, as a share of its size. */
  tintSize: number;
  /** The opacity a new job reaches at full tint, as a share of full opacity, 0 to 1. */
  tintAlpha: number;
  /** Days a new job's glow takes to ease out. */
  glowDays: number;
  /** The globe's place on a window at least `FIELD_NARROW_WIDTH` px wide. */
  desktop: GlobeLayout;
  /** The globe's place on a narrower window. */
  phone: GlobeLayout;
  /** The globe's turn about its own axis, in radians per second (positive turns eastward). */
  spin: number;
  /** The axis' lean from vertical, in degrees. */
  tilt: number;
  /** How far jobs scatter off the sphere's surface, as a share of its radius. */
  shell: number;
  /** The ring's radius, as a multiple of the globe's. */
  ringRadius: number;
  /** The ring's width, as a multiple of the globe's radius. */
  ringWidth: number;
  /** The ring's plane tilt, in degrees. */
  ringTilt: number;
  /** The ring's turn, in radians per second. */
  ringSpin: number;
  /** Days a new job with no place takes to rise from the surface to the ring. */
  riseDays: number;
  /** The fixed land dots' diameter, in CSS px (under 1 they fade instead). */
  landSize: number;
  /** The fixed land dots' opacity, 0 to 1. */
  landAlpha: number;
}

/** The settings the landing page ships. */
export const GLOBE_SETTINGS: GlobeSettings = {
  dotSize: 1,
  dotAlpha: 0.2,
  stack: 2,
  speed: 0.02,
  tintDays: 4,
  tintSize: 0.5,
  tintAlpha: 1,
  glowDays: 1,
  desktop: { x: 0.4, y: 0.5, size: 0.75 },
  phone: { x: 0.5, y: 0.4, size: 0.9 },
  spin: 0.1,
  tilt: 5,
  shell: 0.02,
  ringRadius: 1.5,
  ringWidth: 0.1,
  ringTilt: -25,
  ringSpin: -0.1,
  riseDays: 0.25,
  landSize: 1,
  landAlpha: 0.5,
};

/** The camera's distance from the origin, where the canvas looks (on the globe's plane, z = 0). */
export const GLOBE_CAMERA_DISTANCE = 11;

/** The globe's disc on a canvas, in CSS px from the canvas's top left corner. */
export interface GlobeDisc {
  x: number;
  y: number;
  radius: number;
}

/**
 * Where the globe's disc is on a canvas `widthPx` by `heightPx` CSS px, with
 * the same layout choice as `globeFrame`: the phone's under `FIELD_NARROW_WIDTH`,
 * else the desktop's. Used to tell if a pointer is over the globe.
 */
export function globeDisc(widthPx: number, heightPx: number, settings: GlobeSettings): GlobeDisc {
  const layout = widthPx < FIELD_NARROW_WIDTH ? settings.phone : settings.desktop;
  return { x: layout.x * widthPx, y: layout.y * heightPx, radius: (layout.size * Math.min(widthPx, heightPx)) / 2 };
}

export interface GlobeFrame {
  /** The globe's center in world units, on the plane z = 0. */
  center: [number, number, number];
  /** The globe's radius in world units. */
  radius: number;
}

/**
 * The globe's center and radius in world units for a canvas `widthPx` by
 * `heightPx` CSS px, seen from `cameraDistance` away with the field's fov
 * (`fieldFov`), which keeps world units the same size in px at every height.
 * The layout is the phone's under `FIELD_NARROW_WIDTH`, else the desktop's.
 */
export function globeFrame(widthPx: number, heightPx: number, settings: GlobeSettings, cameraDistance: number): GlobeFrame {
  // Half the view's height and width at the globe's plane.
  const h = cameraDistance * Math.tan((fieldFov(heightPx) * Math.PI) / 360);
  const w = (h * widthPx) / Math.max(heightPx, 1);
  const layout = widthPx < FIELD_NARROW_WIDTH ? settings.phone : settings.desktop;
  return {
    center: [(2 * layout.x - 1) * w, (1 - 2 * layout.y) * h, 0],
    radius: (layout.size * Math.min(widthPx, heightPx) * h) / Math.max(heightPx, 1),
  };
}
