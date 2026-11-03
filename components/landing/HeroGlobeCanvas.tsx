"use client";

/**
 * The hero's WebGL canvas (React Three Fiber): a dotted Earth. Every open job
 * is a dot in its country (or in a ring around the globe, for a job with no
 * place), over faint fixed dots that mark all the land. Loaded by `HeroField`
 * only after a WebGL check passes, so three.js never loads without WebGL.
 */

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix3,
  Matrix4,
  type PerspectiveCamera,
  Quaternion,
  ShaderMaterial,
  Sphere,
  Vector3,
} from "three";
import { decomposeColor, recomposeColor, useTheme } from "@mui/material/styles";
import { FIELD_VIEW, FIELD_WIDTH, fieldFov, type FieldPoints as FieldPointsData } from "./fieldPoints";
import { earthLand } from "./globe/earth";
import { isGlobeDragStart, turnByDrag } from "./globe/globeDrag";
import { GLOBE_CAMERA_DISTANCE, GLOBE_SETTINGS, globeDisc, globeFrame, type GlobeSettings } from "./globe/globeSettings";
import { JOB_FRAGMENT_SHADER, JOB_VERTEX_SHADER, LAND_FRAGMENT_SHADER, LAND_VERTEX_SHADER } from "./globe/globeShaders";
import { placeJobs, type GlobeCounts } from "./globe/placeJobs";

/** The field renders about 30 frames a second: its motion is slow, and the hero should not spend a 60 or 120Hz budget. */
const FRAME_MS = 1000 / 30;
/** The seed for where each job sits within its country, so the globe looks the same on every visit. */
const PLACEMENT_SEED = 20261031;

// Scratch objects for composing the globe's orientation each frame, so the frame allocates nothing.
const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);
const spinTurn = new Quaternion();
const leanTurn = new Quaternion();
const orientTurn = new Quaternion();
const orientMatrix = new Matrix4();

/** `from` moved `amount` of the way to `to`, in sRGB (as CSS mixes). */
function mix(from: string, to: string, amount: number): string {
  const a = decomposeColor(from).values;
  const b = decomposeColor(to).values;
  const values = [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * amount)) as [number, number, number];
  return recomposeColor({ type: "rgb", values });
}

export interface FieldColors {
  background: string;
  dot: string;
  job: string;
  accent: string;
}

/** The field's colors from the theme. Also used by the field lab's canvas. */
export function useFieldColors(): FieldColors {
  const theme = useTheme();
  return useMemo(() => {
    const { background, text, primary } = theme.palette;
    return {
      background: background.default,
      dot: mix(background.alternate, text.secondary, 0.13),
      job: mix(background.alternate, text.secondary, 0.55),
      accent: primary.main,
    };
  }, [theme]);
}

/** True while the element is on screen and the tab is shown: the canvas only renders then. Also used by the field lab's canvas. */
export function useFieldRunning(hostRef: RefObject<HTMLElement | null>): boolean {
  const [onScreen, setOnScreen] = useState(true);
  const [tabShown, setTabShown] = useState(true);
  useEffect(() => {
    const host = hostRef.current;
    const onVisibility = () => setTabShown(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    onVisibility();
    let observer: IntersectionObserver | undefined;
    if (host && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver((entries) => setOnScreen(entries[0]?.isIntersecting ?? false));
      observer.observe(host);
    }
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      observer?.disconnect();
    };
  }, [hostRef]);
  return onScreen && tabShown;
}

export interface HeroGlobeCanvasProps {
  /** The points, built by `HeroField`: each carries a job's age. */
  points: FieldPointsData;
  /** Jobs each point stands for (`FieldPlan.weight`): 1 up to the cap. */
  weight: number;
  /** Open jobs per country and with no place; without them only the land is drawn. */
  counts?: GlobeCounts;
  /** The pointer over the hero, -0.5 to 0.5 on each axis, for the camera's parallax. */
  pointer: RefObject<{ x: number; y: number }>;
  /** Called when the browser takes the WebGL context away; the field then shows its fallback. */
  onContextLost: () => void;
  /** The globe's look and place; the tuned `GLOBE_SETTINGS` unless the field lab drives it. */
  settings?: GlobeSettings;
  /** The element whose pointer drags turn the globe (the hero); without it the globe cannot be dragged. */
  dragArea?: RefObject<HTMLElement | null>;
}

