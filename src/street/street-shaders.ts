import { CAR_COUNT } from './cars';
import { PERSON_COUNT, PERSON_REACH, PERSON_WIDTH } from './people';

/** How many columns and rows of tiles cover the canvas in the second shader. */
export const SHOW_GRID = { columns: 12, rows: 10 };

/** Covers the whole canvas. */
export const FULL_VERTEX_SHADER = `#version 300 es
void main() {
  vec2 corner = vec2(gl_VertexID % 2, gl_VertexID / 2);
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

// Both shaders count in pixels of the street, from the middle to the right, and down from the row
// where the shops stand. "camera" is how far the mouse moves the eye sideways. Things move more
// the further they are behind him, and the ground at his feet stands still.
const SHARED = `#version 300 es
precision highp float;
precision highp int;
uniform float time;
uniform float camera;
// How far below the horizon the shops stand, and his feet
uniform float wallScale;
uniform float feetScale;
uniform sampler2D glow;
// For each car: the place of the wheels, the direction, and the row of the drawing
const int CAR_COUNT = ${CAR_COUNT};
uniform vec4 cars[CAR_COUNT];
// The lights of a car are this far from its middle, and this far above the road
const float CAR_LIGHT = 86.0;
const float CAR_LIGHT_HEIGHT = 33.0;
// Farther away than this, the light of a car is too weak to see
const vec2 CAR_LIGHT_REACH = vec2(CAR_LIGHT + 420.0, 130.0);
const vec3 HEADLIGHT = vec3(1.0, 0.86, 0.6);
const vec3 TAIL_LIGHT = vec3(1.0, 0.12, 0.16);

// The picture of the shops: how wide it is, and the row where they stand
const float SHOPS_WIDTH = 1080.0;
const float SHOPS_FOOT = 290.0;
// The glow has more rows above and below the shops
const float GLOW_ABOVE = 96.0;
const float GLOW_HEIGHT = 508.0;
// Where two drops of rain meet they add up to this much
const float FULL_RAIN = 1.1;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float getWallX(float x) {
  return x + camera * (1.0 - wallScale / feetScale) + SHOPS_WIDTH * 0.5;
}

// The soft light around the signs and the windows
vec3 getGlow(float wallX, float y) {
  float row = (y + SHOPS_FOOT + GLOW_ABOVE) / GLOW_HEIGHT;
  float inside = smoothstep(0.0, 0.1, row) * (1.0 - smoothstep(0.9, 1.0, row));
  return texture(glow, vec2(wallX / SHOPS_WIDTH, row)).rgb * inside;
}`;

/**
 * Paints the pixel art, one pixel at a time: the towers, the shops, and the wet ground that mirrors
 * them. The sky stays clear. The rain goes into a picture of its own.
 */
export const STREET_FRAGMENT_SHADER = `${SHARED}
uniform ivec2 origin;
// Seconds since he landed
uniform float age;
// How many pixels of the street fit in one of his
uniform float characterScale;
uniform sampler2D shops;
uniform sampler2D shopsLight;
uniform sampler2D towersFar;
uniform sampler2D towersNear;
uniform sampler2D lamp;
uniform ivec2 lampPlace;
uniform sampler2D carPictures;
// How far the wheels of each car have turned
uniform float carTurns[CAR_COUNT];
// How far the towers sink on low screens, the near ones and the far ones
uniform vec2 towerSink;
// The rows where the sidewalk starts to break up, and where nothing is left of it
uniform vec2 breakUp;
layout(location = 0) out vec4 color;
layout(location = 1) out float rain;

const vec3 AMBIENT = vec3(0.3, 0.24, 0.43);
const vec3 HAZE = vec3(0.32, 0.16, 0.5);
const vec3 LAMP_LIGHT = vec3(0.62, 0.42, 1.0);

// Rows of his pixels below the shops: the road, the curb on this side, and the sidewalk
const float ROAD_TOP = 4.0;
const float CURB_TOP = 16.0;
const float SIDEWALK_TOP = 18.0;

// How far away the ground is one row below the horizon, in his pixels at his feet. The sizes of
// the bricks are in the same pixels.
const float DEPTH = 17000.0;
const vec2 BRICK = vec2(17.0, 11.0);

float getNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * (3.0 - 2.0 * f);
  float top = mix(hash(i), hash(i + vec2(1, 0)), u.x);
  float bottom = mix(hash(i + vec2(0, 1)), hash(i + 1.0), u.x);
  return mix(top, bottom, u.y);
}

ivec2 wrap(float x, float y, ivec2 pictureSize) {
  return ivec2(int(mod(floor(x), float(pictureSize.x))), int(floor(y)));
}

// Every sign breathes slowly at its own pace
float getBreath(float wallX) {
  float sign = floor(wallX / 60.0);
  return 0.94 + 0.06 * sin(time * (0.7 + hash(vec2(sign, 4.0))) + sign * 2.4);
}

vec4 getShops(float wallX, float y) {
  float row = y + SHOPS_FOOT;
  if (row < 0.0) {
    return vec4(0);
  }
  ivec2 spot = wrap(wallX, row, textureSize(shops, 0));
  vec4 art = texelFetch(shops, spot, 0);
  float isLit = texelFetch(shopsLight, spot, 0).r * getBreath(wallX);
  vec3 around = AMBIENT + getGlow(wallX, y) * 0.95;
  return vec4(art.rgb * mix(around, vec3(1.12), isLit), art.a);
}

// Only the light of the shops, for the wet ground
vec3 getShopLight(float wallX, float y) {
  float row = y + SHOPS_FOOT;
  if (row < 0.0) {
    return vec3(0);
  }
  ivec2 spot = wrap(wallX, row, textureSize(shops, 0));
  float isLit = texelFetch(shopsLight, spot, 0).r;
  return texelFetch(shops, spot, 0).rgb * (0.16 + isLit * getBreath(wallX));
}

vec4 getTowers(sampler2D picture, vec2 p, float distanceScale, float foot, float mist) {
  float x = p.x + round(camera * distanceScale);
  ivec2 pictureSize = textureSize(picture, 0);
  float row = p.y + foot + float(pictureSize.y);
  if (row < 0.0 || row >= float(pictureSize.y)) {
    return vec4(0);
  }
  vec4 art = texelFetch(picture, wrap(x + float(pictureSize.x / 2), row, pictureSize), 0);
  // A few windows dim and light up again, very slowly
  float window = hash(floor(vec2(x, row) / 5.0));
  float isBright = smoothstep(0.35, 0.6, max(art.r, max(art.g, art.b)));
  art.rgb *= 1.0 - isBright * 0.5 * smoothstep(0.7, 1.0, sin(time * 0.35 + window * 44.0));
  float low = smoothstep(-300.0, -60.0, p.y);
  art.rgb = mix(art.rgb, HAZE, mist * (0.35 + 0.65 * low));
  return art;
}

// The gaps between the bricks are 0, and the bricks are 0.8 to 1.2
float getBricks(float groundX, float below) {
  float depth = DEPTH / below;
  float row = floor(depth / BRICK.y);
  // The next pixel row may already be on another brick
  if (floor(DEPTH / (below + 1.0 / characterScale) / BRICK.y) != row) {
    return 0.0;
  }
  float across = groundX / BRICK.x + (mod(row, 2.0) == 0.0 ? 0.25 : 0.75);
  float gap = feetScale / below / BRICK.x / characterScale / characterScale;
  float brick = floor(across);
  return across - brick < gap ? 0.0 : 0.8 + 0.4 * hash(vec2(brick, row));
}

// Below the stage the sidewalk breaks up, brick by brick and with crumbs, and the galaxy of the
// next section shows through
bool isBroken(vec2 p) {
  if (p.y < breakUp.x - 30.0) {
    return false;
  }
  float scale = (p.y + 0.5 + wallScale) / feetScale;
  float groundX = (p.x + camera * (1.0 - scale)) / scale / characterScale;
  float row = floor(DEPTH / (p.y + 0.5 + wallScale) * characterScale / BRICK.y);
  float brick = floor(groundX / BRICK.x * 2.0 + (mod(row, 2.0) == 0.0 ? 0.5 : 1.5));
  float order = 0.76 * hash(vec2(brick, row + 40.0)) + 0.24 * hash(floor(p / 4.0) + 11.0);
  float part = (p.y - breakUp.x) / (breakUp.y - breakUp.x - 8.0);
  return order < part * 1.05 - 0.03;
}

