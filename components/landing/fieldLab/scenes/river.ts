/**
 * The river: today's hero field. Age is depth: the newest jobs are at the
 * far horizon and the oldest at the near end, which bends down out of frame.
 * Development only.
 */
import type { FieldScene } from "../types";

export const river: FieldScene = {
  id: "river",
  label: "River",
  about: "Today's field: a job's age is its depth, newest at the far horizon and 60 days at the near end, which crests down out of frame.",
  params: [
    { key: "nearZ", label: "Near end z (where 60 days lands)", min: 4.5, max: 14, step: 0.1, value: 8 },
    { key: "current", label: "Current (sideways bend)", min: 0, max: 3, step: 0.05, value: 1.5 },
    { key: "crest", label: "Crest (near end drop)", min: 0, max: 14, step: 0.1, value: 7 },
  ],
  camera: { position: [0, 2.6, 9.5], target: [0, -0.2, -1] },
  glsl: /* glsl */ `
vec3 scene_river(SceneInput s, inout float shade) {
  // 60 days lands at z = u_river_nearZ; the far end is at -10.5.
  float z = -10.5 + s.t * (u_river_nearZ + 10.5);

  // Currents: x only, along streamlines that are smooth in depth and in the start x. Zero at the horizon.
  float x0 = s.x;
  float ramp = smoothstep(0.0, 0.2, s.t);
  float x = x0 + u_river_current * ramp * (
      0.65 * sin(s.t * 9.0 + x0 * 0.42 + s.sel * 0.5 + s.time * 0.05)
    + 0.35 * sin(s.t * 17.0 - x0 * 0.9 + 1.7 + s.time * 0.03));

  vec3 p = vec3(x, 0.0, z);

  // Waves: a sideways term, and a ripple that travels toward the camera, with the flow.
  p.y += sin(p.x * 0.5 + s.time * 0.3) * 0.16 + cos(p.z * 0.65 - s.time * 0.30) * 0.17 + 0.05 * cos(p.z * 1.4 - s.time * 0.55 + p.x * 0.35);

  // Crest: the near part bends down by u_river_crest so its end drops below the frame.
  float ct = clamp((z + 2.0) / (u_river_nearZ + 2.0), 0.0, 1.0);
  p.y -= u_river_crest * ct * ct;

  return p;
}
`,
};
