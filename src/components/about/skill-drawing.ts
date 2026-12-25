import { createSurface, fillWithArt } from '../../badge/pixel-art';
import { TEXT_FONT, drawText, measureText } from '../../badge/pixel-font';
import { ICON_SIZE, getIconIndex } from '../../content/skill-icons';

const NAME_COLOR = '#b0a8bd';

// All of these are in pixels of the drawing
const NAME_TOP = 4;
const NAME_GAP = 7;

/** Draws a skill: its icon with its name beside it. */
export function drawSkill(
  name: string,
  icons: HTMLImageElement,
  pixelSize: number,
): HTMLCanvasElement {
  const nameX = ICON_SIZE + NAME_GAP;
  const width = nameX + measureText(TEXT_FONT, name, 1);
  const { canvas, context } = createSurface(width, ICON_SIZE);
  const sheetX = getIconIndex(name) * ICON_SIZE;
  context.drawImage(icons, sheetX, 0, ICON_SIZE, ICON_SIZE, 0, 0, ICON_SIZE, ICON_SIZE);
  drawText(context, { font: TEXT_FONT, text: name, x: nameX, y: NAME_TOP, color: NAME_COLOR });

  // Enlarge the drawing here once, so that the browser doesn't have to while it moves
  const skill = createSurface(width * pixelSize, ICON_SIZE * pixelSize);
  fillWithArt(skill, canvas);
  return skill.canvas;
}
