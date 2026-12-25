import { getContext } from './canvas-tools';
import { isVisible } from './colors';
import type { PixelGrid } from './pixel-grid';
import { setPixel } from './pixel-grid';

const SPRITE_URLS = {
  hand: '/sprites/hand/snap.webp',
  handFront: '/sprites/hand/snap-front.webp',
  flyer: '/sprites/character/fly.webp',
  boxWalk: '/sprites/character/box-walk.webp',
  boxFly: '/sprites/character/box-fly.webp',
  jump: '/sprites/character/jump.webp',
  mouth: '/sprites/character/mouth.webp',
  idle: '/sprites/character/idle.webp',
};

/** A sprite sheet, both as a picture and as readable pixels. */
export interface Sprite {
  image: HTMLImageElement;
  pixels: Uint32Array;
  width: number;
}

/** Every sprite sheet of the scene, by name. */
export type SpriteSet = Record<keyof typeof SPRITE_URLS, Sprite>;

/** Loads and decodes every sprite sheet of the scene. */
export async function loadSprites(): Promise<SpriteSet> {
  const [hand, handFront, flyer, boxWalk, boxFly, jump, mouth, idle] = await Promise.all([
    loadSprite(SPRITE_URLS.hand),
    loadSprite(SPRITE_URLS.handFront),
    loadSprite(SPRITE_URLS.flyer),
    loadSprite(SPRITE_URLS.boxWalk),
    loadSprite(SPRITE_URLS.boxFly),
    loadSprite(SPRITE_URLS.jump),
    loadSprite(SPRITE_URLS.mouth),
    loadSprite(SPRITE_URLS.idle),
  ]);
  return { hand, handFront, flyer, boxWalk, boxFly, jump, mouth, idle };
}

async function loadSprite(url: string): Promise<Sprite> {
  // Wait until the picture can be drawn without a delay
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
  } catch (error: unknown) {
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
