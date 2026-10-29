"use client";

/**
 * The hero field's WebGL canvas (React Three Fiber). Loaded by `HeroField`
 * only after a WebGL check passes, so three.js never loads without WebGL.
 */

import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, Color, ShaderMaterial } from "three";
import { decomposeColor, recomposeColor, useTheme } from "@mui/material/styles";
import { FIELD_LOOK, buildFieldPoints } from "./fieldPoints";

const VERTEX_SHADER = /* glsl */ `
attribute float aLife;
attribute float aPhase;
attribute float aSel;
uniform float uTime;
uniform float uPx;
uniform float uSize;
uniform float uSpeed;
uniform float uHi;
varying float vNew;
varying float vFade;
varying float vSub;
void main() {
  float age = mod(aPhase * aLife + uTime * uSpeed, aLife);
  vec3 p = vec3(position.x, 0.0, -10.5 + age / 60.0 * 15.0);
  p.y += sin(p.x * 0.5 + uTime * 0.3) * 0.16 + cos(p.z * 0.65 + uTime * 0.22) * 0.13;
  float fresh = 1.0 - smoothstep(0.0, 0.7, age);
  vNew = fresh * step(aSel, uHi);
  p.y += vNew * 0.4;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float s = uSize * (1.0 + vNew * 2.2) * uPx * (9.0 / -mv.z);
  vSub = clamp(s, 0.0, 1.0);
  gl_PointSize = max(s, 1.0);
  vFade = (0.4 + 0.6 * smoothstep(-24.0, -8.0, mv.z)) * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(aLife - 1.5, aLife, age));
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uDot;
uniform vec3 uJob;
uniform vec3 uAccent;
uniform float uAlpha;
varying float vNew;
varying float vFade;
varying float vSub;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.34, d);
  vec3 col = mix(mix(uDot, uJob, 0.55), uAccent, vNew);
  float alpha = a * uAlpha * vSub * vFade;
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
  count: number;
  ageHistogram?: number[];
  /** The pointer over the hero, -0.5 to 0.5 on each axis, for the camera's parallax. */
  pointer: RefObject<{ x: number; y: number }>;
  /** One still frame, no loop. */
  still: boolean;
}

function FieldPoints({ count, ageHistogram, pointer, still, colors }: HeroFieldCanvasProps & { colors: FieldColors }) {
  const camera = useThree((state) => state.camera);
  const dpr = useThree((state) => state.viewport.dpr);
  const invalidate = useThree((state) => state.invalidate);
  const parallax = useRef({ x: 0, y: 0 });

  const geometry = useMemo(() => {
    const points = buildFieldPoints(count, ageHistogram);
    const built = new BufferGeometry();
    built.setAttribute("position", new BufferAttribute(points.position, 3));
    built.setAttribute("aLife", new BufferAttribute(points.life, 1));
    built.setAttribute("aPhase", new BufferAttribute(points.phase, 1));
    built.setAttribute("aSel", new BufferAttribute(points.select, 1));
    return built;
  }, [count, ageHistogram]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPx: { value: 1 },
          uSize: { value: FIELD_LOOK.size },
          uAlpha: { value: FIELD_LOOK.alpha },
          uSpeed: { value: FIELD_LOOK.speed },
          uHi: { value: FIELD_LOOK.highlight },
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
    if (still) {
      material.uniforms.uTime.value = FIELD_LOOK.stillTime;
      material.uniforms.uSpeed.value = 0;
    }
    invalidate();
  }, [material, colors, dpr, still, invalidate]);

  useFrame((_, delta) => {
    if (!still) material.uniforms.uTime.value += Math.min(delta, 0.1);
    const target = pointer.current;
    parallax.current.x += (target.x * 0.9 - parallax.current.x) * 0.04;
    parallax.current.y += (target.y * 0.4 - parallax.current.y) * 0.04;
    camera.position.set(parallax.current.x, 2.6 - parallax.current.y, 9.5);
    camera.lookAt(0, -0.2, -1);
  });

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/**
 * One draw call: a single points object over a BufferGeometry and the
 * field's ShaderMaterial. Runs only while it is on screen and the tab is
 * shown; `still` renders one frame and no loop.
 */
export default function HeroFieldCanvas(props: HeroFieldCanvasProps) {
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

  const frameloop = props.still ? "demand" : onScreen && tabShown ? "always" : "never";

  return (
    <div ref={hostRef} style={{ position: "absolute", inset: 0 }}>
      <Canvas
        flat
        dpr={[1, 2]}
        frameloop={frameloop}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        camera={{ fov: 38, near: 0.1, far: 100, position: [0, 2.6, 9.5] }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <FieldPoints {...props} colors={colors} />
      </Canvas>
    </div>
  );
}
