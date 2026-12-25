import { SHARED } from '../shaders';

/** How many arms the galaxy has. Every second one is thinner and fainter. */
const ARM_COUNT = 4;

/** The spiral is drawn in two halves: the one behind the beam, and the one in front of it. */
export const HALVES = { back: 0, front: 1 };

/**
 * The way of an arm. "way" goes from 0 at the rim of the disc to 1 at the top of the funnel. The
 * arm turns inward on the flat disc, bends up, and climbs around the beam.
 */
export const ARM_PATH = `${SHARED}
uniform float beamWidth;
uniform float pixelRatio;
uniform highp int shownHalf;

const float TURN = 6.2831853;
// How flat the disc looks from the eye, and the rings at the height of the character
const float DISC_FLATNESS = 0.32;
const float TOP_FLATNESS = 0.13;
const float DISC_LEAN = 0.07;

// How high the funnel reaches. At the first project it lies low on the ground, and only at the last
// one it gets up to the character.
float getTop() {
  return mix(beamWidth * 0.25, (center.y - feetY) * 1.5, pow(climb, 1.25));
}

// How far the stars have moved along the arms. Scrolling pulls them up.
float getFlow() {
  return time * 0.016 + climb * 0.55 + pass * 0.2;
}

// x: the distance from the middle, y: the height above the disc
vec2 getProfile(float way) {
  float rising = clamp((way - 0.3) / 0.7, 0.0, 1.0);
  float height = pow(rising, 1.45);
  // The funnel gets narrower toward the top, and tighter from project to project
  float throat = beamWidth * (1.18 + 0.62 * pow(1.0 - height, 1.5));
  float inward = pow(max(0.0, 1.0 - way / 0.5), 1.7);
  return vec2(throat + (unit * 0.86 - throat) * inward, height * getTop());
}

float getAngle(float way, float arm) {
  float distance = getProfile(way).x;
  float onDisc = 1.9 * log(unit * 0.86 / distance);
  float turns = mix(0.35, 1.3, climb) * pow(max(0.0, (way - 0.3) / 0.7), 1.2);
  // Turning this way makes the ribbons climb, like the stripes of a barber pole
  return arm * TURN / ${ARM_COUNT}.0 + onDisc + turns * TURN - time * 0.07 - climb * 2.6;
}

// x: to the right, y: up, z: toward the visitor
vec3 getPlace(float way, float angle) {
  vec2 profile = getProfile(way);
  return vec3(cos(angle) * profile.x, profile.y, sin(angle) * profile.x);
}

// How flat the ring at this height looks. The higher it is, the closer it is to the eye.
float getFlatness(float height) {
  float part = clamp(height / (center.y - feetY), 0.0, 1.0);
  return mix(DISC_FLATNESS, TOP_FLATNESS, part);
}

// The direction across the arm. It lies on the funnel, at a right angle to the arm.
vec3 getAcross(float way, float arm) {
  const float STEP = 0.004;
  float angle = getAngle(way, arm);
  vec3 here = getPlace(way, angle);
  vec3 along = getPlace(way + STEP, getAngle(way + STEP, arm)) - here;
  vec3 inward = getPlace(way + STEP, angle) - here;
  vec3 around = vec3(-sin(angle), 0.0, cos(angle));
  return normalize(cross(cross(inward, around), along));
}

// Wide on the disc and narrow at the top
float getWidth(float way, float arm) {
  float wide = mix(unit * 0.14, beamWidth * 0.3, smoothstep(0.05, 0.5, way));
  float share = mod(arm, 2.0) < 0.5 ? 1.0 : 0.4;
  return wide * share * mix(1.0, 0.4, smoothstep(0.7, 1.0, way)) * (1.0 + 0.4 * energy);
}

// Things near the visitor are larger
float getNearness(vec3 place) {
  return 1.0 + 0.3 * place.z / unit;
}

// Seen from a little above. The disc leans to one side, but the funnel stands as straight as the
// beam, so that the stars climb equally close to it on both sides.
vec2 toScreen(vec3 place) {
  float x = place.x * getNearness(place);
  float lean = DISC_LEAN * (1.0 - smoothstep(0.0, beamWidth, place.y));
  return center + vec2(x, x * lean + place.z * getFlatness(place.y) - place.y);
}

vec4 toClip(vec2 spot) {
  vec2 part = spot / size * 2.0 - 1.0;
  return vec4(part.x, -part.y, 0.0, 1.0);
}

// Fades at both ends, and before the words that come below
float getFade(float way, vec2 spot) {
  float ends = smoothstep(0.0, 0.2, way) * (1.0 - smoothstep(0.84, 1.0, way));
  return ends * (1.0 - smoothstep(0.2, 0.33, (spot.y - center.y) / unit));
}

// How much of a place belongs to the half that is drawn now. Both halves overlap a little at the
// sides, so that no line shows between them.
float getShare(float angle) {
  float front = smoothstep(-0.15, 0.15, sin(angle));
  return shownHalf == 1 ? front : 1.0 - front;
}`;
