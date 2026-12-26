// The rings, the swell they carry, the way a crest breaks into dashes, and the colors are adapted
// from pixelfx (https://github.com/patch-gg/pixelfx). Its MIT license is in the LICENSE file next
// to this one.

import { HILLS, SEA, TAP_COUNT } from '../sea-shaders';

// From the deepest water to a white crest
const GOLD_RAMP = `
const vec3 RAMP[8] = vec3[8](
  vec3(0.118, 0.071, 0.024), vec3(0.290, 0.173, 0.031), vec3(0.525, 0.322, 0.047),
  vec3(0.769, 0.518, 0.071), vec3(0.941, 0.706, 0.141), vec3(1.0, 0.878, 0.4),
  vec3(1.0, 0.965, 0.769), vec3(1.0)
);`;

// Where the small picture of the water starts, and how large it is on the screen, in CSS pixels
const GRID = `
uniform vec2 gridStart;
uniform vec2 gridSize;`;

// The beam sends out a ring this often, and each one lives this long, in seconds. "rings" holds how
// large each one is, how strong, and a random number.
const RINGS = `
const int RING_COUNT = 4;
const float RING_PAUSE = 3.2;
const float RING_LIFE = 12.8;

// Fast at first, and then slower and slower
float easeOut(float part) {
  float left = 1.0 - part;
  return 1.0 - left * left * left;
}`;

/** Lays the water out on its small picture, where every pixel of the art is one pixel. */
export const PIXEL_WATER_VERTEX_SHADER = `${SEA}
${GRID}
${RINGS}
out vec2 spot;
flat out float foot;
flat out vec3 rings[RING_COUNT];

void main() {
  foot = getFoot();
  // The rings are the same for every pixel, so work them out here
  for (int i = 0; i < RING_COUNT; i++) {
    float age = mod(time, RING_PAUSE) + float(i) * RING_PAUSE;
    float power = pow(max(0.0, 1.0 - age / RING_LIFE), 1.2) * smoothstep(0.0, 0.5, age);
    power *= 0.72 + 0.2 * climb + 0.3 * energy;
    float radius = foot * 1.04 + 0.62 * easeOut(age / RING_LIFE);
    rings[i] = vec3(radius, power, mod(floor(time / RING_PAUSE) - float(i), 64.0));
  }

  vec2 corner = vec2(gl_VertexID % 2, gl_VertexID / 2);
  spot = getSeaCorner(corner);
  gl_Position = vec4((spot - gridStart) / gridSize * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Shows the small picture in its real size, with hard edges between its pixels. */
export const PIXEL_WATER_SHOW_SHADER = `${SEA}
${GRID}
in vec2 spot;
uniform sampler2D picture;
out vec4 color;

void main() {
  color = texelFetch(picture, ivec2(floor((spot - gridStart) / pixelSize)), 0);
}`;

/** Paints the water as pixel art, in eight colors. */
export const PIXEL_WATER_FRAGMENT_SHADER = `${SEA}
${HILLS}
${GOLD_RAMP}
${RINGS}
in vec2 spot;
flat in float foot;
flat in vec3 rings[RING_COUNT];
uniform vec3 taps[${TAP_COUNT}];
out vec4 color;

const float TAP_LIFE = 2.4;

vec2 toGround(vec2 p) {
  float horizon = getHorizon();
  float far = horizon / max(p.y + horizon, 0.004);
  return vec2(p.x * far, getDistance() * (far - 1.0));
}

// One ring. "here", "right" and "below" are the ways from its middle to this pixel, and to the ones
// beside and under it. It raises the step of the color, and adds to the slope of the water.
void addRing(
  float radius, float power, float seed, vec2 here, vec2 right, vec2 below,
  inout float level, inout float slope
) {
  float reach = length(here);
  float width = 0.018 + radius * 0.05;
  float from = (reach - radius) / width;
  if (abs(from) < 2.4) {
    // The side of the swell that faces the light, behind it on the left, is bright
    float side = dot(here, vec2(-0.55, 0.84)) / max(reach, 0.001);
    slope += power * exp(-from * from) * sin(from * 2.2) * side;
  }

  // The crest is one pixel wide: the ring passes between this pixel and the next one
  float next = length(right);
  float under = length(below);
  float low = min(reach, min(next, under));
  float high = max(reach, max(next, under));
  if (radius < low || radius >= high) {
    return;
  }
  // A weak crest breaks into dashes
  float angle = atan(here.y, here.x);
  float gaps = getHills(vec2(angle * 4.7 + seed * 13.1, seed)).x * 0.65;
  gaps += getHills(vec2(angle * 11.3 + seed * 7.7, seed + 3.0)).x * 0.35;
  if (gaps < 0.95 - power * 1.25) {
    return;
  }
  float lit = power * (here.y < 0.0 ? 1.0 : 0.7);
  level = max(level, lit > 0.7 ? 6.0 : lit > 0.36 ? 5.0 : 4.0);
}

