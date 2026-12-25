import type { SeededRandom } from '../../scene/random';
import { createSeededRandom } from '../../scene/random';
import { createBrush } from '../brush';
import type { SkyFrame } from '../sky-painter';
import { POINT_FRAGMENT_SHADER } from '../shaders';
import { ARM_PATH } from './spiral-path';

const SEED = 7741;
const STAR_SIZE = 4;

// This part of the stars runs along the two bright arms
const MAIN_ARM_SHARE = 0.7;

// This part strays far from the arms, so that the disc between them isn't empty
const STRAY_SHARE = 0.2;

// Narrow screens draw this part of the stars, because they have less room and often less power
const NARROW_SHARE = 0.65;

// Places the stars that run along the arms. createStarList explains their four numbers.
const STAR_VERTEX_SHADER = `${ARM_PATH}
in vec4 star;
uniform float armWidth;
uniform float scatter;
out vec3 light;
out float softness;

void main() {
  bool isCloud = star.w >= 2.0;
  float chance = fract(star.w);
  float arm = star.z;
  // Clouds all move alike, or the arms would dissolve
  float way = fract(star.x + getFlow() * (isCloud ? 1.0 : 0.85 + 0.3 * chance));
  // Scattered stars leave their arm to both sides, so that the arms melt into each other
  float aside = fract(chance * 173.0) + fract(chance * 311.0) + fract(chance * 523.0) - 1.5;
  float angle = getAngle(way, arm + aside * scatter);

  vec3 place = getPlace(way, angle);
  place += getAcross(way, arm) * star.y * getWidth(way, arm) * armWidth;
  // Some float inside the funnel and some outside it, so that it looks deep
  float loose = fract(chance * 91.0) + fract(chance * 57.0) - 1.0;
  place += vec3(cos(angle), 0.35, sin(angle)) * loose * beamWidth * 0.22 * armWidth;
  vec2 spot = toScreen(place);
  gl_Position = toClip(spot);

  float near = smoothstep(-0.6, 0.6, sin(angle));
  float nearness = getNearness(place) * mix(0.72, 1.25, near);
  float tint = fract(chance * 37.0);
  float inner = smoothstep(0.1, 0.5, way);
  vec3 violet = mix(vec3(0.46, 0.24, 1.0), vec3(0.88, 0.58, 1.0), tint);
  vec3 gold = vec3(1.0, 0.74, 0.38);
  float visible = getFade(way, spot) * getShare(angle) * mix(0.5, 1.0, near);
  if (visible < 0.004) {
    // Outside the screen it costs nothing
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }

  if (isCloud) {
    gl_PointSize = unit * (0.05 + 0.07 * chance) * mix(1.0, 0.7, inner) * nearness * pixelRatio;
    light = mix(violet, gold, step(0.72, tint) * 0.8) * visible * (0.085 + 0.04 * energy);
    softness = 2.0;
    return;
  }
  // Many tiny ones and a few large ones, smaller on a phone, where they share less room
  float starSize = 1.5 + 1.1 * fract(chance * 7.0) + 3.6 * pow(chance, 50.0);
  starSize *= clamp(unit / 640.0, 0.75, 1.0) * (1.0 + 0.2 * energy);
  gl_PointSize = starSize * nearness * pixelRatio;
  light = mix(violet, gold, step(0.68, tint + 0.22 * inner));
  light = mix(light, vec3(1.0), chance > 0.86 ? 0.5 : 0.12);
  float twinkle = 0.78 + 0.22 * sin(time * (1.0 + chance * 2.0) + chance * 40.0);
  light *= twinkle * visible * (1.0 + 0.5 * energy);
  softness = 1.4;
}`;

/** The stars that run along the arms of the spiral. */
export interface SpiralStars {
  /** Draws the half behind the beam or the one before it. */
  paint(frame: SkyFrame, half: number): void;
  destroy(): void;
}

/**
 * Creates the stars, with some soft glowing clouds between them.
 *
 * @param armWidth How far the stars spread around the arms. 1 is narrow.
 * @param scatter How far they stray around the beam. 0 keeps them on their arms, and at 2 no arm
 * is left to see.
 */
export function createSpiralStars(
  gl: WebGL2RenderingContext,
  starCount: number,
  cloudCount: number,
  armWidth: number,
  scatter: number,
): SpiralStars {
  const count = starCount + cloudCount;
  const brush = createBrush(gl, STAR_VERTEX_SHADER, POINT_FRAGMENT_SHADER, {
    name: 'star',
    numbers: createStarList(starCount, cloudCount),
    size: STAR_SIZE,
  });

  return {
    paint(frame, half) {
      brush.use(frame);
      brush.setWhole('shownHalf', half);
      brush.setNumber('armWidth', armWidth);
      brush.setNumber('scatter', scatter);
      const share = frame.starShare * (frame.isWide ? 1 : NARROW_SHARE);
      gl.drawArrays(gl.POINTS, 0, Math.round(count * share));
    },
    destroy() {
      brush.destroy();
    },
  };
}

// Four numbers for each star: where it starts on its way along the arm, how far it is from the
// middle of the arm, which arm it follows, and a random number. For a cloud the last one is 2
// higher. The clouds come first, so that a shorter part of the list still has all of them.
function createStarList(starCount: number, cloudCount: number): Float32Array {
  const random = createSeededRandom(SEED);
  const numbers: number[] = [];
  for (let index = 0; index < cloudCount + starCount; index++) {
    const isCloud = index < cloudCount;
    const isOnMainArm = random.between(0, 1) < MAIN_ARM_SHARE;
    const arm = Math.floor(random.between(0, 2)) * 2 + (isOnMainArm ? 0 : 1);
    const reach = !isCloud && random.between(0, 1) < STRAY_SHARE ? 3.2 : 1;
    const looks = random.between(0, 0.999) + (isCloud ? 2 : 0);
    numbers.push(random.between(0, 1), getSpread(random) * reach, arm, looks);
  }
  return new Float32Array(numbers);
}

// A random number from -1 to 1 that is mostly close to 0
function getSpread(random: SeededRandom): number {
  return (random.between(-1, 1) + random.between(-1, 1) + random.between(-1, 1)) / 3;
}
