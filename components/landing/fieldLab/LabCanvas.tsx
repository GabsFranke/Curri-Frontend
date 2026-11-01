"use client";

/**
 * The field lab's engine canvas (React Three Fiber): renders the lab's
 * scenes (see `types.ts`), one shader program per scene, with the tuner's
 * look, params and camera read every frame. Development only.
 */

import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, Color, type Mesh, type PerspectiveCamera, ShaderMaterial, Sphere, Vector3 } from "three";
import { FIELD_LOOK, FIELD_VIEW, FIELD_WIDTH, fieldFov, type FieldPoints as FieldPointsData } from "../fieldPoints";
import { ContextLossWatch, FrameCap, useFieldColors, useFieldRunning, type FieldColors } from "../HeroGlobeCanvas";
import { labHistogram } from "./data";
import { LAB_FRAGMENT_SHADER, labParamUniform, labVertexShader } from "./shaders";
import { labScene, useFieldLab } from "./store";

export interface LabCanvasProps {
  /** The points, built by `HeroField`. */
  points: FieldPointsData;
  /** Jobs each point stands for (`FieldPlan.weight`): 1 up to the cap. */
  weight: number;
  /** The pointer over the hero, -0.5 to 0.5 on each axis, for the camera's parallax. */
  pointer: RefObject<{ x: number; y: number }>;
  /** The width in world units the points spread across. */
  span: number;
  /** Open jobs per day of age, for the scenes that read the board's days (see `labHistogram`). */
  ageHistogram?: number[];
  /** Called when the browser takes the WebGL context away. */
  onContextLost: () => void;
}

