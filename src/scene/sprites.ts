import { getContext } from './canvas-tools';
import { isVisible } from './colors';
import type { PixelGrid } from './pixel-grid';
import { setPixel } from './pixel-grid';

const SPRITE_URLS = {
  hand: '/sprites/hand/snap.png',
  character: '/sprites/character/walk-in.png',
  flyer: '/sprites/character/fly.png',
};

/** A sprite sheet, both as a picture and as readable pixels. */
export interface Sprite {
  image: HTMLImageElement;
  pixels: Uint32Array;
  width: number;
}

export type SpriteSet = Record<keyof typeof SPRITE_URLS, Sprite>;

/** Loads and decodes every sprite sheet of the scene. */
export async function loadSprites(): Promise<SpriteSet> {
  const [hand, character, flyer] = await Promise.all([
    loadSprite(SPRITE_URLS.hand),
    loadSprite(SPRITE_URLS.character),
    loadSprite(SPRITE_URLS.flyer),
  ]);
  return { hand, character, flyer };
}

async function loadSprite(url: string): Promise<Sprite> {
  // Wait until the picture can be drawn without a delay
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (error) {
    throw new Error(`Failed to load the sprite ${url}: ${String(error)}`);
  }

  // Copy it to a canvas once to read its pixels
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = getContext(canvas);
  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, canvas.width, canvas.height);

  return { image, pixels: new Uint32Array(imageData.data.buffer), width: image.width };
}

/** Copies one drawing of a sprite sheet onto a pixel grid, skipping its see-through pixels. */
export function stampSprite(
  grid: PixelGrid,
  sprite: Sprite,
  frame: { index: number; width: number; height: number },
  left: number,
  top: number,
): void {
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const color = sprite.pixels[y * sprite.width + frame.index * frame.width + x];
      if (isVisible(color)) {
        setPixel(grid, left + x, top + y, color);
      }
    }
  }
}
