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
varying float vNew;
varying float vTint;
varying float vFade;
varying float vSub;
void main() {
  float age = mod(aPhase * aLife + uTime * uSpeed, aLife);
  // Depth in age: an exponential curve, finite at age 0, that stretches the newest days (0 at the horizon, 1 at 60 days).
  float depth = (1.0 - exp(-age / uDepthDays)) / (1.0 - exp(-60.0 / uDepthDays));
  vec3 p = vec3(position.x, 0.0, -10.5 + depth * 15.0);
  p.y += sin(p.x * 0.5 + uTime * 0.3) * 0.16 + cos(p.z * 0.65 + uTime * 0.22) * 0.13;
  float fresh = 1.0 - smoothstep(0.0, 0.7, age);
  vNew = fresh * step(aSel, uHi);
  p.y += vNew * 0.4;
  // The amber tint of a young job: full at age 0, still strong for the first few days, gone at uTintDays.
  float young = clamp(age / uTintDays, 0.0, 1.0);
  vTint = 1.0 - young * young;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = uSize * (1.0 + vNew * 2.2) * (1.0 + vTint * uTintSize) * uPx * (9.0 / -mv.z);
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
uniform float uTintAlpha;
varying float vNew;
varying float vTint;
varying float vFade;
varying float vSub;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.34, d);
  vec3 col = mix(mix(uDot, uJob, 0.55), uAccent, max(vNew, vTint));
  // A point that stands for uWeight jobs is drawn as that many stacked on one spot: brighter and more opaque.
  float alpha = 1.0 - pow(1.0 - a * uAlpha * vSub * vFade, uWeight);
  // A young job glows: more opaque the more tinted it is.
  alpha = max(alpha, a * vTint * uTintAlpha * vFade);
  alpha = max(alpha, a * vNew * 0.95 * smoothstep(0.0, 0.12, vFade));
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
