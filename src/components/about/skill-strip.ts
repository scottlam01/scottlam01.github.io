import { getDitherOrder } from '../../badge/dither';
import { createSurface, fillWithArt } from '../../badge/pixel-art';
import { TEXT_FONT, drawText, measureText } from '../../badge/pixel-font';
import { drawGlint } from '../../badge/pixelfx/light';
import { ICON_SIZE, getIconIndex } from '../../content/skill-icons';
import { BLACK } from '../../scene/colors';
import { createPixelGrid, setPixel } from '../../scene/pixel-grid';

const NAME_COLOR = '#b0a8bd';

// All of these are in pixels of the drawing
const NAME_TOP = 4;
const NAME_GAP = 7;
const SKILL_GAP = 26;

// The light: how wide it is, and how many dots there are in each size step
const LIGHT_SIZE = 180;
const DITHER_STEPS = 16;

const GLINT_ARM = 4;
const GLINT_COLORS = { middle: '#ffffff', arm: '#f7dc94', tip: '#e5b544' };

/** Draws all the skills next to each other, so that the drawing can repeat without a seam. */
export function drawSkillStrip(
  names: readonly string[],
  icons: HTMLImageElement,
  pixelSize: number,
): HTMLCanvasElement {
  // Find the place of each icon and name first, because that gives the width
  let width = 0;
  const places = names.map((name) => {
    const iconX = width;
    const nameX = iconX + ICON_SIZE + NAME_GAP;
    width = nameX + measureText(TEXT_FONT, name, 1) + SKILL_GAP;
    return { name, iconX, nameX };
  });

  // Then draw them
  const { canvas, context } = createSurface(width, ICON_SIZE);
  for (const { name, iconX, nameX } of places) {
    const sheetX = getIconIndex(name) * ICON_SIZE;
    context.drawImage(icons, sheetX, 0, ICON_SIZE, ICON_SIZE, iconX, 0, ICON_SIZE, ICON_SIZE);
    drawText(context, { font: TEXT_FONT, text: name, x: nameX, y: NAME_TOP, color: NAME_COLOR });
  }

  // Enlarge the drawing here once, so that the browser doesn't have to while it moves
  const strip = createSurface(width * pixelSize, ICON_SIZE * pixelSize);
  fillWithArt(strip, canvas);
  return strip.canvas;
}

/** Draws a round light that breaks up into dots toward its edge. It is used as a mask. */
export function drawDottedLight(pixelSize: number): HTMLCanvasElement {
  const art = createSurface(LIGHT_SIZE, LIGHT_SIZE);
  const dots = createPixelGrid(art.context, LIGHT_SIZE, LIGHT_SIZE);
  const radius = LIGHT_SIZE / 2;

  for (let y = 0; y < LIGHT_SIZE; y++) {
    for (let x = 0; x < LIGHT_SIZE; x++) {
      // Solid in the middle half, then fewer and fewer dots
      const distance = Math.hypot(x - radius, y - radius) / radius;
      if ((1 - distance) * 2 * DITHER_STEPS > getDitherOrder(x, y)) {
        setPixel(dots, x, y, BLACK);
      }
    }
  }
  art.context.putImageData(dots.imageData, 0, 0);

  const light = createSurface(LIGHT_SIZE * pixelSize, LIGHT_SIZE * pixelSize);
  fillWithArt(light, art.canvas);
  return light.canvas;
}

/** Draws one small star. */
export function drawTwinkle(pixelSize: number): HTMLCanvasElement {
  const size = GLINT_ARM * 2 + 1;
  const { canvas, context } = createSurface(size, size);
  drawGlint(context, GLINT_ARM, GLINT_ARM, GLINT_ARM, GLINT_COLORS);

  const star = createSurface(size * pixelSize, size * pixelSize);
  fillWithArt(star, canvas);
  return star.canvas;
}
