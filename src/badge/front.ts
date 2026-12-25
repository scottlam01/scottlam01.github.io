import { EYES } from '../scene/entrance-steps';
import { getIdleIndex } from '../scene/layers/idle';
import { CARD_HEIGHT, CARD_WIDTH, CLIP_ABOVE_CARD } from './constants';
import { DARK_PURPLE, INK, PAPER, PAPER_LINE } from './colors';
import { drawBlankCard } from './card-shape';
import { getDitherOrder } from './dither';
import { drawAddress } from './links';
import { createSurface, fillBox } from './pixel-art';
import { BIG_FONT, drawText, TEXT_FONT } from './pixel-font';

const HEADER_HEIGHT = 25;
const CARD_MIDDLE = CARD_WIDTH / 2;

// The photo, and the light purples behind him from dark to bright
const PHOTO = { left: 21, top: 34, width: 62, height: 59 };
const PHOTO_COLORS = ['#8f86b8', '#a89fd0', '#c9b3ff', '#e2d6ff'];

// The part of the photo where two purples mix. The rest of each band is one flat color.
const PHOTO_BLEND = 0.5;

// The width of one drawing on the character's idle sheet, and the row that his eyes are in
const SPRITE_FRAME_WIDTH = 44;
const SPRITE_EYE_ROW = 20;

// The part of a drawing that fits in the photo, and how much larger it is shown there
const PORTRAIT = { left: 4, top: 4, width: 31, height: 28 };
const PORTRAIT_SCALE = 2;
const PORTRAIT_TOP = 37;

/** How far his eyes in the photo are below the top of the clip, in art pixels. */
export const EYES_BELOW_CLIP: number =
  CLIP_ABOVE_CARD + PORTRAIT_TOP + (SPRITE_EYE_ROW - PORTRAIT.top) * PORTRAIT_SCALE;

// The widths of the barcode's lines and gaps in turn. It is only for show and can't be scanned.
const BARCODE = { left: 12, top: 115, width: 80, height: 14 };
const BARCODE_PATTERN = '2112312113122113211231121321123121132112211321312112';
const BARCODE_WIDEST_GAP = 2;

/** The front of the card, with him in the photo. */
export interface Front {
  canvas: HTMLCanvasElement;
  /** Goes up every time the front looks different. */
  getVersion(): number;
  /** Moves his animation on. `eyes` is one of EYES. */
  update(seconds: number, eyes: number): void;
}

/** Draws the front of the card. He breathes, blinks and looks around in his photo. */
export function createFront(character: HTMLImageElement): Front {
  const card = createFrontCard();
  const { canvas, context } = createSurface(card.width, card.height);
  context.imageSmoothingEnabled = false;
  let idleTimeMs = 0;
  let shownIndex: number | null = null;
  let version = 0;

  // The character on the stage idles the same way
  function update(seconds: number, eyes: number) {
    idleTimeMs += seconds * 1000;
    const index = getIdleIndex(idleTimeMs, eyes);
    if (index === shownIndex) {
      return;
    }
    shownIndex = index;
    version++;

    // Copy the card, then put this drawing of him in the photo
    context.drawImage(card, 0, 0);
    context.drawImage(
      character,
      index * SPRITE_FRAME_WIDTH + PORTRAIT.left,
      PORTRAIT.top,
      PORTRAIT.width,
      PORTRAIT.height,
      PHOTO.left,
      PORTRAIT_TOP,
      PORTRAIT.width * PORTRAIT_SCALE,
      PORTRAIT.height * PORTRAIT_SCALE,
    );
  }

  update(0, EYES.normal);
  return { canvas, getVersion: () => version, update };
}

// Everything on the front that doesn't move
function createFrontCard(): HTMLCanvasElement {
  const { canvas, context } = createSurface(CARD_WIDTH, CARD_HEIGHT);
  drawBlankCard(context, HEADER_HEIGHT);

  // His role in the header, above a darker line
  fillBox(context, 2, 1 + HEADER_HEIGHT, CARD_WIDTH - 4, 1, DARK_PURPLE);
  drawText(context, {
    font: TEXT_FONT,
    text: 'Full-stack developer',
    x: CARD_MIDDLE,
    y: 16,
    color: PAPER,
    isCentered: true,
  });

  // The photo's frame, with a soft line under it
  const { left, top, width, height } = PHOTO;
  fillBox(context, left - 1, top, width + 2, height + 2, PAPER_LINE);
  fillBox(context, left - 1, top - 1, width + 2, height + 2, INK);
  drawPhotoBackground(context);

  // His name
  drawText(context, {
    font: BIG_FONT,
    text: 'Scott Lam',
    x: CARD_MIDDLE,
    y: 100,
    color: INK,
    letterGap: 2,
    isCentered: true,
  });

  // The barcode, with the address of his GitHub page under it
  drawBarcode(context);
  drawAddress(context);

  return canvas;
}

// The background gets darker towards the bottom and the sides, in flat bands with dotted seams
function drawPhotoBackground(context: CanvasRenderingContext2D) {
  const { left, top, width, height } = PHOTO;
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      // Find the two colors this pixel lies between
      const brightness = 0.95 - (y - top) / 75 - Math.abs(x - CARD_MIDDLE) / 150;
      const position = Math.max(0, brightness) * (PHOTO_COLORS.length - 1);
      const colorIndex = Math.floor(position);

      // Pick the brighter one more often the closer it is
      const share = (position - colorIndex - 0.5) / PHOTO_BLEND + 0.5;
      const isBrighter = share > (getDitherOrder(x, y) + 0.5) / 16;
      fillBox(context, x, y, 1, 1, PHOTO_COLORS[colorIndex + (isBrighter ? 1 : 0)]);
    }
  }
}

function drawBarcode(context: CanvasRenderingContext2D) {
  const { left, top, width, height } = BARCODE;

  // Lines and gaps take turns until the space is full
  let x = 0;
  for (let i = 0; x < width; i++) {
    const thickness = Number(BARCODE_PATTERN[i % BARCODE_PATTERN.length]);
    const isLine = i % 2 === 0;
    if (isLine) {
      fillBox(context, left + x, top, Math.min(thickness, width - x), height, INK);
      x += thickness;
    } else {
      x += Math.min(thickness, BARCODE_WIDEST_GAP);
    }
  }

  // Always end on a line
  fillBox(context, left + width - 1, top, 1, height, INK);
}
