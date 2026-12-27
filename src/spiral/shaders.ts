/** Bends a flat card around the cylinder. projectCardSpot in shape.ts does the same sum. */
export const VERTEX_SHADER = `#version 300 es
in vec2 corner;
uniform vec2 place;
uniform vec2 middle;
uniform vec2 scale;
uniform float radius;
uniform float cardAngle;
uniform float eyeDistance;
uniform float tilt;
uniform float frontTilt;
uniform float lean;
uniform vec2 room;
out vec2 spot;
out float far;

void main() {
  // The drawn shape can be larger than the card, with room for the shadow around it
  spot = (corner - 0.5) * (1.0 + 2.0 * room) + 0.5;
  float angle = place.x + (spot.x - 0.5) * cardAngle;
  float height = place.y + 0.5 - spot.y;

  // The tops of the cards at the back lean to the right
  float turned = smoothstep(0.0, 1.0, (1.0 - cos(place.x)) * 0.5);
  float across = sin(angle) * radius + (0.5 - spot.y) * lean * turned;

  // Tip the cylinder toward the eye, but less for the front card
  float tip = mix(frontTilt, tilt, turned);
  float toEye = cos(angle) * radius - radius;
  float y = height * cos(tip) - toEye * sin(tip);
  float depth = -(height * sin(tip) + toEye * cos(tip));
  far = (1.0 - cos(angle)) * 0.5;

  // The card's distance goes in w, so that the picture bends with it. In z it decides which part of
  // a bent card covers the rest of it.
  float w = (eyeDistance + depth) / eyeDistance;
  gl_Position = vec4(vec2(across, y) * scale + middle * w, depth * 0.1 * w, w);
}`;

/** Paints a card: the picture and a shadow, darker and softer far away. */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 spot;
in float far;
uniform sampler2D picture;
uniform float aspect;
uniform vec3 fade;
out vec4 color;

const float BLUR = 5.0;
// Looks a little closer than usual, so that the words on the cards stay sharp
const float SHARPER = -1.0;
// Only cards this close to the front get the best and slowest picture
const float NEARLY_FRONT = 0.1;
// The shadow around a card reaches this far, in card heights. It is the same in card-painter.ts.
const float ROOM = 0.2;
const float SHADOW_DROP = 0.06;
const float SHADOW_DARKNESS = 0.95;
const vec3 SHADOW = vec3(0.02, 0.01, 0.04);

// How far a spot is outside the edge of the card, in card heights. Spots inside are below 0.
float getOutside(vec2 spot) {
  vec2 fromMiddle = abs(spot - 0.5) * vec2(aspect, 1.0);
  vec2 past = fromMiddle - vec2(aspect, 1.0) * 0.5;
  return length(max(past, 0.0)) + min(max(past.x, past.y), 0.0);
}

// Looks the picture up. "right" and "down" are the steps to the next pixels.
vec3 getPaint(vec2 place, vec2 right, vec2 down) {
  // Bigger steps between the pixels pick a softer copy of the picture
  float blur = exp2(far * BLUR + SHARPER);
  if (far >= NEARLY_FRONT) {
    return textureGrad(picture, place, right * blur, down * blur).rgb;
  }
  // Four looks around each pixel keep the sharp picture calm while it moves
  vec2 a = right * 0.125 + down * 0.375;
  vec2 b = right * 0.375 - down * 0.125;
  right *= blur;
  down *= blur;
  return 0.25 * (
    textureGrad(picture, place + a, right, down).rgb +
    textureGrad(picture, place - a, right, down).rgb +
    textureGrad(picture, place + b, right, down).rgb +
    textureGrad(picture, place - b, right, down).rgb
  );
}

void main() {
  float outside = getOutside(spot);
  float pixel = max(fwidth(outside), 0.0001);
  float inside = clamp(0.5 - outside / pixel, 0.0, 1.0);

  // Behind the middle of the cylinder a card shows its other side. Turn the picture around there,
  // so that its words never read backward.
  vec2 place = vec2(gl_FrontFacing ? spot.x : 1.0 - spot.x, spot.y);
  vec2 right = dFdx(place);
  vec2 down = dFdy(place);

  // A soft shadow lifts the card off the sky. It lies a little below the card.
  float away = getOutside(spot - vec2(0.0, SHADOW_DROP)) + SHADOW_DROP;
  float near = 1.0 - clamp(away / ROOM, 0.0, 1.0);
  float shadow = near * near * SHADOW_DARKNESS * (1.0 - inside);
  // The empty room around a card must not cover the part of the card behind them
  if (inside + shadow == 0.0) {
    discard;
  }

  // The looks at the picture are slow, so leave them out where only the shadow is
  vec3 paint = vec3(0);
  if (inside > 0.0) {
    // Only the front card is fully lit
    paint = getPaint(place, right, down) * mix(1.0, 0.24, pow(far, 0.6));
  }

  // The staircase fades out at the top and bottom of the canvas, and toward the text on its left
  float ends = smoothstep(0.0, fade.y, gl_FragCoord.y)
    * smoothstep(0.0, fade.y, fade.x - gl_FragCoord.y)
    * (fade.z > 0.0 ? smoothstep(0.0, fade.z, gl_FragCoord.x) : 1.0);
  color = (vec4(paint, 1.0) * inside + vec4(SHADOW, 1.0) * shadow) * ends;
}`;
