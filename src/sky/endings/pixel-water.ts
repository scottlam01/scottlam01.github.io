import type { Brush } from '../brush';
import { createBrush, createTexture } from '../brush';
import type { SkyFrame } from '../sky-painter';
import {
  PIXEL_WATER_FRAGMENT_SHADER,
  PIXEL_WATER_SHOW_SHADER,
  PIXEL_WATER_VERTEX_SHADER,
} from './pixelfx/water';
import { SEA_VERTEX_SHADER } from './sea-shaders';

/** Water in pixel art. */
export interface PixelWater {
  /** Works out the colors. It needs a drawing of its own, so call it before the sky is painted. */
  prepare(frame: SkyFrame, pixelSize: number, setNumbers: (brush: Brush) => void): void;
  /** Puts it into the sky. */
  paint(frame: SkyFrame): void;
  destroy(): void;
}

/**
 * Creates the water. Its pixels are larger than those of the screen, so it is drawn on a small
 * picture first, with one pixel for each. That is many times less work than drawing it at
 * full size.
 */
export function createPixelWater(gl: WebGL2RenderingContext): PixelWater {
  const water = createBrush(gl, PIXEL_WATER_VERTEX_SHADER, PIXEL_WATER_FRAGMENT_SHADER);
  const show = createBrush(gl, SEA_VERTEX_SHADER, PIXEL_WATER_SHOW_SHADER);
  const picture = createTexture(gl, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
  const target = gl.createFramebuffer();
  const grid = { left: 0, top: 0, columns: 0, rows: 0, pixelSize: 1 };

  // The pixels of the picture lie on the same grid as toPixel in the shaders
  function updateGrid({ width, height, centerX, centerY, pixelRatio }: SkyFrame, size: number) {
    const getStart = (center: number) => {
      const origin = Math.floor(center * pixelRatio) / pixelRatio;
      return origin - Math.ceil(origin / size) * size;
    };
    grid.pixelSize = size;
    grid.left = getStart(centerX);
    grid.top = getStart(centerY);

    // One more on each side, for the pixels that the edges of the screen cut
    const columns = Math.ceil(width / size) + 1;
    const rows = Math.ceil(height / size) + 1;
    if (columns !== grid.columns || rows !== grid.rows) {
      grid.columns = columns;
      grid.rows = rows;
      gl.bindTexture(gl.TEXTURE_2D, picture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        columns,
        rows,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        null,
      );
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        picture,
        0,
      );
    }
  }

  return {
    prepare(frame, pixelSize, setNumbers) {
      gl.activeTexture(gl.TEXTURE0);
      updateGrid(frame, pixelSize);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, grid.columns, grid.rows);
      gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      water.use(frame);
      setNumbers(water);
      water.setNumbers('gridStart', grid.left, grid.top);
      water.setNumbers('gridSize', grid.columns * pixelSize, grid.rows * pixelSize);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    },

    paint(frame) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, picture);
      show.use(frame);
      show.setWhole('picture', 0);
      show.setNumber('pixelSize', grid.pixelSize);
      show.setNumbers('gridStart', grid.left, grid.top);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },

    destroy() {
      water.destroy();
      show.destroy();
      gl.deleteTexture(picture);
      gl.deleteFramebuffer(target);
    },
  };
}
