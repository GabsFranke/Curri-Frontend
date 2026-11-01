/**
 * GLSL every scene of the hero field lab is compiled after (see `types.ts`).
 * Development only.
 */
export const LAB_GLSL_HEADER = /* glsl */ `
#define PI 3.141592653589793
#define TAU 6.283185307179586

struct SceneInput {
  float age;     // days since the job was posted: 0 to life
  float life;    // the point's lifetime in days (at most 60)
  float t;       // 0 to 1 through the ages on the age curve: 0 just posted, 1 at 60 days
  float x;       // the point's x in world units, across the built span (the river's lateral position)
  float span;    // the built span's width in world units
  float u;       // 0 to 1, the point's x over the span: its own seed
  float v;       // 0 to 1, a second seed
  float sel;     // 0 to 1, a third seed (it also picks the points that flash and fall)
  float time;    // seconds since load
  float elapsed; // simulated days since load (time x speed)
  float day;     // days before load the job was posted (age - elapsed, floored); negative if posted during playback
  float week;    // about 1 for a job posted on a weekday, low for one posted on a weekend (the board's weekly rhythm)
  float hist;    // jobs posted the same day as this one, over the busiest day's count: 0 to 1
};

float lab_hash(float n) { return fract(sin(n) * 43758.5453123); }

// The age curve at any age in days, with the live "Age curve scale" (uDepthDays, declared before this header):
// 0 at age 0, 1 at 60 days, stretching the newest days. SceneInput.t is this at the point's own age.
float lab_ageCurve(float age) { return (1.0 - exp(-age / uDepthDays)) / (1.0 - exp(-60.0 / uDepthDays)); }

vec3 lab_rotX(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
}

vec3 lab_rotY(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
}

vec3 lab_rotZ(vec3 p, float a) {
  float c = cos(a);
  float s = sin(a);
  return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
}
`;
