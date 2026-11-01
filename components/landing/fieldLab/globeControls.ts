/**
 * The tuner's sliders over the production globe's settings (`GlobeSettings`):
 * what each one is called, its range, and which setting it sets. Development
 * only.
 */
import type { GlobeLayout, GlobeSettings } from "../globe/globeSettings";

/** Where a slider's value sits in `GlobeSettings`: a setting, or a setting of a layout. */
export type GlobePath = readonly [keyof GlobeSettings] | readonly ["desktop" | "phone", keyof GlobeLayout];

export interface GlobeControl {
  group: string;
  label: string;
  path: GlobePath;
  min: number;
  max: number;
  step: number;
}

/** The panel's groups of sliders, in order. */
export const GLOBE_GROUPS = ["Dots", "Amber and glow", "Desktop layout", "Phone layout", "Rotation", "Ring and Land"] as const;

export const GLOBE_CONTROLS: GlobeControl[] = [
  { group: "Dots", label: "Dot size (CSS px)", path: ["dotSize"], min: 0.3, max: 3, step: 0.05 },
  { group: "Dots", label: "Dot opacity", path: ["dotAlpha"], min: 0.05, max: 1, step: 0.01 },
  { group: "Dots", label: "Dot brightness (jobs stacked per dot)", path: ["stack"], min: 0.5, max: 4, step: 0.1 },
  { group: "Dots", label: "Time lapse (days per second)", path: ["speed"], min: 0, max: 1, step: 0.005 },
  { group: "Dots", label: "Shell scatter (share of the radius)", path: ["shell"], min: 0, max: 0.6, step: 0.01 },
  { group: "Amber and glow", label: "Amber grading: new jobs fade over (days)", path: ["tintDays"], min: 0, max: 30, step: 0.5 },
  { group: "Amber and glow", label: "Amber size boost", path: ["tintSize"], min: 0, max: 2, step: 0.05 },
  { group: "Amber and glow", label: "Amber opacity", path: ["tintAlpha"], min: 0, max: 1, step: 0.05 },
  { group: "Amber and glow", label: "Glow lasts (days)", path: ["glowDays"], min: 0.1, max: 3, step: 0.05 },
  { group: "Desktop layout", label: "Center x (0 left, 1 right)", path: ["desktop", "x"], min: 0, max: 1, step: 0.005 },
  { group: "Desktop layout", label: "Center y (0 top, 1 bottom)", path: ["desktop", "y"], min: 0, max: 1, step: 0.005 },
  { group: "Desktop layout", label: "Diameter (times the canvas's smaller side)", path: ["desktop", "size"], min: 0.1, max: 2, step: 0.005 },
  { group: "Phone layout", label: "Center x (0 left, 1 right)", path: ["phone", "x"], min: 0, max: 1, step: 0.005 },
  { group: "Phone layout", label: "Center y (0 top, 1 bottom)", path: ["phone", "y"], min: 0, max: 1, step: 0.005 },
  { group: "Phone layout", label: "Diameter (times the canvas's smaller side)", path: ["phone", "size"], min: 0.1, max: 2, step: 0.005 },
  { group: "Rotation", label: "Spin (rad/s)", path: ["spin"], min: -0.3, max: 0.3, step: 0.005 },
  { group: "Rotation", label: "Axis tilt (deg)", path: ["tilt"], min: -45, max: 45, step: 1 },
  { group: "Ring and Land", label: "Ring radius (times the globe's)", path: ["ringRadius"], min: 1.2, max: 2.5, step: 0.01 },
  { group: "Ring and Land", label: "Ring width (times the globe's radius)", path: ["ringWidth"], min: 0, max: 0.6, step: 0.01 },
  { group: "Ring and Land", label: "Ring tilt (deg)", path: ["ringTilt"], min: -60, max: 60, step: 1 },
  { group: "Ring and Land", label: "Ring spin (rad/s)", path: ["ringSpin"], min: -0.5, max: 0.5, step: 0.005 },
  { group: "Ring and Land", label: "Rise takes (days)", path: ["riseDays"], min: 0.2, max: 3, step: 0.05 },
  { group: "Ring and Land", label: "Land dot size (CSS px)", path: ["landSize"], min: 0.5, max: 3, step: 0.05 },
  { group: "Ring and Land", label: "Land dot opacity", path: ["landAlpha"], min: 0, max: 1, step: 0.01 },
];

/** The value at `path` in `source` (settings, or pasted JSON of any shape): a number, or undefined. */
export function readNumber(source: unknown, path: GlobePath): number | undefined {
  let value: unknown = source;
  for (const key of path) value = typeof value === "object" && value !== null ? (value as Record<string, unknown>)[key] : undefined;
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

/** `settings` with the value at `path` replaced. */
export function writeNumber(settings: GlobeSettings, path: GlobePath, value: number): GlobeSettings {
  if (path.length === 1) return { ...settings, [path[0]]: value };
  const [layout, key] = path;
  return { ...settings, [layout]: { ...settings[layout], [key]: value } };
}
