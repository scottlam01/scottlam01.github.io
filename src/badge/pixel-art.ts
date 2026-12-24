import { getContext } from '../scene/canvas-tools';
import { getShadowColor } from './colors';

/** The style of everything that is drawn on the page. The drawings never take presses. */
export const LAYER_STYLE = 'position:absolute;left:0;top:0;pointer-events:none;';

/** A canvas and the tools to draw on it. */
export interface Surface {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
}

/** Makes an empty canvas that is not on the page yet. */
export function createSurface(width: number, height: number): Surface {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, context: getContext(canvas) };
}

/** Gives a canvas a new size on the page, with as many pixels as the screen has there. */
export function resizeCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  pixelRatio: number,
): void {
  canvas.width = Math.round(width * pixelRatio);
  canvas.height = Math.round(height * pixelRatio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
}

/** Fills a rectangle with one color. */
export function fillBox(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
): void {
  context.fillStyle = color;
  context.fillRect(x, y, width, height);
}

/** Draws a small picture from rows of letters. Letters without a color stay see-through. */
export function drawPicture(
  context: CanvasRenderingContext2D,
  rows: readonly string[],
  left: number,
  top: number,
  colors: Readonly<Record<string, string>>,
): void {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const color = colors[row[x]];
      if (color) {
        fillBox(context, left + x, top + y, 1, 1, color);
      }
    }
  });
}

/** Copies a drawing over the whole canvas, enlarged with hard pixel edges. */
export function fillWithArt({ canvas, context }: Surface, art: HTMLCanvasElement): void {
  context.imageSmoothingEnabled = false;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(art, 0, 0, canvas.width, canvas.height);
}

/** Makes a darker copy of a drawing. */
export function createDarkCopy(art: HTMLCanvasElement, opacity: number): HTMLCanvasElement {
  const { canvas, context } = createSurface(art.width, art.height);
  context.drawImage(art, 0, 0);

  // Darken only the parts that the drawing covers
  context.globalCompositeOperation = 'source-atop';
  fillBox(context, 0, 0, art.width, art.height, getShadowColor(opacity));
  return canvas;
}
