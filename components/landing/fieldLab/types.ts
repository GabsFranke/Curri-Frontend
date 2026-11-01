/**
 * The hero field lab's engine: a development tool for trying scenes for the
 * landing hero's dot field. This file is the contract between the scene
 * files, the tuner panel and the lab's canvas. (The globe is not a scene: it
 * is the production component, see `globe/`.)
 *
 * Every scene keeps what the dots mean: one dot per open job, new jobs
 * arriving, and where a dot is tells its age.
 */

/** A scene's own tunable value: a float uniform named `u_<scene id>_<key>`. */
export interface SceneParam {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  /** The value the scene opens with. */
  value: number;
}

export interface FieldScene {
  /** Lowercase letters only; GLSL names are built from it. */
  id: string;
  label: string;
  /** One sentence: what the scene shows and how a job's age maps onto it. */
  about: string;
  params: SceneParam[];
  /** The camera the scene opens with, in world units. The tuner's camera sliders start here. */
  camera: { position: [number, number, number]; target: [number, number, number] };
  /** The shared look values the scene opens with, over `LAB_LOOK` defaults. */
  look?: Partial<Record<LabLookKey, number>>;
  /**
   * GLSL that defines `vec3 scene_<id>(SceneInput s, inout float shade)`,
   * returning the point's world position. `shade` starts at 1.0 and
   * multiplies the point's opacity (for example to fade the near end of a
   * river). It is compiled after `LAB_GLSL_HEADER` and after one
   * `uniform float u_<id>_<key>;` per param. Helper functions are prefixed
   * `<id>_`.
   */
  glsl: string;
  /**
   * A sphere drawn in the page's background color that hides the points
   * behind it (a black hole's shadow), placed and sized by the named params.
   */
  occluder?: { centerKeys: [string, string, string]; radiusKey: string };
}

export type LabLookKey =
  | "size"
  | "alpha"
  | "stack"
  | "speed"
  | "depthDays"
  | "tintDays"
  | "tintSize"
  | "tintAlpha"
  | "highlight"
  | "newStyle"
  | "newDays"
  | "lift"
  | "drop"
  | "dropDays"
  | "dropShare"
  | "focus"
  | "weekends";

export interface LabLookParam {
  key: LabLookKey;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
}

/**
 * The look every scene shares, with the river's values as defaults (the
 * same as `FIELD_LOOK` in `../fieldPoints.ts`).
 */
export const LAB_LOOK: LabLookParam[] = [
  { key: "size", label: "Dot size", min: 0.3, max: 3, step: 0.05, value: 1.05 },
  { key: "alpha", label: "Dot opacity", min: 0.05, max: 1, step: 0.01, value: 0.36 },
  { key: "stack", label: "Dot brightness (jobs stacked per dot)", min: 0.5, max: 4, step: 0.1, value: 2 },
  { key: "speed", label: "Time lapse (days per second)", min: 0, max: 1, step: 0.005, value: 0.125 },
  { key: "depthDays", label: "Age curve scale (days)", min: 3, max: 60, step: 1, value: 16 },
  { key: "tintDays", label: "Amber grading: new jobs fade over (days)", min: 0, max: 30, step: 0.5, value: 10 },
  { key: "tintSize", label: "Amber size boost", min: 0, max: 2, step: 0.05, value: 0.6 },
  { key: "tintAlpha", label: "Amber opacity", min: 0, max: 1, step: 0.05, value: 0.6 },
  { key: "highlight", label: "Share of new jobs that ping", min: 0, max: 0.3, step: 0.005, value: 0.035 },
  { key: "newStyle", label: "New job style (0 simple, 1 light up, 2 ping, 3 twinkle)", min: 0, max: 3, step: 1, value: 0 },
  { key: "newDays", label: "New job effect lasts (days)", min: 0.1, max: 3, step: 0.05, value: 0.5 },
  { key: "lift", label: "New job lift height", min: 0, max: 1.5, step: 0.05, value: 0.4 },
  { key: "drop", label: "Cascade height", min: 0, max: 4, step: 0.05, value: 1 },
  { key: "dropDays", label: "Cascade fall (days)", min: 0.1, max: 3, step: 0.05, value: 1.5 },
  { key: "dropShare", label: "Share of new jobs that fall", min: 0, max: 1, step: 0.05, value: 0.8 },
  { key: "focus", label: "Near focus blur", min: 0, max: 1, step: 0.05, value: 0.2 },
  { key: "weekends", label: "Weekend dimming", min: 0, max: 1, step: 0.05, value: 0 },
];

/** The shared look as values by key. */
export type LabLook = Record<LabLookKey, number>;
