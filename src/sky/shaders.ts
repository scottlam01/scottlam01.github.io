// Every shader counts from the top left corner in CSS pixels. "center" is the middle of the galaxy,
// "unit" is half its width, and "feetY" is where the character above it ends. "climb" goes from 0
// at the first project to 1 at the last. "pass" is how many screens the section still has to go
// before it stands still (below 0), or has gone since. "energy" is how much
// the visitor scrolls now, from 0 to 1.
export const SHARED = `#version 300 es
precision highp float;
uniform vec2 size;
uniform vec2 center;
uniform float feetY;
uniform float unit;
uniform float time;
uniform float climb;
uniform float pass;
uniform float energy;`;

/** How many columns and rows of small squares bend the gas. */
export const GAS_GRID = { columns: 40, rows: 24 };

/**
 * Bends the gas with slow noise, so that it drifts. Only the corners of small squares work out the
 * noise, because working it out for every pixel is too slow for weak graphics cards.
 */
export const GAS_VERTEX_SHADER = `${SHARED}
out vec2 spot;
out vec2 bent;

const ivec2 GRID = ivec2(${GAS_GRID.columns}, ${GAS_GRID.rows});
// Two triangles make one square
const ivec2 CORNERS[6] = ivec2[6](
  ivec2(0, 0), ivec2(1, 0), ivec2(0, 1), ivec2(0, 1), ivec2(1, 0), ivec2(1, 1)
);

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

vec2 direction(vec2 p) {
  float angle = hash(p) * 6.2831853;
  return vec2(cos(angle), sin(angle));
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float top = mix(dot(direction(i), f), dot(direction(i + vec2(1, 0)), f - vec2(1, 0)), u.x);
  float bottom = mix(
    dot(direction(i + vec2(0, 1)), f - vec2(0, 1)),
    dot(direction(i + 1.0), f - 1.0),
    u.x
  );
  return 1.5 * mix(top, bottom, u.y);
}

void main() {
  int square = gl_VertexID / 6;
  ivec2 cell = ivec2(square % GRID.x, square / GRID.x) + CORNERS[gl_VertexID % 6];
  vec2 part = vec2(cell) / vec2(GRID);
  spot = part * size;
  gl_Position = vec4(part.x * 2.0 - 1.0, 1.0 - part.y * 2.0, 0.0, 1.0);

  // The noise moves down along with the gas
  vec2 k = (spot - vec2(0.0, (climb * 1.4 + pass * 1.2) * size.y)) / 210.0;
  float t = time * 0.11;
  vec2 wide = vec2(noise(k + vec2(t, 3.0)), noise(k + vec2(7.0, -t)));
  vec2 fine = k * 2.3 + wide * 1.4;
  vec2 small = vec2(noise(fine - t), noise(fine + vec2(9.0, t)));
  bent = spot + wide * 26.0 + small * 13.0;
}`;

/** Paints the gas: three tall pictures that move down at their own speeds, and catch light. */
export const GAS_FRAGMENT_SHADER = `${SHARED}
in vec2 spot;
in vec2 bent;
uniform sampler2D far;
uniform sampler2D gold;
uniform sampler2D near;
uniform vec3 farPlace;
uniform vec3 goldPlace;
uniform vec3 nearPlace;
uniform vec3 pictureWidth;
uniform float beamWidth;
out vec4 color;

// "place" is how many screens tall the picture is, how many of them are above the screen, and how
// far the mouse moves it sideways
vec4 getLayer(sampler2D picture, vec2 spot, vec3 place) {
  return texture(picture, vec2(spot.x + place.z, (spot.y + place.y) / place.x));
}

void main() {
  float x = max(0.0, bent.x * pictureWidth.x + pictureWidth.y);
  vec2 place = vec2(pow(x, pictureWidth.z), bent.y / size.y);
  vec3 gas = getLayer(far, place, farPlace).rgb;
  vec4 goldGas = getLayer(gold, place, goldPlace);
  gas = gas * (1.0 - goldGas.a) + goldGas.rgb;
  vec4 nearGas = getLayer(near, place, nearPlace);
  gas = gas * (1.0 - nearGas.a) + nearGas.rgb;

  // Lift the dark parts, so that the gas fills the whole screen
  gas = pow(gas, vec3(0.86));
  // Lifting them makes the colors paler, so make up for it
  float gray = dot(gas, vec3(0.3, 0.6, 0.1));
  gas = max(vec3(0.0), mix(vec3(gray), gas, 1.25));

  // The galaxy and the beam light up the gas around them
  vec2 away = (spot - center) / unit;
  float galaxy = exp(-dot(away, away * vec2(2.2, 3.4)));
  float across = (spot.x - center.x) / (beamWidth * 2.2);
  float beam = exp(-across * across) * smoothstep(0.25, -0.1, away.y);
  gas *= 0.74 + galaxy * 0.22 + beam * 0.18;

  // Hold back the brightest gas, so that it never looks like a lamp behind the character
  float peak = max(gas.r, max(gas.g, gas.b));
  color = vec4(gas / (1.0 + 1.2 * max(0.0, peak - 0.4)), 1.0);
}`;

/** Places a box around the beam, from the top of the screen to the galaxy. */
export const BEAM_VERTEX_SHADER = `${SHARED}
in vec2 corner;
uniform float beamWidth;
out vec2 spot;

void main() {
  float bottom = center.y + beamWidth * 0.5;
  spot = vec2(center.x + (corner.x * 2.0 - 1.0) * beamWidth * 1.8, corner.y * bottom);
  vec2 place = spot / size * 2.0 - 1.0;
  gl_Position = vec4(place.x, -place.y, 0.0, 1.0);
}`;

