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
out vec2 spot;
out float far;

void main() {
  float angle = place.x + (corner.x - 0.5) * cardAngle;
  float height = place.y + 0.5 - corner.y;

  // The tops of the cards at the back lean to the right
  float turned = smoothstep(0.0, 1.0, (1.0 - cos(place.x)) * 0.5);
  float across = sin(angle) * radius + (0.5 - corner.y) * lean * turned;

  // Tip the cylinder toward the eye, but less for the front card
  float tip = mix(frontTilt, tilt, turned);
  float toEye = cos(angle) * radius - radius;
  float y = height * cos(tip) - toEye * sin(tip);
  float depth = -(height * sin(tip) + toEye * cos(tip));
  spot = corner;
  far = (1.0 - cos(angle)) * 0.5;

  // The card's distance goes in w, so that the picture bends with it. In z it decides which part of
  // a bent card covers the rest of it.
  float w = (eyeDistance + depth) / eyeDistance;
  gl_Position = vec4(vec2(across, y) * scale + middle * w, depth * 0.1 * w, w);
}`;

/** Paints a card: the picture with round corners and a thin edge, darker and softer far away. */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 spot;
in float far;
uniform sampler2D picture;
uniform float aspect;
uniform vec3 fade;
out vec4 color;

const float CORNER = 0.055;
const float BLUR = 4.0;
const vec3 EDGE = vec3(0.231, 0.204, 0.286);

void main() {
  // How far this pixel is inside the edge of the card, in card heights
  vec2 fromMiddle = abs(spot - 0.5) * vec2(aspect, 1.0);
  vec2 past = fromMiddle - vec2(aspect, 1.0) * 0.5 + CORNER;
  float outside = length(max(past, 0.0)) + min(max(past.x, past.y), 0.0) - CORNER;
  float pixel = max(fwidth(outside), 0.0001);
  float inside = clamp(0.5 - outside / pixel, 0.0, 1.0);

  // Behind the middle of the cylinder a card shows its other side. Turn the picture around there,
  // so that its words never read backward.
  vec2 place = vec2(gl_FrontFacing ? spot.x : 1.0 - spot.x, spot.y);
  vec3 paint = texture(picture, place, far * BLUR).rgb;
  // Only the front card is fully lit
  paint *= mix(1.0, 0.24, pow(far, 0.6));
  float edge = smoothstep(-pixel * 2.0, -pixel, outside);
  paint = mix(paint, EDGE * mix(1.0, 0.5, far), edge);

  // The staircase fades out at the top and bottom of the canvas, and toward the text on its left
  float ends = smoothstep(0.0, fade.y, gl_FragCoord.y)
    * smoothstep(0.0, fade.y, fade.x - gl_FragCoord.y)
    * (fade.z > 0.0 ? smoothstep(0.0, fade.z, gl_FragCoord.x) : 1.0);
  color = vec4(paint, 1.0) * inside * ends;

  // The empty corners must not cover the part of the card behind them
  if (inside == 0.0) {
    discard;
  }
}`;
