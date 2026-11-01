/**
 * The lab's shaders: one vertex shader per scene (the shared look and
 * meaning of a dot, plus the scene's own position function) and one fragment
 * shader. The shared parts are the river's field shader. Development only.
 */
import { LAB_GLSL_HEADER } from "./glsl";
import type { FieldScene } from "./types";

/** The uniform a scene param is bound to. */
export function labParamUniform(scene: FieldScene, key: string): string {
  return `u_${scene.id}_${key}`;
}

export function labVertexShader(scene: FieldScene): string {
  const paramUniforms = scene.params.map((param) => `uniform float ${labParamUniform(scene, param.key)};`).join("\n");
  return /* glsl */ `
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
uniform float uNewStyle;
uniform float uNewDays;
uniform float uLift;
uniform float uDrop;
uniform float uDropDays;
uniform float uDropShare;
uniform float uFocus;
uniform float uSpan;
uniform float uHist[60];
uniform float uWeek[7];
varying float vGlow;
varying float vPing;
varying float vScale;
varying float vTwinkle;
varying float vTint;
varying float vFade;
varying float vSub;
varying float vBlur;
varying float vDim;
varying float vShade;
varying float vWeek;
${LAB_GLSL_HEADER}
${paramUniforms}
${scene.glsl}
void main() {
  float age = mod(aPhase * aLife + uTime * uSpeed, aLife);
  float elapsed = uTime * uSpeed;
  float dayKey = floor(age - elapsed);

  SceneInput si;
  si.age = age;
  si.life = aLife;
  // Depth in age: an exponential curve, finite at age 0, that stretches the newest days (0 at the horizon, 1 at 60 days).
  si.t = lab_ageCurve(age);
  si.x = position.x;
  si.span = uSpan;
  si.u = clamp(position.x / max(uSpan, 0.001) + 0.5, 0.0, 1.0);
  si.v = lab_hash(aPhase * 12.9898 + aSel * 78.233);
  si.sel = aSel;
  si.time = uTime;
  si.elapsed = elapsed;
  si.day = dayKey;
  // GLSL mod is never negative, but float error can reach 7.0: round and clamp the index.
  int weekIndex = int(clamp(floor(mod(dayKey, 7.0) + 0.5), 0.0, 6.0));
  si.week = uWeek[weekIndex];
  // Jobs posted during playback (a negative day) repeat the latest week.
  float histDay = dayKey >= 0.0 ? dayKey : mod(dayKey, 7.0);
  int histIndex = int(clamp(floor(histDay + 0.5), 0.0, 59.0));
  si.hist = uHist[histIndex];

  float shade = 1.0;
  vec3 p = scene_${scene.id}(si, shade);

  // Cascade: a young point of the chosen share falls in an arc (see below). Off when the height is 0.
  float falling = step(aSel, uDropShare) * (1.0 - step(uDropDays, age)) * step(0.001, uDrop);
  float fallT = age / max(uDropDays, 0.001);

  // New job styles: 0 simple (nothing but the amber tint), 1 light up, 2 ping, 3 twinkle.
  float fxLen = max(uNewDays, 0.001);
  float fxLeft = 1.0 - clamp(age / fxLen, 0.0, 1.0);
  float fxOn = 1.0 - step(fxLen, age);
  float isLight = step(0.5, uNewStyle) * (1.0 - step(1.5, uNewStyle));
  float isPing = step(1.5, uNewStyle) * (1.0 - step(2.5, uNewStyle));
  float isTwinkle = step(2.5, uNewStyle);
  // Light up: every new job glows, strongest at birth and easing out.
  vGlow = isLight * fxOn * fxLeft * fxLeft;
  // Ping: only the share the "ping" slider picks; the progress of its ring, above 0 while it runs.
  vPing = isPing * fxOn * step(aSel, uHi) * max(1.0 - fxLeft, 0.001);
  float pingOn = step(0.0005, vPing);
  p.y += uLift * max(vGlow, pingOn * fxLeft);

  // Cascade: a young point is lifted by uDrop and falls in an arc (slow at the top, fast at the landing).
  p.y += falling * uDrop * (1.0 - fallT * fallT);

  // The amber tint of a young job: full at age 0, fading in a straight line, gone at uTintDays. A falling point is fully tinted.
  vTint = 1.0 - clamp(age / max(uTintDays, 0.001), 0.0, 1.0);
  vTint = max(vTint, falling);

  // Twinkle: a tinted job's opacity (and a little of its size) oscillates, each with its own phase.
  float osc = sin(uTime * 2.4 + si.v * TAU * 3.0);
  vTwinkle = 1.0 - isTwinkle * vTint * 0.4 * (0.5 - 0.5 * osc);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;

  // Focus: points close to the camera grow and soften like an out of focus lens.
  vBlur = uFocus * (1.0 - smoothstep(2.0, 6.5, -mv.z));
  float grow = 1.0 + vBlur * 4.0;
  vDim = mix(1.0, 1.8 / (grow * grow), vBlur);

  float coreSize = uSize * (1.0 + vGlow * 1.8) * (1.0 + vTint * uTintSize) * (1.0 + falling * 0.9) * (1.0 + isTwinkle * vTint * 0.15 * osc) * grow * uPx * (9.0 / -mv.z);
  coreSize = min(coreSize, 28.0 * uPx);
  // Never drawn under one CSS pixel (uPx device pixels): a smaller point fades instead, as it does on a 1x screen.
  vSub = clamp(coreSize / uPx, 0.0, 1.0);
  float baseSize = max(coreSize, uPx);
  // A ping's sprite is much larger than its dot, to hold the ring; the fragment keeps the dot's size (vScale).
  float spriteSize = min(baseSize * (1.0 + pingOn * 11.0), max(28.0 * uPx, baseSize));
  gl_PointSize = spriteSize;
  vScale = spriteSize / baseSize;
  vFade = (0.4 + 0.6 * smoothstep(-24.0, -8.0, mv.z)) * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(aLife - 1.5, aLife, age));
  vShade = shade;
  vWeek = si.week;
}
`;
}