// Drops of rain send out small rings. Each square of the ground gets one again and again.
float getRings(vec2 ground) {
  const float SQUARE = 21.0;
  vec2 square = floor(ground / SQUARE);
  float seed = hash(square + 31.0);
  float turn = time * (0.6 + 0.5 * seed) + seed * 17.0;
  float age = fract(turn);
  vec2 drop = 0.3 + 0.4 * vec2(hash(square + floor(turn)), hash(square - floor(turn)));
  float away = length((ground / SQUARE - square - drop) * SQUARE);
  float ring = 1.0 - smoothstep(0.5, 1.5, abs(away - age * 7.0));
  return ring * (1.0 - age) * (1.0 - age);
}

// His landing sends one small ring through the water around his feet
float getSplash(vec2 ground) {
  vec2 feet = vec2(0.0, DEPTH * characterScale / feetScale);
  float away = length(ground - feet);
  float ring = 1.0 - smoothstep(0.5, 3.0, abs(away - 12.0 - age * 45.0));
  return ring * max(0.0, 1.0 - age * 2.0);
}

vec3 getCarLight(float x) {
  return vec3(0.62, 0.54, 0.8) + getGlow(getWallX(x), -45.0) * 0.5;
}

// The color of a car at a place, measured from the middle of its wheels on the road. "x" is where
// the light on it comes from. Only the pixels of the car look it up.
vec4 getCar(int i, vec2 place, float x) {
  const vec2 FRAME = vec2(192.0, 96.0);
  // The drawings face left
  float side = cars[i].z < 0.0 ? place.x : -place.x - 1.0;
  vec2 pixel = vec2(side + FRAME.x * 0.5, place.y + FRAME.y);
  if (any(lessThan(pixel, vec2(0))) || any(greaterThanEqual(pixel, FRAME))) {
    return vec4(0);
  }
  // The hubs turn. Both wheels of a car are at the same height.
  bool isHatchback = cars[i].w == 0.0;
  vec2 wheels = isHatchback ? vec2(40, 152) : vec2(47, 146);
  vec2 hub = vec2(pixel.x < FRAME.x * 0.5 ? wheels.x : wheels.y, isHatchback ? 80 : 81);
  vec2 spoke = pixel - hub;
  if (dot(spoke, spoke) < 100.0) {
    float turn = carTurns[i];
    pixel = hub + round(mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * spoke);
  }
  vec4 art = texelFetch(carPictures, ivec2(pixel.x, pixel.y + cars[i].w * FRAME.y), 0);
  // The headlights and the sign on the taxi are the only pale yellow, and the tail lights the
  // only red
  bool isLit = min(art.r, art.g) > 0.8 || art.r - art.g > 0.3;
  return vec4(art.rgb * (isLit ? vec3(1.6) : getCarLight(x)), art.a);
}

// Puts the shadows of the cars, their lights and their reflections on the ground
vec3 addCars(vec3 shown, vec2 p, vec3 stone, float wet, float wave) {
  for (int i = 0; i < CAR_COUNT; i++) {
    vec2 place = p - cars[i].xy;
    if (abs(place.x) > 330.0) {
      continue;
    }
    vec2 shade = place / vec2(84.0, 5.0);
    shown *= 0.3 + 0.7 * smoothstep(0.6, 1.3, length(shade));

    float ahead = place.x * cars[i].z - CAR_LIGHT;
    float beamWidth = 5.0 + max(ahead, 0.0) * 0.09;
    float beam = smoothstep(-2.0, 14.0, ahead) * exp(-max(ahead, 0.0) / 75.0);
    beam *= exp(-place.y * place.y / beamWidth / beamWidth);
    shown += HEADLIGHT * beam * (stone * 2.2 + wet * (0.2 + 0.1 * wave));
    float behind = -ahead - 2.0 * CAR_LIGHT;
    float red = smoothstep(-8.0, 4.0, behind) * exp(-max(behind, 0.0) / 22.0);
    red *= exp(-place.y * place.y / 60.0);
    shown += TAIL_LIGHT * red * (stone + wet * 0.22);

    if (place.y >= 0.0) {
      vec2 mirrorPlace = vec2(place.x + round(wave * (1.0 + place.y * 0.05)), -place.y - 1.0);
      vec4 mirror = getCar(i, mirrorPlace, p.x);
      float strength = mirror.a * min(1.0, wet * 1.5) * (0.75 + 0.25 * wave);
      shown = mix(shown, mirror.rgb * 0.75, strength * exp(-place.y / 45.0));
    }
  }
  return shown;
}

