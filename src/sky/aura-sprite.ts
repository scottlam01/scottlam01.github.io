import { AURA_HEIGHT, AURA_ROOM, AURA_WIDTH, createGlow, drawOrbs, getGlowColor } from './aura';

/** The drawings of the flight on their sheet, cut close to him. */
export const FLYER_CUT: SpriteCut = { sheetWidth: 128, left: 28, top: 34, width: 84, height: 54 };

/** Which part of each drawing on a sheet to use, in pixels. */
export interface SpriteCut {
  /** From one drawing on the sheet to the next. */
  sheetWidth: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Which drawing of him. */
export interface AuraDrawing {
  index: number;
  isMirrored: boolean;
}

/** What to draw now. The place is the middle of him. */
export interface AuraPose extends AuraDrawing {
  x: number;
  y: number;
  /** How far the orbs have turned. */
  turn: number;
}

/** A character with the same glow and orbs as the one above the projects. */
export interface AuraSprite {
  /** One drawing with its glow, but without the orbs. */
  getPicture(drawing: AuraDrawing): HTMLCanvasElement;
  draw(context: CanvasRenderingContext2D, pose: AuraPose): void;
}

/** Puts the glow and the two orbs around the drawings of a sheet. Each glow is only made once. */
export function createAuraSprite(image: HTMLImageElement, cut: SpriteCut): AuraSprite {
  const { sheetWidth, left, top, width, height } = cut;
  const pictures = new Map<string, HTMLCanvasElement>();

  function createPicture({ index, isMirrored }: AuraDrawing): HTMLCanvasElement {
    const body = document.createElement('canvas');
    body.width = width;
    body.height = height;
    const context = body.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new Error('Failed to draw the character, because there is no 2D canvas.');
    }
    if (isMirrored) {
      context.translate(width, 0);
      context.scale(-1, 1);
    }
    context.drawImage(image, index * sheetWidth + left, top, width, height, 0, 0, width, height);

    // The color of the glow lies on his edges
    const drawing = context.getImageData(0, 0, width, height);
    const { picture, rim } = createGlow(drawing.data, cut);
    for (let pixel = 0; pixel < rim.length; pixel++) {
      const color = getGlowColor(pixel % width, width);
      for (let channel = 0; channel < 3; channel++) {
        const at = pixel * 4 + channel;
        drawing.data[at] += (color[channel] - drawing.data[at]) * rim[pixel];
      }
    }
    context.putImageData(drawing, 0, 0);
    context.resetTransform();
    picture.getContext('2d')?.drawImage(body, AURA_ROOM, AURA_ROOM);
    return picture;
  }

  function getPicture(drawing: AuraDrawing): HTMLCanvasElement {
    const key = `${drawing.index} ${drawing.isMirrored}`;
    const picture = pictures.get(key) ?? createPicture(drawing);
    pictures.set(key, picture);
    return picture;
  }

  return {
    getPicture,
    draw(context, { x, y, turn, ...drawing }) {
      const picture = getPicture(drawing);
      context.save();
      context.translate(Math.round(x - AURA_WIDTH / 2), Math.round(y - AURA_HEIGHT / 2));
      drawOrbs(context, turn, 'behind');
      context.drawImage(
        picture,
        Math.round((AURA_WIDTH - picture.width) / 2),
        Math.round((AURA_HEIGHT - picture.height) / 2),
      );
      drawOrbs(context, turn, 'front');
      context.restore();
    },
  };
}