void main() {
  vec2 p = (toPixel(spot) - center) / unit;
  float one = pixelSize / unit;

  float horizon = getHorizon();
  float down = p.y + horizon;
  // The sea fades out before the words
  float room = getRoom(p);
  if (down < 0.0) {
    // A little light over the horizon, behind the beam
    float haze = exp(down * 34.0 - p.x * p.x * 7.0) * (0.34 + 0.16 * climb);
    color = vec4(RAMP[2] * 0.6 * haze * room, 0.0);
    return;
  }

  vec2 here = toGround(p);
  vec2 right = toGround(p + vec2(one, 0.0));
  vec2 below = toGround(p + vec2(0.0, one));
  float away = length(here);
  float lamp = exp(-max(away - foot * 0.7, 0.0) * 2.6);

  float row = log(horizon / max(down, 0.004));
  // Dashes shrink only a little with the distance, or they would end up as dots
  vec2 place = vec2(p.x * 12.0 * exp(row * 0.3), row * 24.0);
  float wide = getHills(place + vec2(time * 0.08, time * 0.12)).x;
  float fine = getHills(place * vec2(2.2, 2.6) - vec2(time * 0.16, -time * 0.2)).x;
  float waves = wide * 0.55 + fine * 0.45;

  // Dark water that gets lighter near the beam
  float level = floor(lamp * 1.15 + (waves - 0.5) * 1.1 + 0.28);
  level = clamp(level, 0.0, 2.0);

  // Short dashes of light on the waves, more of them near the beam
  float shine = waves + lamp * 0.07 + 0.02 * climb + 0.04 * energy;
  if (shine > 0.86) {
    level = 4.0;
  } else if (shine > 0.79) {
    level = 3.0;
  }

  // The mirror image of the beam: denser dashes that sway from row to row
  float sway = (wide - 0.5) * 0.35 + sin(row * 26.0 + time * 0.5) * 0.06;
  float side = abs(p.x / foot + sway);
  float inside = step(side, 0.96) * step(-foot * 0.2, p.y);
  float mirror = inside * (fine * 0.7 + wide * 0.3 + 0.14 * smoothstep(0.55, 0.95, side));
  if (mirror > 0.83) {
    level = 5.0;
  } else if (mirror > 0.75) {
    level = 4.0;
  } else if (mirror > 0.66) {
    level = max(level, 3.0);
  }

  float slope = 0.0;
  float crest = 0.0;
  for (int i = 0; i < RING_COUNT; i++) {
    addRing(rings[i].x, rings[i].y, rings[i].z, here, right, below, crest, slope);
  }
  for (int i = 0; i < ${TAP_COUNT}; i++) {
    // Nobody touched the water here
    if (taps[i].z < 0.0) {
      continue;
    }
    vec2 tap = taps[i].xy / unit;
    vec2 fromTap = getWayFromTap(p, tap);
    vec2 toRight = getWayFromTap(p + vec2(one, 0.0), tap);
    vec2 toBelow = getWayFromTap(p + vec2(0.0, one), tap);
    for (int j = 0; j < 3; j++) {
      float age = taps[i].z - float(j) * 0.22;
      if (age <= 0.0 || age >= TAP_LIFE) {
        continue;
      }
      float power = pow(1.0 - age / TAP_LIFE, 1.4) * (1.1 - 0.2 * float(j));
      float radius = 0.006 + 0.125 * easeOut(age / TAP_LIFE);
      float seed = float(i * 3 + j) + 70.0;
      addRing(radius, power, seed, fromTap, toRight, toBelow, crest, slope);
    }
  }
  if (slope > 0.42) {
    level = max(level, 3.0);
  } else if (slope > 0.16) {
    level = max(level, 2.0);
  } else if (slope < -0.2) {
    level = min(level, 1.0);
  }
  level = max(level, crest);
  // The far water fades out into the sky, and the light behind the beam shines through it
  color = vec4(RAMP[int(level)] * 0.92, 0.95) * smoothstep(0.0, 0.13, down);
  float haze = exp(-down * 34.0 - p.x * p.x * 7.0) * (0.34 + 0.16 * climb);
  color.rgb += RAMP[2] * 0.6 * haze;
  color *= room;
}`;

/** Paints a drop as a square pixel in one of the colors. */
export const PIXEL_POINT_FRAGMENT_SHADER = `#version 300 es
precision highp float;
${GOLD_RAMP}
in vec3 light;
in float softness;
out vec4 color;

void main() {
  float bright = max(light.r, max(light.g, light.b)) * softness / 1.45;
  if (bright < 0.16) {
    discard;
  }
  color = vec4(RAMP[bright > 0.8 ? 7 : bright > 0.5 ? 6 : bright > 0.3 ? 5 : 4], 0.0);
}`;
