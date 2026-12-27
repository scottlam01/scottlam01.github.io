import gsap from 'gsap';
import { AURA_HEIGHT, AURA_WIDTH, drawOrbs } from '../sky/aura';
import type { SpriteCut } from '../sky/aura-sprite';
import { createAuraSprite } from '../sky/aura-sprite';

/** The drawings between flying and standing, in this order. He takes off with them backwards. */
export const LANDING_URL = '/sprites/character/land.webp';

// The middle of the cut is the middle of him, this far above his soles
const CUT: SpriteCut = { sheetWidth: 128, left: 14, top: 6, width: 100, height: 100 };

/** How far his middle is above his soles, in pixels of the drawings. */
export const MIDDLE_HEIGHT = 32;

// The sheet has each of the 7 drawings with 3 kinds of hair. In the air they are one wave of the
// wind, and the hair moves on after this many seconds. On the ground the hair is thrown up, falling
// back or still, because it moves on a little when he stops.
const HAIR_COUNT = 3;
const HAIR_TIME = 0.1;
const UP = 0;
const FALLING = 1;
const STILL = 2;

// The drawings on the ground, which face the visitor
const KNEES_BENT = 5;
const STRAIGHTENING = 6;

/** A drawing that shows up to a place or from a place of his way on. */
interface Step {
  place: number;
  drawing: number;
  /** Only on the ground. */
  hair?: number;
}

// From which place on each drawing shows while he lands
const LANDING_STEPS: Step[] = [
  { place: 0.6, drawing: 0 },
  { place: 0.68, drawing: 1 },
  { place: 0.76, drawing: 2 },
  { place: 0.84, drawing: 3 },
  { place: 0.9, drawing: 4 },
  { place: 0.96, drawing: KNEES_BENT, hair: UP },
  { place: 0.97, drawing: KNEES_BENT, hair: FALLING },
  { place: 0.985, drawing: STRAIGHTENING, hair: FALLING },
  { place: 0.992, drawing: STRAIGHTENING, hair: STILL },
];

/** Here his shoes touch the letter. After that he only bends his knees and stands up. */
export const TOUCHDOWN = 0.96;

// Until which place each drawing shows while he takes off
const TAKE_OFF_STEPS: Step[] = [
  { place: 0.012, drawing: STRAIGHTENING, hair: STILL },
  { place: 0.05, drawing: KNEES_BENT, hair: STILL },
  { place: 0.08, drawing: 4 },
  { place: 0.11, drawing: 3 },
  { place: 0.145, drawing: 2 },
  { place: 0.18, drawing: 1 },
  { place: 0.22, drawing: 0 },
];

/** Up to here his shoes touch the skills. */
export const LIFTOFF = 0.05;

/** Once he takes off, he goes on at least up to here. */
export const TAKE_OFF_ENDS = 0.15;

/** From here on the landing goes on by itself, so that he never stops halfway. */
export const LANDING_STARTS = 0.86;

// Over these parts of the way, the glow and the orbs come out of him and go back
const GLOW_COMES = { from: 0.03, to: 0.2 };
const GLOW_GOES = { from: 0.88, to: 0.985 };

/** Where he is, how the orbs have turned, and the time in seconds, which moves his hair. */
export interface LandingPose {
  x: number;
  y: number;
  turn: number;
  time: number;
  isMirrored: boolean;
}

/** Draws the start and the end of the flight. */
export interface Landing {
  /** Says if it drew him. In between he flies. */
  draw(context: CanvasRenderingContext2D, pose: LandingPose, place: number): boolean;
}

/** Straightens him up from the flight until he stands, and the other way around. */
export function createLanding(image: HTMLImageElement): Landing {
  const sprite = createAuraSprite(image, CUT);
  const { sheetWidth, left, top, width, height } = CUT;

  // He with as much of his glow as is left
  function drawBody(
    context: CanvasRenderingContext2D,
    index: number,
    isMirrored: boolean,
    glow: number,
  ) {
    const picture = sprite.getPicture({ index, isMirrored });
    context.save();
    context.scale(isMirrored ? -1 : 1, 1);
    context.drawImage(
      image,
      index * sheetWidth + left,
      top,
      width,
      height,
      -width / 2,
      -height / 2,
      width,
      height,
    );
    context.restore();
    context.globalAlpha = glow;
    context.drawImage(picture, -picture.width / 2, -picture.height / 2);
    context.globalAlpha = 1;
  }

  function drawSide(
    context: CanvasRenderingContext2D,
    side: 'front' | 'behind',
    turn: number,
    glow: number,
  ) {
    context.save();
    context.translate(-AURA_WIDTH / 2, -AURA_HEIGHT / 2);
    drawOrbs(context, turn, side, glow);
    context.restore();
  }

  return {
    draw(context, { x, y, turn, time, isMirrored }, place) {
      const step = getStep(place);
      if (!step) {
        return false;
      }
      const isInAir = step.hair === undefined;
      const hair = step.hair ?? Math.floor(time / HAIR_TIME) % HAIR_COUNT;
      const index = step.drawing * HAIR_COUNT + hair;
      const glow = getShare(place, GLOW_COMES) - getShare(place, GLOW_GOES);

      context.save();
      context.translate(Math.round(x), Math.round(y));
      drawSide(context, 'behind', turn, glow);
      drawBody(context, index, isMirrored && isInAir, glow);
      drawSide(context, 'front', turn, glow);
      context.restore();
      return true;
    },
  };
}

// Which drawing shows at this place. There is none while he flies.
function getStep(at: number): Step | undefined {
  const takeOff = TAKE_OFF_STEPS.find(({ place }) => at < place);
  return takeOff ?? LANDING_STEPS.findLast(({ place }) => at >= place);
}

function getShare(place: number, { from, to }: { from: number; to: number }): number {
  return gsap.utils.clamp(0, 1, (place - from) / (to - from));
}