vec3 getGround(vec2 p) {
  // How large things look here, compared with his feet
  float scale = (p.y + 0.5 + wallScale) / feetScale;
  float below = (p.y + 0.5 + wallScale) / characterScale;
  float row = p.y / characterScale;
  float groundX = (p.x + camera * (1.0 - scale)) / scale / characterScale;
  vec2 ground = vec2(groundX, DEPTH / below);
  bool isRoad = row >= ROAD_TOP && row < CURB_TOP;
  bool isSidewalk = row >= SIDEWALK_TOP;

  // What it is made of. Water stands in the low places.
  float grain = hash(p);
  float puddle = smoothstep(0.5, 0.6, getNoise(ground / vec2(75.0, 95.0) + 7.0));
  vec3 stone;
  float wet;
  if (isRoad) {
    stone = vec3(0.12, 0.1, 0.2) * (0.8 + 0.5 * grain);
    float part = (row - ROAD_TOP) / (CURB_TOP - ROAD_TOP);
    float line = floor((part - 0.3) * (CURB_TOP - ROAD_TOP) * characterScale);
    bool isDash = line >= 0.0 && line < 2.0 && mod(groundX, 130.0) < 62.0;
    float edge = floor((part - 0.9) * (CURB_TOP - ROAD_TOP) * characterScale);
    if (isDash || edge == 0.0) {
      stone = vec3(0.66, 0.6, 0.8) * (0.7 + 0.3 * grain);
    }
    wet = mix(0.42, 0.85, puddle);
  } else if (isSidewalk) {
    float bricks = getBricks(groundX, below);
    stone = mix(vec3(0.24, 0.18, 0.36), vec3(0.34, 0.2, 0.36), hash(vec2(bricks, 2.0))) * bricks;
    stone = max(stone, vec3(0.07, 0.05, 0.12)) * (0.9 + 0.2 * grain);
    wet = mix(bricks > 0.0 ? 0.2 : 0.06, 0.62, puddle);
  } else {
    // The far sidewalk and the two curbs, with an edge that catches the light
    float top = row < ROAD_TOP ? ROAD_TOP - 1.0 : CURB_TOP;
    float edge = floor((row - top) * characterScale + 0.01);
    float block = mod(groundX, row < ROAD_TOP ? 60.0 : 34.0);
    stone = vec3(0.34, 0.28, 0.48) * (0.85 + 0.2 * grain);
    stone *= edge == 0.0 ? 1.6 : (edge > 0.0 ? 0.75 : 1.0);
    stone *= block < 1.0 / scale / characterScale ? 0.55 : 1.0;
    wet = 0.25;
  }

  // The light of the shops gets weaker on its way to this side
  float wallX = getWallX(p.x);
  vec3 light = AMBIENT + getGlow(wallX, -45.0) * 1.1 * exp(-p.y / 70.0);
  vec2 fromLamp = vec2(p.x, p.y + wallScale - feetScale) / characterScale / vec2(72.0, 17.0);
  light += LAMP_LIGHT * 1.1 * exp(-dot(fromLamp, fromLamp));

  // The mirror breaks up into short dashes that wander, like the water of the sea. In the puddles
  // they stay closer together.
  float dashLength = 3.0 + floor(5.0 * scale);
  float dash = floor(p.x / dashLength + hash(vec2(p.y, 1.0)) * 7.0);
  float seed = hash(vec2(dash, p.y));
  float wave = sin(time * (0.5 + seed * 1.1) + seed * 40.0);
  float spread = mix(0.1 + p.y * 0.16, 0.6 + p.y * 0.03, puddle);
  float mirrorX = wallX + round(wave * mix(3.0, 1.2, puddle) * scale);
  float mirrorY = -p.y - 1.0 + (seed - 0.5) * 2.0 * spread;
  vec3 mirror = getShopLight(mirrorX, min(mirrorY, -1.0));
  mirror *= mix(0.55 + 0.45 * wave, 0.88 + 0.12 * wave, puddle);
  mirror += getGlow(wallX, -p.y) * 0.42;
  vec3 shown = stone * light + mirror * wet * exp(-p.y / 190.0);
  // The galaxy shines up between the last bricks
  float shine = 0.3 * smoothstep(breakUp.x - 170.0, breakUp.x - 20.0, p.y);
  shine += 0.55 * smoothstep(breakUp.x - 20.0, breakUp.y, p.y);
  shown += stone * vec3(1.05, 0.6, 1.7) * shine;
  shown = addCars(shown, p, stone, wet, wave);
  bool isFlat = isRoad || isSidewalk;
  shown += getSplash(ground) * (0.3 * stone + 0.22 * LAMP_LIGHT);
  return shown + (isFlat ? getRings(ground) * (0.3 * light + 0.35 * mirror) : vec3(0));
}