export const LAB_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uDot;
uniform vec3 uJob;
uniform vec3 uAccent;
uniform float uAlpha;
uniform float uWeight;
uniform float uStack;
uniform float uTintAlpha;
uniform float uWeekends;
varying float vGlow;
varying float vPing;
varying float vScale;
varying float vTwinkle;
varying float vTint;
varying float vFade;
varying float vSub;
varying float vBlur;
varying float vDim;
varying float vShade;
varying float vWeek;
void main() {
  float d = length(gl_PointCoord - 0.5);
  // Distance in the dot's own units: a ping's sprite is vScale times the dot, so the core keeps the dot's size.
  float dc = d * vScale;
  // The edge softens with the focus blur, and with a new job's glow.
  float inner = mix(0.34, 0.02, max(vBlur, vGlow * 0.85));
  float a = 1.0 - smoothstep(inner, 0.5, dc);
  vec3 col = mix(mix(uDot, uJob, 0.55), uAccent, max(vGlow, vTint));
  // A point that stands for uWeight jobs is drawn as that many stacked on one spot (uStack times as many): brighter and more opaque.
  float alpha = 1.0 - pow(1.0 - a * uAlpha * vSub * vFade, uWeight * uStack);
  // A young job glows: more opaque the more tinted it is.
  alpha = max(alpha, a * vTint * uTintAlpha * vFade);
  // Light up: a new job's warm glow.
  alpha = max(alpha, a * vGlow * 0.9 * vFade);
  // Ping: a ring grows from the dot to the sprite's edge and fades out.
  float pingOn = step(0.0005, vPing);
  float ringAt = mix(0.5, max(0.5 * vScale - 0.6, 0.5), vPing);
  float ring = (1.0 - smoothstep(0.0, 0.6, abs(dc - ringAt))) * pingOn;
  alpha = max(alpha, ring * (1.0 - vPing) * 0.8 * vFade);
  // An out of focus point is dimmer.
  alpha *= vDim;
  // A twinkling job's opacity wave.
  alpha *= vTwinkle;
  // The scene's own shading, and the weekly rhythm (weekend jobs are fewer) when it is on.
  alpha *= vShade * mix(1.0, clamp(vWeek, 0.0, 1.5), uWeekends);
  gl_FragColor = vec4(col, alpha);
  #include <colorspace_fragment>
}
`;