/** Paints the beam: a wide column of climbing streaks that the character fits inside. */
export const BEAM_FRAGMENT_SHADER = `${SHARED}
in vec2 spot;
uniform float beamWidth;
uniform sampler2D noisePicture;
uniform sampler2D shadow;
uniform vec2 characterSize;
uniform vec3 footShape;
uniform float beamTop;
out vec4 color;

// How much of the beam is missing below the character. Farther down it fills up again, and the
// sides of the shadow get softer.
float getShadow() {
  vec2 place = (spot - vec2(center.x, feetY)) / characterSize + vec2(0.5, 1.0);
  float spread = 0.012 + 0.06 * clamp(place.y - 0.4, 0.0, 1.5);
  // Most of the beam is above him or beside him
  if (place.y <= 0.0 || abs(place.x - 0.5) > 0.5 + 2.0 * spread) {
    return 0.0;
  }
  float total = 0.0;
  for (int i = -2; i <= 2; i++) {
    float x = place.x + float(i) * spread;
    vec2 column = texture(shadow, vec2(x, 0.5)).rg;
    float below = place.y - column.r;
    float isUnder = step(abs(x - 0.5), 0.5) * smoothstep(0.0, 0.05, below);
    total += isUnder * column.g * exp(-max(below, 0.0) * 1.1);
  }
  return total / 5.0 * 0.85;
}

void main() {
  float up = (feetY - spot.y) / beamWidth;
  // A little narrower toward the top
  float across = (spot.x - center.x) / (beamWidth * (1.08 - 0.05 * up));
  float side = abs(across);

  // The foot of the beam is round, like a spotlight on the galaxy
  float foot = (spot.y - center.y) / beamWidth / footShape.x;
  float roundness = sqrt(max(0.0, 1.0 - min(side * side, 1.0)));
  float ground = 1.0 - smoothstep(roundness - footShape.y, roundness + 0.15, foot);

  float wide = texture(noisePicture, vec2(across * 0.22, up * 0.05 + time * 0.022)).r;
  float fine = texture(noisePicture, vec2(across * 0.9 + 0.4, up * 0.07 + time * 0.045)).r;
  // beam.ts does the same sum for the light on the character
  float streaks = smoothstep(0.3, 0.8, wide * 0.45 + fine * 0.55);

  // Fuller toward the sides, like a glass tube, with a soft glow outside
  float inside = 1.0 - smoothstep(0.86, 1.04, side);
  float rim = exp(-pow((side - 0.92) / 0.09, 2.0));
  float glow = exp(-pow(max(side - 0.9, 0.0) / 0.28, 2.0)) * 0.16;
  float breath = 0.95 + 0.05 * sin(time * 1.3);

  vec3 light = vec3(0.5, 0.3, 0.95) * inside * (0.16 + 0.5 * streaks);
  light += vec3(1.0, 0.76, 0.42) * inside * streaks * streaks * 0.42 * (1.0 - side * 0.6);
  light += vec3(0.8, 0.58, 1.0) * rim * (0.2 + 0.4 * streaks);
  light += vec3(0.45, 0.22, 0.95) * glow;
  // Before the projects fill the screen, the beam starts softly at their top
  float start = smoothstep(beamTop - 40.0, beamTop + 220.0, spot.y);
  light *= mix(1.0, start, clamp(beamTop / 200.0, 0.0, 1.0));
  color = vec4(light * ground * breath * 0.8 * (1.0 - getShadow()), 0.0);
}`;

/** Places the loose stars and the sparks. stars.ts explains their four numbers. */
export const LOOSE_VERTEX_SHADER = `${SHARED}
in vec4 star;
uniform float pixelRatio;
uniform float beamWidth;
uniform float beamTop;
out vec3 light;
out float softness;

void main() {
  float kind = star.z;
  float chance = star.w;
  vec2 place;
  float starSize;
  if (kind < 3.0) {
    // The near stars fall past faster
    float speed = kind < 0.5 ? 0.35 : kind < 1.5 ? 0.8 : 1.9;
    place = vec2(star.x, fract(star.y + climb * speed + pass * (1.1 + speed * 0.3))) * size;
    starSize = kind < 0.5 ? 1.5 : kind < 1.5 ? 2.1 : 3.2;
    starSize *= 0.6 + 0.9 * chance * chance * chance;
    float twinkle = 0.75 + 0.25 * sin(time * (0.6 + chance * 2.0) + chance * 50.0);
    light = mix(vec3(0.72, 0.62, 1.0), vec3(1.0, 0.86, 0.6), step(0.62, chance));
    light *= (0.35 + 0.65 * fract(chance * 17.0)) * twinkle;
  } else {
    // A spark rises in the beam
    float life = fract(star.y + time * (0.05 + 0.07 * chance));
    float sway = 0.05 * sin(time + chance * 30.0);
    place = center + vec2(((star.x * 2.0 - 1.0) * 0.85 + sway) * beamWidth, -life * center.y);
    starSize = (1.6 + 2.4 * fract(chance * 13.0)) * (1.0 - life * 0.5);
    light = mix(vec3(1.0, 0.8, 0.45), vec3(0.75, 0.55, 1.0), life) * sin(3.14 * life) * 1.1;
    light *= smoothstep(beamTop - 40.0, beamTop + 60.0, place.y + 60.0);
  }
  softness = 1.5;
  gl_PointSize = starSize * pixelRatio;
  place = place / size * 2.0 - 1.0;
  gl_Position = vec4(place.x, -place.y, 0.0, 1.0);
}`;

/** Paints one point as a round, soft light. */
export const POINT_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 light;
in float softness;
out vec4 color;

void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float distance = dot(p, p);
  if (distance > 1.0) {
    discard;
  }
  color = vec4(light * pow(1.0 - distance, softness), 0.0);
}`;