function Globe({
  points,
  weight,
  counts,
  pointer,
  dragArea,
  settings,
  colors,
}: Pick<HeroGlobeCanvasProps, "points" | "weight" | "counts" | "pointer" | "dragArea"> & { settings: GlobeSettings; colors: FieldColors }) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const dpr = useThree((state) => state.viewport.dpr);
  const invalidate = useThree((state) => state.invalidate);
  const height = useThree((state) => state.size.height);
  const parallax = useRef({ x: 0, y: 0 });
  // The visitor's drags in world space, and how far the globe has turned about its own axis.
  const dragTurn = useRef(new Quaternion());
  const spinAngle = useRef(0);
  // The pointer held on the globe, and the drag not yet turned into a rotation by `useFrame`.
  const drag = useRef({ active: false, pointerId: -1, x: 0, y: 0, dx: 0, dy: 0 });
  const latestSettings = useRef(settings);
  // The globe's orientation, shared by both materials: its spin, its lean and the visitor's drags.
  const orient = useMemo(() => new Matrix3(), []);

  useEffect(() => {
    latestSettings.current = settings;
  }, [settings]);

  // A press on the globe's disc, in the hero but not on a link or a button, holds the globe; moving the pointer turns it.
  useEffect(() => {
    const area = dragArea?.current;
    if (!area) return;
    const canvas = gl.domElement;
    const state = drag.current;
    const overDisc = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const disc = globeDisc(rect.width, rect.height, latestSettings.current);
      return Math.hypot(event.clientX - rect.left - disc.x, event.clientY - rect.top - disc.y) <= disc.radius;
    };
    // Where a press would start a drag: over the disc, and not on a link, a button or the hero's text.
    const canGrab = (event: PointerEvent) => isGlobeDragStart(event.target) && overDisc(event);
    const handleDown = (event: PointerEvent) => {
      if (event.button !== 0 || state.active || !canGrab(event)) return;
      // The drag only starts once the pointer is captured: a refused capture must not leave it held.
      try {
        area.setPointerCapture(event.pointerId);
      } catch {
        return;
      }
      state.active = true;
      state.pointerId = event.pointerId;
      state.x = event.clientX;
      state.y = event.clientY;
      area.style.cursor = "grabbing";
      invalidate();
    };
    // Stops the browser selecting text or dragging an image along with the globe; the pointer events fire before this.
    const handleMouseDown = (event: MouseEvent) => {
      if (state.active) event.preventDefault();
    };
    const handleMove = (event: PointerEvent) => {
      if (!state.active) {
        area.style.cursor = canGrab(event) ? "grab" : "";
        return;
      }
      if (event.pointerId !== state.pointerId) return;
      state.dx += event.clientX - state.x;
      state.dy += event.clientY - state.y;
      state.x = event.clientX;
      state.y = event.clientY;
      invalidate();
    };
    const handleEnd = (event: PointerEvent) => {
      if (!state.active || event.pointerId !== state.pointerId) return;
      state.active = false;
      if (area.hasPointerCapture(event.pointerId)) area.releasePointerCapture(event.pointerId);
      area.style.cursor = canGrab(event) ? "grab" : "";
    };
    const handleLeave = () => {
      if (!state.active) area.style.cursor = "";
    };
    area.addEventListener("pointerdown", handleDown);
    area.addEventListener("mousedown", handleMouseDown);
    area.addEventListener("pointermove", handleMove);
    area.addEventListener("pointerup", handleEnd);
    area.addEventListener("pointercancel", handleEnd);
    area.addEventListener("lostpointercapture", handleEnd);
    area.addEventListener("pointerleave", handleLeave);
    return () => {
      area.removeEventListener("pointerdown", handleDown);
      area.removeEventListener("mousedown", handleMouseDown);
      area.removeEventListener("pointermove", handleMove);
      area.removeEventListener("pointerup", handleEnd);
      area.removeEventListener("pointercancel", handleEnd);
      area.removeEventListener("lostpointercapture", handleEnd);
      area.removeEventListener("pointerleave", handleLeave);
      state.active = false;
      area.style.cursor = "";
    };
  }, [dragArea, gl, invalidate]);

  // The globe keeps one scale at every canvas height: the fov follows the height (see `FIELD_VIEW`).
  useEffect(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.fov = fieldFov(height);
    perspective.updateProjectionMatrix();
    invalidate();
  }, [camera, height, invalidate]);

  // Where each job sits on the globe: a country's land point, or the ring.
  const placement = useMemo(() => (counts ? placeJobs(points.position.length, PLACEMENT_SEED, counts) : null), [points, counts]);

  const geometry = useMemo(() => {
    if (!placement) return null;
    const built = new BufferGeometry();
    built.setAttribute("position", new BufferAttribute(points.position, 1));
    built.setAttribute("aLife", new BufferAttribute(points.life, 1));
    built.setAttribute("aPhase", new BufferAttribute(points.phase, 1));
    built.setAttribute("aSel", new BufferAttribute(points.select, 1));
    built.setAttribute("aDir", new BufferAttribute(placement.dir, 3));
    built.setAttribute("aRing", new BufferAttribute(placement.ring, 1));
    // Every x is within half the field's width of the origin. Set here, so three.js never loops over every point to compute it on the first frame.
    built.boundingSphere = new Sphere(new Vector3(), FIELD_WIDTH / 2);
    return built;
  }, [points, placement]);

  // The land: a unit direction for each land point, built once.
  const landGeometry = useMemo(() => {
    const land = earthLand();
    const dirs = new Float32Array(land.lat.length * 3);
    for (let i = 0; i < land.lat.length; i += 1) {
      const lat = (land.lat[i] * Math.PI) / 180;
      const lon = (land.lon[i] * Math.PI) / 180;
      dirs[i * 3] = Math.cos(lat) * Math.cos(lon);
      dirs[i * 3 + 1] = Math.sin(lat);
      dirs[i * 3 + 2] = -Math.cos(lat) * Math.sin(lon);
    }
    const built = new BufferGeometry();
    built.setAttribute("position", new BufferAttribute(dirs, 3));
    built.boundingSphere = new Sphere(new Vector3(), 1);
    return built;
  }, []);

  // The uniforms start at the tuned settings; `useFrame` copies the current ones.
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPx: { value: 1 },
          uSize: { value: GLOBE_SETTINGS.dotSize },
          uAlpha: { value: GLOBE_SETTINGS.dotAlpha },
          uWeight: { value: 1 },
          uStack: { value: GLOBE_SETTINGS.stack },
          uSpeed: { value: GLOBE_SETTINGS.speed },
          uTintDays: { value: GLOBE_SETTINGS.tintDays },
          uTintSize: { value: GLOBE_SETTINGS.tintSize },
          uTintAlpha: { value: GLOBE_SETTINGS.tintAlpha },
          uGlowDays: { value: GLOBE_SETTINGS.glowDays },
          uSpan: { value: FIELD_WIDTH },
          uCenter: { value: new Vector3() },
          uRadius: { value: 1 },
          uOrient: { value: orient },
          uShell: { value: GLOBE_SETTINGS.shell },
          uRingRadius: { value: GLOBE_SETTINGS.ringRadius },
          uRingWidth: { value: GLOBE_SETTINGS.ringWidth },
          uRingTilt: { value: GLOBE_SETTINGS.ringTilt },
          uRingSpin: { value: GLOBE_SETTINGS.ringSpin },
          uRiseDays: { value: GLOBE_SETTINGS.riseDays },
          uDot: { value: new Color() },
          uJob: { value: new Color() },
          uAccent: { value: new Color() },
        },
        vertexShader: JOB_VERTEX_SHADER,
        fragmentShader: JOB_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      }),
    [orient]
  );
  const landMaterial = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uPx: { value: 1 },
          uCenter: { value: new Vector3() },
          uRadius: { value: 1 },
          uOrient: { value: orient },
          uShell: { value: GLOBE_SETTINGS.shell },
          uLandSize: { value: GLOBE_SETTINGS.landSize },
          uLandAlpha: { value: GLOBE_SETTINGS.landAlpha },
          uDot: { value: new Color() },
        },
        vertexShader: LAND_VERTEX_SHADER,
        fragmentShader: LAND_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      }),
    [orient]
  );

  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => () => landGeometry.dispose(), [landGeometry]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => landMaterial.dispose(), [landMaterial]);

  useEffect(() => {
    material.uniforms.uDot.value.set(colors.dot);
    material.uniforms.uJob.value.set(colors.job);
    material.uniforms.uAccent.value.set(colors.accent);
    material.uniforms.uPx.value = dpr;
    material.uniforms.uWeight.value = weight;
    landMaterial.uniforms.uDot.value.set(colors.dot);
    landMaterial.uniforms.uPx.value = dpr;
    invalidate();
  }, [material, landMaterial, colors, dpr, weight, invalidate]);

  useFrame((state, delta) => {
    const step = Math.min(delta, 0.1);
    const jobs = material.uniforms;
    const land = landMaterial.uniforms;
    jobs.uTime.value += step;

    // The globe spins about its own axis, except while the visitor holds it; the time above keeps running either way.
    const held = drag.current;
    if (!held.active) spinAngle.current += step * settings.spin;
    if (held.dx !== 0 || held.dy !== 0) {
      turnByDrag(dragTurn.current, held.dx, held.dy, globeDisc(state.size.width, state.size.height, settings).radius);
      held.dx = 0;
      held.dy = 0;
    }
    // The drags, then the lean, then the spin: so the spin stays about the globe's own axis, wherever the drags left it.
    spinTurn.setFromAxisAngle(AXIS_Y, spinAngle.current);
    leanTurn.setFromAxisAngle(AXIS_Z, (settings.tilt * Math.PI) / 180);
    orientTurn.copy(dragTurn.current).multiply(leanTurn).multiply(spinTurn);
    orient.setFromMatrix4(orientMatrix.makeRotationFromQuaternion(orientTurn));

    jobs.uSize.value = settings.dotSize;
    jobs.uAlpha.value = settings.dotAlpha;
    jobs.uStack.value = settings.stack;
    jobs.uSpeed.value = settings.speed;
    jobs.uTintDays.value = settings.tintDays;
    jobs.uTintSize.value = settings.tintSize;
    jobs.uTintAlpha.value = settings.tintAlpha;
    jobs.uGlowDays.value = settings.glowDays;
    jobs.uRingRadius.value = settings.ringRadius;
    jobs.uRingWidth.value = settings.ringWidth;
    jobs.uRingTilt.value = settings.ringTilt;
    jobs.uRingSpin.value = settings.ringSpin;
    jobs.uRiseDays.value = settings.riseDays;
    land.uLandSize.value = settings.landSize;
    land.uLandAlpha.value = settings.landAlpha;
    // The jobs and the land share the globe's orientation (above), shell and place.
    for (const uniforms of [jobs, land]) {
      uniforms.uShell.value = settings.shell;
    }
    const frame = globeFrame(state.size.width, state.size.height, settings, GLOBE_CAMERA_DISTANCE);
    for (const uniforms of [jobs, land]) {
      uniforms.uCenter.value.set(...frame.center);
      uniforms.uRadius.value = frame.radius;
    }

    // Eases toward the pointer at the same pace at any frame rate: 4% of the way per 60th of a second.
    const ease = 1 - Math.pow(0.96, step * 60);
    const target = pointer.current;
    parallax.current.x += (target.x * 0.9 - parallax.current.x) * ease;
    parallax.current.y += (target.y * 0.4 - parallax.current.y) * ease;
    camera.position.set(parallax.current.x, -parallax.current.y, GLOBE_CAMERA_DISTANCE);
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <points geometry={landGeometry} material={landMaterial} frustumCulled={false} renderOrder={0} />
      {geometry && <points geometry={geometry} material={material} frustumCulled={false} renderOrder={1} />}
    </>
  );
}