// Rain in one layer: how many pixels lie between two columns, how long a drop is, how fast it falls
// in a second, and how much the wind tilts it
float getRain(vec2 p, float gap, float dropLength, float speed) {
  float x = p.x + floor(p.y * 0.12);
  float column = floor(x / gap);
  float seed = hash(vec2(column, gap));
  if (x - column * gap != floor(seed * gap)) {
    return 0.0;
  }
  float room = 130.0 + 110.0 * seed;
  float fallen = mod(p.y - floor(time * speed * (0.85 + 0.3 * seed)) + seed * 900.0, room);
  return fallen > room - dropLength ? 1.0 - 0.7 * (room - fallen) / dropLength : 0.0;
}

void main() {
  // The first row of the picture is the top one
  vec2 p = vec2(ivec2(gl_FragCoord.xy) - origin);
  rain = getRain(p, 5.0, 7.0, 260.0) * 0.35 + getRain(p, 11.0, 13.0, 420.0) * 0.75;
  rain /= FULL_RAIN;

  ivec2 lampSpot = ivec2(p) - lampPlace;
  ivec2 lampSize = textureSize(lamp, 0);
  if (all(greaterThanEqual(lampSpot, ivec2(0))) && all(lessThan(lampSpot, lampSize))) {
    vec4 iron = texelFetch(lamp, lampSpot, 0);
    if (iron.a > 0.5) {
      // A little see-through, so that the people know what stands in front of them
      color = vec4(iron.rgb, 0.8);
      return;
    }
  }

  // The last car is the closest one
  for (int i = CAR_COUNT - 1; i >= 0; i--) {
    vec4 car = getCar(i, p - cars[i].xy, p.x);
    if (car.a > 0.5) {
      color = vec4(car.rgb, 1.0);
      return;
    }
  }

  if (p.y >= 0.0) {
    if (isBroken(p)) {
      // The bricks are a few pixels thick
      bool isSide = !isBroken(p - vec2(0.0, 4.0));
      color = isSide ? vec4(0.13, 0.08, 0.24, 1.0) : vec4(0);
      return;
    }
    color = vec4(getGround(p), 1.0);
    return;
  }
  vec4 art = getShops(getWallX(p.x), p.y);
  if (art.a < 0.5) {
    art = getTowers(towersNear, p, 0.84, 62.0 - towerSink.x, 0.3);
  }
  if (art.a < 0.5) {
    art = getTowers(towersFar, p, 0.92, 74.0 - towerSink.y, 0.62);
  }
  color = art.a < 0.5 ? vec4(0) : vec4(art.rgb, 1.0);
}`;

/**
 * After this many seconds every square of the street is there. It is the latest start in the shader
 * below, and the time that one square takes.
 */
export const REVEAL_TIME = 0.45 * 1.4 + 0.75 + 0.35;

// For each person: where the middle of the feet is, in CSS pixels, and the column and the row of
// the drawing. The drawing is mirrored if the column is negative.
const PERSONS = `
const int PERSON_COUNT = ${PERSON_COUNT};
uniform vec4 persons[PERSON_COUNT];
uniform float personPixel;
uniform float pixelSize;
uniform vec2 middle;
uniform vec2 size;
// Nobody, no shadow and no reflection reaches farther from the feet, in pixels of the people
const vec2 PERSON_REACH = vec2(45, ${PERSON_REACH});`;

/**
 * Covers the canvas with tiles. Each one knows which people and cars are close to it, so that its
 * pixels don't have to ask. It also works out how the shops light each person from behind.
 */
export const SHOW_VERTEX_SHADER = `${SHARED}
${PERSONS}
flat out vec3 personLight[PERSON_COUNT];
// One bit for each person and each car, set if it is close to this tile
flat out int nearPersons;
flat out int nearCars;

