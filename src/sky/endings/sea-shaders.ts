import { SHARED } from '../shaders';

/** The water shows this many taps at most. */
export const TAP_COUNT = 5;

// Lengths are parts of "unit". The sea is flat and reaches to the horizon. A place on it is
// "ground": how far it is to the right of the foot of the beam, and how far behind it.
/** What all parts of the sea know. */
export const SEA = `${SHARED}
uniform float beamWidth;
uniform float pixelRatio;
// How large a pixel of the pixel art is, in CSS pixels
uniform float pixelSize;

// Half the width of the beam where it meets the water. The beam gets wider on its way down.
float getFoot() {
  return (beamWidth * 1.08 + 0.05 * (center.y - feetY)) / unit;
}

// How far the horizon is above the foot of the beam, and how far the foot is from the visitor.
// One divided by the other is how flat a circle on the water looks. On phones the beam is wide
// for the size of the sea, so there both grow, or the front of the rings would come too close.
float getHorizon() {
  return 0.2 * max(1.0, getFoot() / 0.25);
}

float getDistance() {
  return getHorizon() * 3.4;
}

// The way from a tap to a place on the screen, measured on the water. Every tap is seen from right
// in front of it. The true perspective would make rings at the sides look turned.
vec2 getWayFromTap(vec2 p, vec2 tap) {
  const float FLATTEST = 9.0;
  float far = getHorizon() / max(tap.y + getHorizon(), 0.004);
  float flatness = min(getDistance() / getHorizon() * far, FLATTEST);
  return (p - tap) * far * vec2(1.0, -flatness);
}

// The corners of the box that the sea is painted in
vec2 getSeaCorner(vec2 corner) {
  return center + unit * mix(vec2(-1.0, -getHorizon() - 0.09), vec2(1.2, 0.36), corner);
}

vec4 toClip(vec2 spot) {
  vec2 place = spot / size * 2.0 - 1.0;
  return vec4(place.x, -place.y, 0.0, 1.0);
}

// The pixels of the pixel art start here, on a whole pixel of the canvas
vec2 getOrigin() {
  return floor(center * pixelRatio) / pixelRatio;
}

// The middle of the pixel at a place
vec2 toPixel(vec2 spot) {
  return (floor((spot - getOrigin()) / pixelSize) + 0.5) * pixelSize + getOrigin();
}

// The sea gets lost in mist on every side, and it is gone where the screen ends. It fades earlier
// on the left of wide screens, where the text is. Below, it ends before the next words begin.
float getRoom(vec2 p) {
  bool isWide = size.x >= 1024.0;
  float leftEnd = min(center.x / unit, isWide ? 0.66 : 0.98);
  float rightEnd = min((size.x - center.x) / unit, 1.15);
  // The front corners are round, or the sea would look like a box
  float down = clamp(p.y / 0.35, 0.0, 1.0);
  float roundness = 1.0 - 0.35 * down * down;
  leftEnd *= roundness;
  rightEnd *= roundness;
  float left = smoothstep(-leftEnd, -leftEnd * (isWide ? 0.3 : 0.55), p.x);
  float right = 1.0 - smoothstep(rightEnd * 0.55, rightEnd, p.x);
  return left * right * (1.0 - smoothstep(0.13, 0.35, p.y));
}`;

/** Soft random hills for the waves. */
export const HILLS = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Soft random hills: the height from 0 to 1, and then how steep they are across and away
vec3 getHills(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * (3.0 - 2.0 * f);
  vec2 steep = 6.0 * f * (1.0 - f);
  float a = hash(i);
  float b = hash(i + vec2(1, 0)) - a;
  float c = hash(i + vec2(0, 1)) - a;
  float d = hash(i + 1.0) - a - b - c;
  return vec3(a + b * u.x + c * u.y + d * u.x * u.y, steep * (vec2(b, c) + d * u.yx));
}`;

/** Places a box around the sea, from a little above the horizon. */
export const SEA_VERTEX_SHADER = `${SEA}
out vec2 spot;

void main() {
  vec2 corner = vec2(gl_VertexID % 2, gl_VertexID / 2);
  spot = getSeaCorner(corner);
  gl_Position = toClip(spot);
}`;

/** Throws drops up from the place of a tap. */
export const SPLASH_VERTEX_SHADER = `${SEA}
uniform vec3 tap;
out vec3 light;
out float softness;

const vec3 CREST = vec3(1.0, 0.74, 0.36);
const vec3 SPARK = vec3(1.0, 0.9, 0.68);

float random(float seed) {
  return fract(sin(float(gl_VertexID) * 12.9898 + seed * 78.233) * 43758.5453);
}

void main() {
  // Things that are farther away on the water look smaller
  float nearness = max((tap.y / unit + getHorizon()) / getHorizon(), 0.1);
  float life = tap.z / mix(0.5, 1.15, random(1.0));
  float angle = random(2.0) * 6.2831853;
  float reach = life * (0.02 + 0.06 * random(3.0));
  float jump = 4.0 * life * (1.0 - life) * (0.03 + 0.1 * random(4.0));
  vec2 place = vec2(cos(angle) * reach, sin(angle) * reach / 3.4 - jump) * nearness;
  float isAlive = step(life, 1.0);
  light = mix(CREST, SPARK, random(5.0)) * isAlive * smoothstep(0.0, 0.15, life);
  light *= 1.0 - life * 0.7;
  softness = 1.4;
  gl_PointSize = pixelSize * pixelRatio;
  gl_Position = toClip(toPixel(center + tap.xy + place * unit));
}`;
