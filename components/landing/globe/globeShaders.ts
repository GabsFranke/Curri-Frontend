/**
 * The globe's shaders: one pair draws the jobs, a second, smaller pair the
 * fixed land dots. Both place a point with the same GLSL (`PLACEMENT_GLSL`),
 * so the land turns with the globe.
 */

/** Shared by both vertex shaders: the globe's turn and lean, and the test for a point the globe hides. */
const PLACEMENT_GLSL = /* glsl */ `
const float TAU = 6.283185307179586;

// Turns p about the vertical axis (a positive angle turns eastward).
vec3 globeRotY(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}

// Turns p about the view axis (the lean of the globe's axis, the tilt of the ring).
vec3 globeRotZ(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}

// 1.0 when pos is past the near side of a sphere of radius r at center, as seen from the camera, else 0.0.
float globeHides(vec3 pos, vec3 center, float r) {
  vec3 d = pos - cameraPosition;
  float dist = length(d);
  d /= max(dist, 0.0001);
  vec3 oc = center - cameraPosition;
  float along = dot(oc, d);
  float h2 = dot(oc, oc) - along * along;
  float r2 = r * r;
  return (h2 < r2 && along > 0.0) ? step(along - sqrt(max(r2 - h2, 0.0)), dist) : 0.0;
}
`;

/**
 * The jobs. Attributes: `position.x` (spread across `uSpan`, a seed for the
 * ring), `aLife` and `aPhase` (the job's lifetime in days and where in it the
 * job starts), `aSel` (a seed), `aDir` (the unit direction it sits in: its
 * country's, or random for a ring job) and `aRing` (1 for a ring job).
 */
export const JOB_VERTEX_SHADER = /* glsl */ `
attribute float aLife;
attribute float aPhase;
attribute float aSel;
attribute vec3 aDir;
attribute float aRing;
uniform float uTime;
uniform float uPx;
uniform float uSize;
uniform float uSpeed;
uniform float uTintDays;
uniform float uTintSize;
uniform float uGlowDays;
uniform float uSpan;
uniform vec3 uCenter;
uniform float uRadius;
uniform float uSpin;
uniform float uTilt;
uniform float uShell;
uniform float uRingRadius;
uniform float uRingWidth;
uniform float uRingTilt;
uniform float uRingSpin;
uniform float uRiseDays;
varying float vGlow;
varying float vTint;
varying float vFade;
varying float vSub;
varying float vShade;
${PLACEMENT_GLSL}
float globeHash(float n) { return fract(sin(n) * 43758.5453123); }

void main() {
  // Days since the job was posted.
  float age = mod(aPhase * aLife + uTime * uSpeed, aLife);
  // Two seeds from the point's own values.
  float u = clamp(position.x / max(uSpan, 0.001) + 0.5, 0.0, 1.0);
  float v = globeHash(aPhase * 12.9898 + aSel * 78.233);

  // The job's country direction, spun about the globe's own axis, then leaned.
  vec3 surf = globeRotZ(globeRotY(aDir, uTime * uSpin), radians(uTilt));

  // Where a ring job goes: around the ring, with a width and a little vertical scatter, in a tilted plane.
  float angle = TAU * u + uTime * uRingSpin;
  float across = (2.0 * v - 1.0) * uRingWidth;
  float up = (2.0 * globeHash(aSel * 37.7 + v * 5.3) - 1.0) * uRingWidth * 0.25;
  float ringR = uRadius * (uRingRadius + across);
  vec3 ringOffset = globeRotZ(vec3(ringR * cos(angle), uRadius * up, ringR * sin(angle)), radians(uRingTilt));

  // A new ring job rises from its surface point to the ring, turning about the center so it never cuts through the globe.
  float rising = smoothstep(0.0, 1.0, clamp(age / max(uRiseDays, 0.001), 0.0, 1.0));
  float k = aRing * rising;
  float ringLen = max(length(ringOffset), 0.001);
  vec3 turned = mix(surf, ringOffset / ringLen, k);
  vec3 dir = turned / max(length(turned), 0.001);

  // A surface job sits a little off the sphere; a ring job's distance is its own (blended while it rises).
  float scatter = 1.0 + uShell * (2.0 * v - 1.0) * (1.0 - aRing);
  float len = mix(uRadius * scatter, ringLen, k);
  vec3 pos = uCenter + dir * len;

  // The globe hides what is behind it: the far hemisphere and the back of the ring.
  vShade = 1.0 - globeHides(pos, uCenter, uRadius * (1.0 - uShell) * 0.97);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;

  // A new job glows: strongest at birth, easing out over uGlowDays.
  float glowLen = max(uGlowDays, 0.001);
  float glowLeft = 1.0 - clamp(age / glowLen, 0.0, 1.0);
  vGlow = (1.0 - step(glowLen, age)) * glowLeft * glowLeft;

  // The amber tint of a young job: full at age 0, fading in a straight line, gone at uTintDays.
  vTint = 1.0 - clamp(age / max(uTintDays, 0.001), 0.0, 1.0);

  // Size in device px, 9 world units from the camera at uSize CSS px; capped at 28 CSS px.
  float coreSize = uSize * (1.0 + vGlow * 1.8) * (1.0 + vTint * uTintSize) * uPx * (9.0 / -mv.z);
  coreSize = min(coreSize, 28.0 * uPx);
  // Never drawn under one CSS pixel (uPx device pixels): a smaller point fades instead, as it does on a 1x screen.
  vSub = clamp(coreSize / uPx, 0.0, 1.0);
  gl_PointSize = max(coreSize, uPx);

  // Far points fade, and a job fades in when it is born and out at the end of its life.
  vFade = (0.4 + 0.6 * smoothstep(-24.0, -8.0, mv.z)) * smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(aLife - 1.5, aLife, age));
}
`;

