/**
 * The field lab's tuner state: the scene shown, the production globe's
 * settings, and, per engine scene, its look, params and camera. The canvases
 * read it every frame; the panel writes it. Development only.
 */
import { create } from "zustand";
import { GLOBE_SETTINGS, type GlobeSettings } from "../globe/globeSettings";
import { GLOBE_CONTROLS, readNumber, writeNumber, type GlobePath } from "./globeControls";
import { FIELD_SCENES } from "./scenes";
import { LAB_LOOK, type FieldScene, type LabLook, type LabLookKey } from "./types";

export interface LabCamera {
  position: [number, number, number];
  target: [number, number, number];
}

/** The camera sliders' range, in world units. */
export const LAB_CAMERA_RANGE = { min: -40, max: 40, step: 0.1 } as const;

/** The scene id of the production globe, which is not an engine scene (see `FIELD_SCENES`). */
export const GLOBE_SCENE_ID = "globe";

/** What the picker lists: the production globe, then the engine's scenes. */
export const LAB_SCENES: { id: string; label: string; about: string }[] = [
  {
    id: GLOBE_SCENE_ID,
    label: "Globe (production)",
    about: "The landing page's globe: every job is a dot in its country, and jobs with no place orbit in a ring. Copy JSON pastes into GLOBE_SETTINGS.",
  },
  ...FIELD_SCENES.map(({ id, label, about }) => ({ id, label, about })),
];

/** The engine scene with `id`; the first one for any other id (including the globe's). */
export function labScene(id: string): FieldScene {
  return FIELD_SCENES.find((scene) => scene.id === id) ?? FIELD_SCENES[0];
}

function defaultLook(scene: FieldScene): LabLook {
  const look = {} as LabLook;
  for (const param of LAB_LOOK) look[param.key] = scene.look?.[param.key] ?? param.value;
  return look;
}

function defaultParams(scene: FieldScene): Record<string, number> {
  return Object.fromEntries(scene.params.map((param) => [param.key, param.value]));
}

function defaultCamera(scene: FieldScene): LabCamera {
  return { position: [...scene.camera.position], target: [...scene.camera.target] };
}

function byScene<T>(make: (scene: FieldScene) => T): Record<string, T> {
  return Object.fromEntries(FIELD_SCENES.map((scene) => [scene.id, make(scene)]));
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface FieldLabState {
  sceneId: string;
  /** The production globe's settings, as the globe canvas gets them. */
  globe: GlobeSettings;
  looks: Record<string, LabLook>;
  params: Record<string, Record<string, number>>;
  cameras: Record<string, LabCamera>;
  /** Counts up on each Restart; the engine canvas sets time back to 0 when it changes. */
  restarts: number;
  setScene: (id: string) => void;
  setGlobe: (path: GlobePath, value: number) => void;
  setLook: (key: LabLookKey, value: number) => void;
  setParam: (key: string, value: number) => void;
  setCamera: (which: "position" | "target", axis: 0 | 1 | 2, value: number) => void;
  resetScene: () => void;
  restart: () => void;
  exportJson: () => string;
  /** Applies pasted JSON to the store; returns an error message, or null on success. */
  applyJson: (text: string) => string | null;
}

export const useFieldLab = create<FieldLabState>()((set, get) => ({
  sceneId: GLOBE_SCENE_ID,
  globe: GLOBE_SETTINGS,
  looks: byScene(defaultLook),
  params: byScene(defaultParams),
  cameras: byScene(defaultCamera),
  restarts: 0,

  setScene: (id) => set({ sceneId: LAB_SCENES.find((scene) => scene.id === id)?.id ?? GLOBE_SCENE_ID }),

  setGlobe: (path, value) => set((state) => ({ globe: writeNumber(state.globe, path, value) })),

  setLook: (key, value) =>
    set((state) => ({ looks: { ...state.looks, [state.sceneId]: { ...state.looks[state.sceneId], [key]: value } } })),

  setParam: (key, value) =>
    set((state) => ({ params: { ...state.params, [state.sceneId]: { ...state.params[state.sceneId], [key]: value } } })),

  setCamera: (which, axis, value) =>
    set((state) => {
      const camera = state.cameras[state.sceneId];
      const next = [...camera[which]] as [number, number, number];
      next[axis] = value;
      return { cameras: { ...state.cameras, [state.sceneId]: { ...camera, [which]: next } } };
    }),

  resetScene: () =>
    set((state) => {
      if (state.sceneId === GLOBE_SCENE_ID) return { globe: GLOBE_SETTINGS };
      const scene = labScene(state.sceneId);
      return {
        looks: { ...state.looks, [scene.id]: defaultLook(scene) },
        params: { ...state.params, [scene.id]: defaultParams(scene) },
        cameras: { ...state.cameras, [scene.id]: defaultCamera(scene) },
      };
    }),

  restart: () => set((state) => ({ restarts: state.restarts + 1 })),

  exportJson: () => {
    const { sceneId, globe, looks, params, cameras } = get();
    if (sceneId === GLOBE_SCENE_ID) return JSON.stringify({ scene: GLOBE_SCENE_ID, settings: globe }, null, 2);
    return JSON.stringify({ scene: sceneId, look: looks[sceneId], params: params[sceneId], camera: cameras[sceneId] }, null, 2);
  },

  applyJson: (text) => {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return "That is not valid JSON.";
    }
    if (!isRecord(data)) return "Expected a JSON object.";
    const state = get();

    if (data.scene === GLOBE_SCENE_ID) {
      let globe = state.globe;
      for (const control of GLOBE_CONTROLS) {
        const value = readNumber(data.settings, control.path);
        if (value !== undefined) globe = writeNumber(globe, control.path, clamp(value, control.min, control.max));
      }
      set({ sceneId: GLOBE_SCENE_ID, globe });
      return null;
    }

    const scene = FIELD_SCENES.find((candidate) => candidate.id === data.scene);
    if (!scene) return `Unknown scene: ${String(data.scene)}.`;

    const look = { ...state.looks[scene.id] };
    if (isRecord(data.look)) {
      for (const param of LAB_LOOK) {
        const value = data.look[param.key];
        if (typeof value === "number" && Number.isFinite(value)) look[param.key] = clamp(value, param.min, param.max);
      }
    }
    const params = { ...state.params[scene.id] };
    if (isRecord(data.params)) {
      for (const param of scene.params) {
        const value = data.params[param.key];
        if (typeof value === "number" && Number.isFinite(value)) params[param.key] = clamp(value, param.min, param.max);
      }
    }
    const camera: LabCamera = { position: [...state.cameras[scene.id].position], target: [...state.cameras[scene.id].target] };
    if (isRecord(data.camera)) {
      for (const which of ["position", "target"] as const) {
        const axes = data.camera[which];
        if (!Array.isArray(axes)) continue;
        for (let axis = 0; axis < 3; axis += 1) {
          const value = axes[axis];
          if (typeof value === "number" && Number.isFinite(value)) camera[which][axis] = clamp(value, LAB_CAMERA_RANGE.min, LAB_CAMERA_RANGE.max);
        }
      }
    }
    set({
      sceneId: scene.id,
      looks: { ...state.looks, [scene.id]: look },
      params: { ...state.params, [scene.id]: params },
      cameras: { ...state.cameras, [scene.id]: camera },
    });
    return null;
  },
}));
