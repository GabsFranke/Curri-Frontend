"use client";

/**
 * The hero field's WebGL canvas (React Three Fiber). Loaded by `HeroField`
 * only after a WebGL check passes, so three.js never loads without WebGL.
 */

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, Color, type PerspectiveCamera, ShaderMaterial, Sphere, Vector3 } from "three";
import { decomposeColor, recomposeColor, useTheme } from "@mui/material/styles";
import { FIELD_LOOK, FIELD_VIEW, FIELD_WIDTH, fieldFov, type FieldPoints as FieldPointsData } from "./fieldPoints";

/** The field renders about 30 frames a second: its motion is slow, and the hero should not spend a 60 or 120Hz budget. */
const FRAME_MS = 1000 / 30;

const VERTEX_SHADER = /* glsl */ `
attribute float aLife;
attribute float aPhase;
attribute float aSel;
uniform float uTime;
uniform float uPx;
uniform float uSize;
uniform float uSpeed;
uniform float uHi;
uniform float uTintDays;
uniform float uTintSize;
uniform float uDepthDays;
uniform float uNearZ;
uniform float uDrop;
uniform float uDropDays;
uniform float uDropShare;
uniform float uCurrent;
uniform float uCrest;
uniform float uFocus;
varying float vNew;
varying float vTint;
varying float vFade;
varying float vSub;
varying float vBlur;
varying float vDim;
void main() {
  float age = mod(aPhase * aLife + uTime * uSpeed, aLife);
  // Depth in age: an exponential curve, finite at age 0, that stretches the newest days (0 at the horizon, 1 at 60 days).
  float depth = (1.0 - exp(-age / uDepthDays)) / (1.0 - exp(-60.0 / uDepthDays));
  // 60 days lands at z = uNearZ.
  float z = -10.5 + depth * (uNearZ + 10.5);

  // Currents: x only, along streamlines that are smooth in depth and in the start x. Zero at the horizon.
  float x0 = position.x;
  float ramp = smoothstep(0.0, 0.2, depth);
  float x = x0 + uCurrent * ramp * (
      0.65 * sin(depth * 9.0 + x0 * 0.42 + aSel * 0.5 + uTime * 0.05)
    + 0.35 * sin(depth * 17.0 - x0 * 0.9 + 1.7 + uTime * 0.03));

  // Cascade: a young point of the chosen share falls in an arc (see below).
  float falling = step(aSel, uDropShare) * (1.0 - step(uDropDays, age));
  float fallT = age / max(uDropDays, 0.001);

  vec3 p = vec3(x, 0.0, z);

  // Waves: a sideways term, and a ripple that travels toward the camera, with the flow.
  p.y += sin(p.x * 0.5 + uTime * 0.3) * 0.16 + cos(p.z * 0.65 - uTime * 0.30) * 0.17 + 0.05 * cos(p.z * 1.4 - uTime * 0.55 + p.x * 0.35);

  // Crest: the near part bends down by uCrest so its end drops below the frame.
  float ct = clamp((z + 2.0) / (uNearZ + 2.0), 0.0, 1.0);
  p.y -= uCrest * ct * ct;

  float fresh = 1.0 - smoothstep(0.0, 0.7, age);
  vNew = fresh * step(aSel, uHi);
  p.y += vNew * 0.4;

  // Cascade: a young point is lifted by uDrop and falls in an arc (slow at the top, fast at the landing).
  p.y += falling * uDrop * (1.0 - fallT * fallT);

  // The amber tint of a young job: full at age 0, fading in a straight line, gone at uTintDays. A falling point is fully tinted.
  vTint = 1.0 - clamp(age / uTintDays, 0.0, 1.0);
  vTint = max(vTint, falling);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  // Focus: points close to the camera grow and soften like an out of focus lens.
  vBlur = uFocus * (1.0 - smoothstep(2.0, 6.5, -mv.z));
  float grow = 1.0 + vBlur * 4.0;
  vDim = mix(1.0, 1.8 / (grow * grow), vBlur);

  float s = uSize * (1.0 + vNew * 2.2) * (1.0 + vTint * uTintSize) * (1.0 + falling * 0.9) * grow * uPx * (9.0 / -mv.z);
  s = min(s, 28.0 * uPx);
  // Never drawn under one CSS pixel (uPx device pixels): a smaller point fades instead, as it does on a 1x screen.
  vSub = clamp(s / uPx, 0.0, 1.0);
  gl_PointSize = max(s, uPx);
  vFade = (0.4 + 0.6 * smoothstep(-24.0, -8.0, mv.z)) * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(aLife - 1.5, aLife, age));
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uDot;
uniform vec3 uJob;
uniform vec3 uAccent;
uniform float uAlpha;
uniform float uWeight;
uniform float uStack;
uniform float uTintAlpha;
varying float vNew;
varying float vTint;
varying float vFade;
varying float vSub;
varying float vBlur;
varying float vDim;
void main() {
  float d = length(gl_PointCoord - 0.5);
  // The edge softens with the focus blur.
  float inner = mix(0.34, 0.02, vBlur);
  float a = 1.0 - smoothstep(inner, 0.5, d);
  vec3 col = mix(mix(uDot, uJob, 0.55), uAccent, max(vNew, vTint));
  // A point that stands for uWeight jobs is drawn as that many stacked on one spot (uStack times as many): brighter and more opaque.
  float alpha = 1.0 - pow(1.0 - a * uAlpha * vSub * vFade, uWeight * uStack);
  // A young job glows: more opaque the more tinted it is.
  alpha = max(alpha, a * vTint * uTintAlpha * vFade);
  alpha = max(alpha, a * vNew * 0.95 * smoothstep(0.0, 0.12, vFade));
  // An out of focus point is dimmer.
  alpha *= vDim;
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

/** `from` moved `amount` of the way to `to`, in sRGB (as CSS mixes). */
function mix(from: string, to: string, amount: number): string {
  const a = decomposeColor(from).values;
  const b = decomposeColor(to).values;
  const values = [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * amount)) as [number, number, number];
  return recomposeColor({ type: "rgb", values });
}

interface FieldColors {
  dot: string;
  job: string;
  accent: string;
}

export interface HeroFieldCanvasProps {
  /** The points, built by `HeroField`. */
  points: FieldPointsData;
  /** Jobs each point stands for (`FieldPlan.weight`): 1 up to the cap. */
  weight: number;
  /** The pointer over the hero, -0.5 to 0.5 on each axis, for the camera's parallax. */
  pointer: RefObject<{ x: number; y: number }>;
  /** Called when the browser takes the WebGL context away; the field then shows its fallback. */
  onContextLost: () => void;
}

function FieldPoints({ points, weight, pointer, colors }: Pick<HeroFieldCanvasProps, "points" | "weight" | "pointer"> & { colors: FieldColors }) {
  const camera = useThree((state) => state.camera);
  const dpr = useThree((state) => state.viewport.dpr);
  const invalidate = useThree((state) => state.invalidate);
  const height = useThree((state) => state.size.height);
  const parallax = useRef({ x: 0, y: 0 });

  // The field keeps one scale at every canvas height: the fov follows the height (see `FIELD_VIEW`).
  useEffect(() => {
    const perspective = camera as PerspectiveCamera;
    perspective.fov = fieldFov(height);
    perspective.updateProjectionMatrix();
    invalidate();
  }, [camera, height, invalidate]);

  const geometry = useMemo(() => {
    const built = new BufferGeometry();
    built.setAttribute("position", new BufferAttribute(points.position, 1));
    built.setAttribute("aLife", new BufferAttribute(points.life, 1));
    built.setAttribute("aPhase", new BufferAttribute(points.phase, 1));
    built.setAttribute("aSel", new BufferAttribute(points.select, 1));
    // Every x is within 16 of the origin. Set here, so three.js never loops over every point to compute it on the first frame.
    built.boundingSphere = new Sphere(new Vector3(), FIELD_WIDTH / 2);
    return built;
  }, [points]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPx: { value: 1 },
          uSize: { value: FIELD_LOOK.size },
          uAlpha: { value: FIELD_LOOK.alpha },
          uWeight: { value: 1 },
          uSpeed: { value: FIELD_LOOK.speed },
          uHi: { value: FIELD_LOOK.highlight },
          uTintDays: { value: FIELD_LOOK.tintDays },
          uTintSize: { value: FIELD_LOOK.tintSize },
          uTintAlpha: { value: FIELD_LOOK.tintAlpha },
          uDepthDays: { value: FIELD_LOOK.depthDays },
          uNearZ: { value: FIELD_LOOK.nearZ },
          uDrop: { value: FIELD_LOOK.drop },
          uDropDays: { value: FIELD_LOOK.dropDays },
          uDropShare: { value: FIELD_LOOK.dropShare },
          uCurrent: { value: FIELD_LOOK.current },
          uCrest: { value: FIELD_LOOK.crest },
          uFocus: { value: FIELD_LOOK.focus },
          uStack: { value: FIELD_LOOK.stack },
          uDot: { value: new Color() },
          uJob: { value: new Color() },
          uAccent: { value: new Color() },
        },
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    material.uniforms.uDot.value.set(colors.dot);
    material.uniforms.uJob.value.set(colors.job);
    material.uniforms.uAccent.value.set(colors.accent);
    material.uniforms.uPx.value = dpr;
    material.uniforms.uWeight.value = weight;
    // As many points flash amber as with one point per job: the share of points that flash grows with the
    // jobs each point stands for (points x weight is the jobs drawn), up to every point.
    material.uniforms.uHi.value = Math.min(1, FIELD_LOOK.highlight * weight);
    invalidate();
  }, [material, colors, dpr, weight, invalidate]);

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.1);
    material.uniforms.uTime.value += step;
    // Eases toward the pointer at the same pace at any frame rate: 4% of the way per 60th of a second.
    const ease = 1 - Math.pow(0.96, step * 60);
    const target = pointer.current;
    parallax.current.x += (target.x * 0.9 - parallax.current.x) * ease;
    parallax.current.y += (target.y * 0.4 - parallax.current.y) * ease;
    camera.position.set(parallax.current.x, 2.6 - parallax.current.y, 9.5);
    camera.lookAt(0, -0.2, -1);
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/** Asks for a frame about 30 times a second while `running`; the canvas renders on demand only. */
function FrameCap({ running }: { running: boolean }) {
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

/** Reports a lost WebGL context. Removed before the canvas unmounts, whose own context release is no loss. */
function ContextLossWatch({ onLost }: { onLost: () => void }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    canvas.addEventListener("webglcontextlost", onLost);
    return () => canvas.removeEventListener("webglcontextlost", onLost);
  }, [gl, onLost]);
  return null;
}

/**
 * One draw call: a single points object over a BufferGeometry and the
 * field's ShaderMaterial, rendered on demand about 30 times a second, only
 * while it is on screen and the tab is shown.
 */
export default function HeroFieldCanvas({ points, weight, pointer, onContextLost }: HeroFieldCanvasProps) {
  const theme = useTheme();
  const hostRef = useRef<HTMLDivElement>(null);
  const [onScreen, setOnScreen] = useState(true);
  const [tabShown, setTabShown] = useState(true);

  const colors = useMemo<FieldColors>(() => {
    const { background, text, primary } = theme.palette;
    return {
      dot: mix(background.alternate, text.secondary, 0.13),
      job: mix(background.alternate, text.secondary, 0.55),
      accent: primary.main,
    };
  }, [theme]);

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
  }, []);

  return (
    <div ref={hostRef} style={{ position: "absolute", inset: 0 }}>
      <Canvas
        flat
        dpr={[1, 2]}
        frameloop="demand"
        gl={{ antialias: false, alpha: true, powerPreference: "low-power" }}
        camera={{ fov: FIELD_VIEW.fov, near: 0.1, far: 100, position: [0, 2.6, 9.5] }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <FieldPoints points={points} weight={weight} pointer={pointer} colors={colors} />
        <FrameCap running={onScreen && tabShown} />
        <ContextLossWatch onLost={onContextLost} />
      </Canvas>
    </div>
  );
}
