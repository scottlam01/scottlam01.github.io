import {
  CARD_WIDTH,
  CLIP_ABOVE_CARD,
  CLIP_HEIGHT,
  CLIP_WIDTH,
  STRAP_TILE_HEIGHT,
  STRAP_TILE_WIDTH,
} from './constants';
import {
  DARK_PURPLE,
  getShadowColor,
  LIGHT_PURPLE,
  PAPER,
  PURPLE,
  SHADED_PURPLE,
  STEEL,
} from './colors';
import { isInSlot } from './card-shape';
import { createDarkCopy, createSurface, drawPicture } from './pixel-art';

// The ribbon has a lit side, a plain middle and a shaded side
const STRAP_TILE = [
  'srpppppppqqs',
  'sppppppppqqs',
  'spppppqppqqs',
  'srpppppppqqs',
  'sppppppppqqs',
  'sppqpppppqqs',
];
const PURPLES = { r: LIGHT_PURPLE, p: PURPLE, q: SHADED_PURPLE, s: DARK_PURPLE };

// A steel snap hook with a purple button. Its left arm hangs in front of the card and its right
// arm behind it.
const CLIP = [
  '.kkkkkkkkkkkkkkkk.',
  'khhhhllllllllgggmk',
  'khlllllllllllllgmk',
  'klggggggggggggggmk',
  'klkkkkkkkkkkkkkkmk',
  'kggggggggggggggmdk',
  'kmmmmmmmmmmmmmmddk',
  '.kkkkkkkkkkkkkkkk.',
  '....khhllgggmk....',
  '...khhlllgggmmk...',
  '..khhllssssgggmk..',
  '..khllsrppqsggmk..',
  '..khllspppqsggmk..',
  '..khllsppqqsggmk..',
  '..khlllssssgggmk..',
  '..khlllgggggggmk..',
  '..khllgkkkkkggmk..',
  '..khlgk....kggmk..',
  '..khlgk....kggmk..',
  '..khlgk....khgmk..',
  '..khlgk....khgmk..',
  '..khlgk....khgmk..',
  '..khlgk....khgmk..',
  '..khlgk....khgmk..',
  '..khlgk....khgmk..',
  '..khlgk....khgmk..',
  '..klggkkkkkklgmk..',
  '..klgggggggggmmk..',
  '..kkmmmmmmmmddkk..',
  '...kkkkkkkkkkkk...',
];
const CLIP_COLORS = {
  ...PURPLES,
  k: '#16131f',
  d: '#3b3449',
  m: '#746c86',
  g: STEEL,
  l: '#d6d0de',
  h: PAPER,
};

const FAR_STRAP_DARKNESS = 0.38;
const ARM_SHADOW_OPACITY = 0.38;
const ARM_SHADOW_WIDTH = 2;

/** The drawings of the strap and the clip. */
export interface LanyardArt {
  /** The two halves of the strap. The far one is darker. */
  nearStrap: HTMLCanvasElement;
  farStrap: HTMLCanvasElement;
  /** The clip as it is seen on the card, with its right arm hidden behind the card. */
  clipFace: HTMLCanvasElement;
  /** The part of the clip that the card never covers. It gives the clip its thickness. */
  clipCore: HTMLCanvasElement;
}

/** Draws the strap and the clip. */
export function createLanyardArt(): LanyardArt {
  // The repeating piece of the ribbon
  const strap = createSurface(STRAP_TILE_WIDTH, STRAP_TILE_HEIGHT);
  drawPicture(strap.context, STRAP_TILE, 0, 0, PURPLES);

  // The clip goes through the slot, so each version leaves out what the card would cover
  const clipFace = createThreadedClip((x) => x >= CLIP_WIDTH / 2);
  addArmShadow(clipFace.context);
  const clipCore = createThreadedClip(() => true);

  return {
    nearStrap: strap.canvas,
    farStrap: createDarkCopy(strap.canvas, FAR_STRAP_DARKNESS),
    clipFace: clipFace.canvas,
    clipCore: clipCore.canvas,
  };
}

// Draws the clip without the hidden columns, wherever the card is in front of them
function createThreadedClip(isHidden: (x: number) => boolean) {
  const clip = createSurface(CLIP_WIDTH, CLIP_HEIGHT);
  drawPicture(clip.context, CLIP, 0, 0, CLIP_COLORS);

  for (let y = CLIP_ABOVE_CARD; y < CLIP_HEIGHT; y++) {
    for (let x = 0; x < CLIP_WIDTH; x++) {
      if (isOverCard(x, y) && isHidden(x)) {
        clip.context.clearRect(x, y, 1, 1);
      }
    }
  }
  return clip;
}

// Tells whether there is card, and not the slot, behind a pixel of the clip
function isOverCard(x: number, y: number): boolean {
  const cardX = (CARD_WIDTH - CLIP_WIDTH) / 2 + x;
  const cardY = y - CLIP_ABOVE_CARD;
  return cardY >= 0 && !isInSlot(cardX, cardY);
}

// A thin shadow on the card, to the right of the front arm
function addArmShadow(context: CanvasRenderingContext2D) {
  // Read the pixels first, so that the shadow doesn't cast a shadow of its own
  const pixels = context.getImageData(0, 0, CLIP_WIDTH, CLIP_HEIGHT).data;
  const isDrawn = (x: number, y: number) => pixels[(y * CLIP_WIDTH + x) * 4 + 3] > 0;

  context.fillStyle = getShadowColor(ARM_SHADOW_OPACITY);
  for (let y = CLIP_ABOVE_CARD; y < CLIP_HEIGHT; y++) {
    for (let x = 1; x < CLIP_WIDTH / 2; x++) {
      if (isOverCard(x, y) && !isDrawn(x, y) && isDrawn(x - 1, y)) {
        context.fillRect(x, y, ARM_SHADOW_WIDTH, 1);
      }
    }
  }
}