function LabPoints({
  points,
  weight,
  pointer,
  span,
  ageHistogram,
  colors,
}: Pick<LabCanvasProps, "points" | "weight" | "pointer" | "span" | "ageHistogram"> & { colors: FieldColors }) {
  const camera = useThree((state) => state.camera);
  const dpr = useThree((state) => state.viewport.dpr);
  const invalidate = useThree((state) => state.invalidate);
  const height = useThree((state) => state.size.height);
  const parallax = useRef({ x: 0, y: 0 });
  const sceneId = useFieldLab((state) => state.sceneId);
  const scene = labScene(sceneId);
  const occluder = useRef<Mesh>(null);
  const restarts = useRef(0);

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

  // One shader program per scene. The look and params start at the defaults here; `useFrame` copies the tuner's values.
  const material = useMemo(() => {
    const { hist, week } = labHistogram(ageHistogram);
    const uniforms: ShaderMaterial["uniforms"] = {
      uTime: { value: 0 },
      uPx: { value: 1 },
      uSize: { value: FIELD_LOOK.size },
      uAlpha: { value: FIELD_LOOK.alpha },
      uWeight: { value: 1 },
      uSpeed: { value: FIELD_LOOK.speed },
      uHi: { value: FIELD_LOOK.highlight },
      uNewStyle: { value: 0 },
      uNewDays: { value: 0.5 },
      uLift: { value: 0.4 },
      uTintDays: { value: FIELD_LOOK.tintDays },
      uTintSize: { value: FIELD_LOOK.tintSize },
      uTintAlpha: { value: FIELD_LOOK.tintAlpha },
      uDepthDays: { value: FIELD_LOOK.depthDays },
      uDrop: { value: FIELD_LOOK.drop },
      uDropDays: { value: FIELD_LOOK.dropDays },
      uDropShare: { value: FIELD_LOOK.dropShare },
      uFocus: { value: FIELD_LOOK.focus },
      uStack: { value: FIELD_LOOK.stack },
      uWeekends: { value: 0 },
      uSpan: { value: span },
      uHist: { value: hist },
      uWeek: { value: week },
      uDot: { value: new Color() },
      uJob: { value: new Color() },
      uAccent: { value: new Color() },
    };
    for (const param of scene.params) uniforms[labParamUniform(scene, param.key)] = { value: param.value };
    return new ShaderMaterial({
      uniforms,
      vertexShader: labVertexShader(scene),
      fragmentShader: LAB_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
  }, [scene, span, ageHistogram]);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useEffect(() => {
    material.uniforms.uDot.value.set(colors.dot);
    material.uniforms.uJob.value.set(colors.job);
    material.uniforms.uAccent.value.set(colors.accent);
    material.uniforms.uPx.value = dpr;
    material.uniforms.uWeight.value = weight;
    invalidate();
  }, [material, colors, dpr, weight, invalidate]);

  useFrame((_state, delta) => {
    const lab = useFieldLab.getState();
    const look = lab.looks[scene.id];
    const params = lab.params[scene.id];
    const cam = lab.cameras[scene.id];
    const uniforms = material.uniforms;

    if (lab.restarts !== restarts.current) {
      restarts.current = lab.restarts;
      uniforms.uTime.value = 0;
    }
    const step = Math.min(delta, 0.1);
    uniforms.uTime.value += step;

    uniforms.uSize.value = look.size;
    uniforms.uAlpha.value = look.alpha;
    uniforms.uStack.value = look.stack;
    uniforms.uSpeed.value = look.speed;
    uniforms.uDepthDays.value = look.depthDays;
    uniforms.uTintDays.value = look.tintDays;
    uniforms.uTintSize.value = look.tintSize;
    uniforms.uTintAlpha.value = look.tintAlpha;
    // As many points flash amber as with one point per job: the share of points that flash grows with the
    // jobs each point stands for (points x weight is the jobs drawn), up to every point.
    uniforms.uHi.value = Math.min(1, look.highlight * weight);
    uniforms.uNewStyle.value = look.newStyle;
    uniforms.uNewDays.value = look.newDays;
    uniforms.uLift.value = look.lift;
    uniforms.uDrop.value = look.drop;
    uniforms.uDropDays.value = look.dropDays;
    uniforms.uDropShare.value = look.dropShare;
    uniforms.uFocus.value = look.focus;
    uniforms.uWeekends.value = look.weekends;
    for (const param of scene.params) uniforms[labParamUniform(scene, param.key)].value = params[param.key];

    if (scene.occluder && occluder.current) {
      const [cx, cy, cz] = scene.occluder.centerKeys;
      occluder.current.position.set(params[cx], params[cy], params[cz]);
      occluder.current.scale.setScalar(params[scene.occluder.radiusKey]);
    }

    // Eases toward the pointer at the same pace at any frame rate: 4% of the way per 60th of a second.
    const ease = 1 - Math.pow(0.96, step * 60);
    const target = pointer.current;
    parallax.current.x += (target.x * 0.9 - parallax.current.x) * ease;
    parallax.current.y += (target.y * 0.4 - parallax.current.y) * ease;
    camera.position.set(cam.position[0] + parallax.current.x, cam.position[1] - parallax.current.y, cam.position[2]);
    camera.lookAt(cam.target[0], cam.target[1], cam.target[2]);
  });

  return (
    <>
      <points geometry={geometry} material={material} frustumCulled={false} renderOrder={1} />
      {scene.occluder && (
        // Hides the points behind it, as a black hole shadow does: drawn first, in the page color, writing depth.
        <mesh key={scene.id} ref={occluder} renderOrder={-1} frustumCulled={false}>
          <sphereGeometry args={[1, 48, 32]} />
          <meshBasicMaterial color={colors.background} />
        </mesh>
      )}
    </>
  );
}

/**
 * One draw call: a single points object over a BufferGeometry and the
 * scene's ShaderMaterial, rendered on demand about 30 times a second, only
 * while it is on screen and the tab is shown.
 */
export default function LabCanvas({ points, weight, pointer, span, ageHistogram, onContextLost }: LabCanvasProps) {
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
        camera={{ fov: FIELD_VIEW.fov, near: 0.1, far: 100, position: [0, 2.6, 9.5] }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <LabPoints points={points} weight={weight} pointer={pointer} span={span} ageHistogram={ageHistogram} colors={colors} />
        <FrameCap running={running} />
        <ContextLossWatch onLost={onContextLost} />
      </Canvas>
    </div>
  );
}