const ivec2 GRID = ivec2(${SHOW_GRID.columns}, ${SHOW_GRID.rows});
// The canvas has whole pixels, so its edge can be a little off
const float SPARE = 2.0;

void main() {
  vec2 tile = vec2(gl_InstanceID % GRID.x, gl_InstanceID / GRID.x);
  vec2 corner = (tile + vec2(gl_VertexID % 2, gl_VertexID / 2)) / vec2(GRID);
  // The first row of tiles is the bottom one
  vec2 tileMiddle = (tile + 0.5) / vec2(GRID);
  tileMiddle = vec2(tileMiddle.x, 1.0 - tileMiddle.y) * size;
  vec2 tileReach = size / vec2(GRID) * 0.5 + SPARE;

  nearPersons = 0;
  for (int i = 0; i < PERSON_COUNT; i++) {
    personLight[i] = vec3(0);
    vec2 away = abs(tileMiddle - persons[i].xy) - tileReach;
    if (all(lessThanEqual(away, PERSON_REACH * personPixel))) {
      nearPersons |= 1 << i;
      float feetX = (persons[i].x - middle.x) / pixelSize;
      personLight[i] = vec3(0.6, 0.52, 0.78) + getGlow(getWallX(feetX), -45.0) * 0.45;
    }
  }
  nearCars = 0;
  for (int i = 0; i < CAR_COUNT; i++) {
    vec2 light = middle + (cars[i].xy - vec2(0.0, CAR_LIGHT_HEIGHT)) * pixelSize;
    vec2 away = abs(tileMiddle - light) - tileReach;
    if (all(lessThanEqual(away, CAR_LIGHT_REACH * pixelSize))) {
      nearCars |= 1 << i;
    }
  }
  gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Puts the pixel art in front of the moving gas, and adds the smooth light. */
export const SHOW_FRAGMENT_SHADER = `${SHARED}
${PERSONS}
flat in vec3 personLight[PERSON_COUNT];
flat in int nearPersons;
flat in int nearCars;
uniform float pixelRatio;
uniform vec2 gridStart;
uniform float nameBottom;
uniform float stageHeight;
// How many seconds the street has been appearing
uniform float shownFor;
uniform sampler2D street;
uniform sampler2D rain;
uniform sampler2D gasFar;
uniform sampler2D gasNear;
uniform sampler2D people;
// How far the body is ahead of the feet, in pixels of the people
uniform float leans[PERSON_COUNT];
out vec4 color;

const vec3 PAGE_BLACK = vec3(0.027, 0.024, 0.039);
// The street is darker than he is, so that he stands out. This is how much of their light the dark
// places keep, and the bright signs and windows. 1 changes nothing.
const float DARK_LIGHT = 0.62;
const float SIGN_LIGHT = 0.9;
// How wide the squares are that the street builds up from, in its pixels
const float REVEAL_SQUARE = 4.0;
const float REVEAL_TIME = ${REVEAL_TIME.toFixed(4)};

vec3 getSky(vec2 spot) {
  // The gas drifts and bends slowly. The pictures are three wide by four tall.
  float across = max(size.x, size.y * 0.75) * 1.1;
  vec2 place = (spot + vec2(camera * pixelSize, 0.0)) / across * vec2(1.0, 0.75);
  float t = time * 0.05;
  vec2 bend = vec2(sin(place.y * 9.0 + t * 1.7), sin(place.x * 7.0 - t * 1.3)) * 0.012;
  vec3 gas = texture(gasFar, place + bend + vec2(0.04 + t * 0.03, 0.3)).rgb;
  vec4 nearGas = texture(gasNear, place - bend * 1.6 + vec2(0.1 + t * 0.07, 0.42));
  gas = gas * (1.0 - nearGas.a) + nearGas.rgb;
  gas = pow(gas, vec3(0.85)) * 0.85;

  // The city lights up the air above it
  float up = clamp((middle.y - spot.y) / (420.0 * pixelSize), 0.0, 1.0);
  gas += mix(vec3(0.3, 0.13, 0.42), vec3(0.03, 0.02, 0.08), smoothstep(0.25, 1.0, up));

  // One star in some of the squares, as fine as the pixels of the street
  vec2 square = floor(spot / 34.0);
  if (up <= 0.3 || hash(square + 3.0) < 0.62) {
    return gas;
  }
  float seed = hash(square);
  vec2 star = (square + 0.15 + 0.7 * vec2(seed, hash(square + 9.0))) * 34.0;
  vec2 away = abs(spot - star) / pixelSize;
  float shine = step(max(away.x, away.y), 0.5);
  shine *= 0.55 + 0.35 * sin(time * 0.8 + seed * 40.0);
  return gas + vec3(0.85, 0.75, 1.0) * shine * smoothstep(0.3, 0.8, up);
}

// The drawing of a person at a place, measured from the middle of the feet in their own pixels. The
// feet stand still during a step, and the legs lean, so that the body moves on smoothly.
vec4 getPerson(vec2 drawing, float lean, vec2 place) {
  const float LEGS = 40.0;
  place.x -= round(lean * clamp(-place.y / LEGS, 0.0, 1.0));
  const vec2 FRAME = vec2(${PERSON_WIDTH}, 96);
  vec2 pixel = floor(place + FRAME * vec2(0.5, 1.0));
  if (any(lessThan(pixel, vec2(0))) || any(greaterThanEqual(pixel, FRAME))) {
    return vec4(0);
  }
  if (drawing.x < 0.0) {
    pixel.x = FRAME.x - 1.0 - pixel.x;
    drawing.x = -1.0 - drawing.x;
  }
  return texelFetch(people, ivec2(drawing * FRAME + pixel), 0);
}

// The lights of the cars glow in the damp air, and the headlights shine ahead
vec3 getCarGlow(vec2 p) {
  vec3 light = vec3(0);
  for (int i = 0; i < CAR_COUNT; i++) {
    vec2 place = p - cars[i].xy + vec2(0.0, CAR_LIGHT_HEIGHT);
    if ((nearCars & 1 << i) == 0 || any(greaterThan(abs(place), CAR_LIGHT_REACH))) {
      continue;
    }
    float ahead = place.x * cars[i].z - CAR_LIGHT;
    float behind = -ahead - 2.0 * CAR_LIGHT;
    light += HEADLIGHT * 0.75 * exp(-length(vec2(ahead, place.y)) / 9.0);
    light += TAIL_LIGHT * 0.5 * exp(-length(vec2(behind, place.y)) / 7.0);
    float beamWidth = 4.0 + max(ahead, 0.0) * 0.16;
    float across = (place.y - max(ahead, 0.0) * 0.1) / beamWidth;
    float beam = smoothstep(0.0, 6.0, ahead) * exp(-max(ahead, 0.0) / 60.0);
    light += HEADLIGHT * 0.3 * beam * exp(-across * across);
  }
  return light;
}

// Puts the people, their shadows and their reflections on the street
vec3 addPeople(vec3 shown, vec2 spot, vec2 p) {
  float lampSide = (spot.x - middle.x) / (100.0 * pixelSize);
  vec3 lampLight = vec3(0.32, 0.24, 0.5) * exp(-lampSide * lampSide);
  for (int i = 0; i < PERSON_COUNT; i++) {
    vec2 place = (spot - persons[i].xy) / personPixel;
    if ((nearPersons & 1 << i) == 0 || any(greaterThan(abs(place), PERSON_REACH))) {
      continue;
    }
    // The lamp lights them from its side
    vec3 light = personLight[i] + lampLight;

    if (place.y >= 0.0) {
      // The wet bricks break the mirror picture into dashes, like the light of the shops
      vec2 cell = floor(p);
      float dash = hash(vec2(floor(cell.x / 5.0 + hash(vec2(cell.y, 3.0)) * 5.0), cell.y));
      float wave = sin(time * (0.6 + dash) + dash * 40.0);
      vec2 mirrorPlace = vec2(place.x + wave * (0.6 + place.y * 0.03), -place.y - 1.0);
      vec4 mirror = getPerson(persons[i].zw, leans[i], mirrorPlace);
      float strength = mirror.a * (0.42 + 0.16 * wave) * exp(-place.y / 42.0);
      shown = mix(shown, mirror.rgb * light * 0.9, strength);
      vec2 shade = place / vec2(17.0, 3.0);
      shown *= 1.0 - 0.55 * exp(-dot(shade, shade));
      // Nobody reaches below the feet
      continue;
    }
    vec4 person = getPerson(persons[i].zw, leans[i], place);
    shown = mix(shown, person.rgb * light, person.a);
  }
  return shown;
}

void main() {
  vec2 spot = vec2(gl_FragCoord.x, size.y * pixelRatio - gl_FragCoord.y) / pixelRatio;
  vec2 p = (spot - middle) / pixelSize;
  ivec2 pixel = ivec2(floor((spot - gridStart) / pixelSize));
  vec4 art = texelFetch(street, pixel, 0);
  if (art.a < 0.5 && p.y >= 0.0) {
    // The page shows through
    color = vec4(0);
    return;
  }
  vec3 shown = art.a < 0.5 ? getSky(spot) : art.rgb;

  // The signs glow in the damp air, and a little on the ground
  float isGround = step(0.0, p.y);
  vec3 haze = getGlow(getWallX(p.x), mix(p.y, -p.y, isGround));
  shown += haze * mix(0.2, 0.1 * exp(-p.y / 90.0), isGround) * (1.0 - 0.5 * shown);

  if (nearCars != 0) {
    shown += getCarGlow(p) * (1.0 - 0.5 * shown);
  }

  bool isLamp = art.a > 0.5 && art.a < 0.9;
  if (nearPersons != 0 && !isLamp) {
    shown = addPeople(shown, spot, p);
  }

  // The rain catches the light of the signs and of the lamp
  float drop = texelFetch(rain, pixel, 0).r * FULL_RAIN;
  if (drop > 0.0) {
    float lampSide = p.x / (18.0 + 0.42 * max(0.0, p.y + 240.0));
    vec3 rainLight = vec3(0.2, 0.17, 0.33) + haze * 0.45;
    rainLight += vec3(0.34, 0.26, 0.5) * exp(-lampSide * lampSide);
    shown += drop * rainLight * (1.0 - 0.6 * shown);
  }

  float brightest = min(1.0, max(shown.r, max(shown.g, shown.b)));
  shown *= mix(DARK_LIGHT, SIGN_LIGHT, brightest);

  // Darker behind the name, so that the letters stay readable
  float shade = 0.42 * (1.0 - smoothstep(nameBottom - 70.0, nameBottom + 6.0, spot.y));
  shown = mix(shown, PAGE_BLACK, shade);
  // Below, only a soft shadow lies behind the words on the left. A shade across the whole width
  // would cut the street off from the next section.
  vec2 fromWords = spot - vec2(size.x * 0.06, stageHeight - 78.0);
  fromWords /= vec2(min(size.x * 0.5, 380.0), 72.0);
  shown = mix(shown, PAGE_BLACK, 0.55 * exp(-dot(fromWords, fromWords)));

  if (shownFor >= REVEAL_TIME) {
    color = vec4(shown, 1.0);
    return;
  }

  // The street builds up from small squares, first around him and later at the ends. Chance makes
  // some of them late.
  vec2 square = floor(p / REVEAL_SQUARE);
  vec2 away = (square + 0.5) * REVEAL_SQUARE * pixelSize / (size.x * vec2(0.5, 0.42));
  float start = 0.45 * min(1.4, length(away)) + 0.75 * hash(square + 17.0);
  float reveal = smoothstep(start, start + 0.35, shownFor);
  color = vec4(shown * reveal, reveal);
}`;