export const JOB_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uDot;
uniform vec3 uJob;
uniform vec3 uAccent;
uniform float uAlpha;
uniform float uWeight;
uniform float uStack;
uniform float uTintAlpha;
varying float vGlow;
varying float vTint;
varying float vFade;
varying float vSub;
varying float vShade;
void main() {
  float d = length(gl_PointCoord - 0.5);
  // The edge softens with a new job's glow.
  float inner = mix(0.34, 0.02, vGlow * 0.85);
  float a = 1.0 - smoothstep(inner, 0.5, d);
  vec3 col = mix(mix(uDot, uJob, 0.55), uAccent, max(vGlow, vTint));
  // A point that stands for uWeight jobs is drawn as that many stacked on one spot (uStack times as many): brighter and more opaque.
  float alpha = 1.0 - pow(1.0 - a * uAlpha * vSub * vFade, uWeight * uStack);
  // A young job is more opaque the more tinted it is, and a new one glows.
  alpha = max(alpha, a * vTint * uTintAlpha * vFade);
  alpha = max(alpha, a * vGlow * 0.9 * vFade);
  gl_FragColor = vec4(col, alpha * vShade);
  #include <colorspace_fragment>
}
`;

/**
 * The land: a faint dot on every land point, placed by the same turn, lean,
 * center and radius as the globe's jobs. `position` holds the point's unit
 * direction.
 */
export const LAND_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uPx;
uniform vec3 uCenter;
uniform float uRadius;
uniform float uSpin;
uniform float uTilt;
uniform float uShell;
uniform float uLandSize;
varying float vShade;
${PLACEMENT_GLSL}
void main() {
  vec3 dir = globeRotZ(globeRotY(position, uTime * uSpin), radians(uTilt));
  vec3 pos = uCenter + dir * uRadius;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);

  // The globe hides the land behind it (the same test as for the jobs).
  vShade = 1.0 - globeHides(pos, uCenter, uRadius * (1.0 - uShell) * 0.97);

  // A fixed size in CSS pixels; under one pixel it fades instead.
  gl_PointSize = max(uLandSize, 1.0) * uPx;
  vShade *= clamp(uLandSize, 0.0, 1.0);
}
`;

export const LAND_FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uDot;
uniform float uLandAlpha;
varying float vShade;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float a = 1.0 - smoothstep(0.3, 0.5, d);
  gl_FragColor = vec4(uDot, a * uLandAlpha * vShade);
  #include <colorspace_fragment>
}
`;