/** Asks for a frame about 30 times a second while `running`; the canvas renders on demand only. Also used by the field lab's canvas. */
export function FrameCap({ running }: { running: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (!running) return;
    let frame = 0;
    let last = -Infinity;
    const tick = (now: number) => {
      // A few ms of slack, so a 60Hz screen renders every second frame, not every third.
      if (now - last >= FRAME_MS - 4) {
        last = now;
        invalidate();
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, invalidate]);
  return null;
}

/** Reports a lost WebGL context. Removed before the canvas unmounts, whose own context release is no loss. Also used by the field lab's canvas. */
export function ContextLossWatch({ onLost }: { onLost: () => void }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [gl, onLost]);
  return null;
}

/**
 * Two draw calls: the land's points and the jobs' points, each over a
 * BufferGeometry and a ShaderMaterial, rendered on demand about 30 times a
 * second, only while it is on screen and the tab is shown. A visitor can drag
 * the globe to turn it (see `dragArea`).
 */
export default function HeroGlobeCanvas({ points, weight, counts, pointer, dragArea, onContextLost, settings = GLOBE_SETTINGS }: HeroGlobeCanvasProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const running = useFieldRunning(hostRef);
  const colors = useFieldColors();

  return (
    <div ref={hostRef} style={{ position: "absolute", inset: 0 }}>
      <Canvas
        flat
        dpr={[1, 2]}
        frameloop="demand"
        gl={{ antialias: false, alpha: true, powerPreference: "low-power" }}
        camera={{ fov: FIELD_VIEW.fov, near: 0.1, far: 100, position: [0, 0, GLOBE_CAMERA_DISTANCE] }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <Globe points={points} weight={weight} counts={counts} pointer={pointer} dragArea={dragArea} settings={settings} colors={colors} />
        <FrameCap running={running} />
        <ContextLossWatch onLost={onContextLost} />
      </Canvas>
    </div>
  );
}
