import { createBrush, createTexture } from './brush';
import { DRAWING_WIDTH } from './character-frames';
import type { Ending } from './endings';
import {
  GAS_LAYERS,
  getLeftPull,
  getMouseShift,
  getPicturePlace,
  getScreensAbove,
} from './gas-layers';
import { NOISE_SIZE } from './noise-picture';
import {
  BEAM_FRAGMENT_SHADER,
  BEAM_VERTEX_SHADER,
  GAS_FRAGMENT_SHADER,
  GAS_GRID,
  GAS_VERTEX_SHADER,
  LOOSE_VERTEX_SHADER,
  POINT_FRAGMENT_SHADER,
} from './shaders';
import { createLooseStars, STAR_SIZE } from './stars';

const BOX_CORNERS = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
const GAS_POINT_COUNT = GAS_GRID.columns * GAS_GRID.rows * 6;

/** A click or a tap on the sky. */
export interface Tap {
  /** Its place in CSS pixels, counted from the middle of the galaxy. */
  x: number;
  y: number;
  /** How many seconds ago it was. */
  age: number;
}

/** What one drawing of the sky needs. Lengths are in CSS pixels. */
export interface SkyFrame {
  width: number;
  height: number;
  pixelRatio: number;
  /** How much of the height the window shows, with some room. Nothing below it gets drawn. */
  shownHeight: number;
  /** The middle of the galaxy, from the top left corner. */
  centerX: number;
  centerY: number;
  /** How far down the character ends. He floats above the middle of the galaxy. */
  feetY: number;
  /** Half the width of the galaxy. */
  galaxySize: number;
  /** Where the beam starts, or 0 when that is above the screen. */
  beamTop: number;
  /** Half the width of the beam. */
  beamWidth: number;
  characterWidth: number;
  characterHeight: number;
  /** The part of the galaxy's stars to draw, from 0 to 1. */
  starShare: number;
  /** Seconds that the sky has been moving. */
  time: number;
  /** How far the visitor climbed, from 0 at the first project to 1 at the last. */
  climb: number;
  /** How many screens the section still has to go before it stands still, or has gone since. */
  pass: number;
  /** How much the visitor scrolls now, from 0 to 1. It rises fast and calms down slowly. */
  energy: number;
  /** The places where the visitor touched the sky lately, with the newest first. */
  taps: Tap[];
  /** The mouse, from -1 to 1 across and down the window. */
  mouseX: number;
  mouseY: number;
  isWide: boolean;
  /** False while the galaxy is not on the screen, so that nobody draws it for nothing. */
  hasGalaxy: boolean;
}

/** Paints the sky with WebGL. */
export interface SkyPainter {
  /** Hands over one picture of the gas, in the order of GAS_LAYERS. */
  setPicture(index: number, picture: ImageBitmap): void;
  /** Hands over the shadow of the character. character-frames.ts explains its numbers. */
  setShadow(shadow: Uint8Array): void;
  paint(frame: SkyFrame): void;
  destroy(): void;
}

/**
 * Creates the painter, or returns null when the browser has no WebGL 2.
 *
 * @param noisePicture The noise that the streaks of the beam are made of.
 * @param createEnding Creates what the beam ends in, at the bottom of the projects.
 */
export function createSkyPainter(
  canvas: HTMLCanvasElement,
  noisePicture: Uint8Array,
  createEnding: (gl: WebGL2RenderingContext) => Ending,
): SkyPainter | null {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: 'high-performance',
  });
  if (!context || context.isContextLost()) {
    return null;
  }
  const gl = context;

  const { numbers: looseStars, starCount, sparkCount } = createLooseStars();

  const gas = createBrush(gl, GAS_VERTEX_SHADER, GAS_FRAGMENT_SHADER);
  const beam = createBrush(gl, BEAM_VERTEX_SHADER, BEAM_FRAGMENT_SHADER, {
    name: 'corner',
    numbers: BOX_CORNERS,
    size: 2,
  });
  const ending = createEnding(gl);
  const loose = createBrush(gl, LOOSE_VERTEX_SHADER, POINT_FRAGMENT_SHADER, {
    name: 'star',
    numbers: looseStars,
    size: STAR_SIZE,
  });
  const textures = GAS_LAYERS.map(() => createTexture(gl, gl.CLAMP_TO_EDGE, gl.MIRRORED_REPEAT));
  const noise = createTexture(gl, gl.REPEAT, gl.REPEAT);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.R8,
    NOISE_SIZE,
    NOISE_SIZE,
    0,
    gl.RED,
    gl.UNSIGNED_BYTE,
    noisePicture,
  );

  const shadowTexture = createTexture(gl, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
  let lastShadow: Uint8Array | null = null;

  // Light adds up, so the stars and the beam brighten whatever is behind them
  gl.blendFunc(gl.ONE, gl.ONE);

  function paintGas(frame: SkyFrame) {
    gas.use(frame);
    const { scale, start } = getPicturePlace(frame);
    gas.setNumbers('pictureWidth', scale, start, getLeftPull(frame));
    GAS_LAYERS.forEach((layer, index) => {
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.bindTexture(gl.TEXTURE_2D, textures[index]);
      gas.setWhole(layer.name, index);
      gas.setNumbers(
        `${layer.name}Place`,
        layer.screens,
        getScreensAbove(layer, frame),
        getMouseShift(layer, frame),
      );
    });
    gl.drawArrays(gl.TRIANGLES, 0, GAS_POINT_COUNT);
  }

  function paintBeam(frame: SkyFrame) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, noise);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
    beam.use(frame);
    beam.setWhole('noisePicture', 0);
    beam.setWhole('shadow', 1);
    beam.setNumbers('footShape', ending.footFlatness, ending.footSoftness, 0);
    beam.setNumbers('characterSize', frame.characterWidth, frame.characterHeight);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function paintAll(frame: SkyFrame) {
    gl.disable(gl.BLEND);
    paintGas(frame);

    gl.enable(gl.BLEND);
    loose.use(frame);
    gl.drawArrays(gl.POINTS, 0, starCount);
    if (!frame.hasGalaxy) {
      return;
    }
    ending.paint(frame);
    paintBeam(frame);

    // The sparks come after the stars in the same list
    loose.use(frame);
    gl.drawArrays(gl.POINTS, starCount, sparkCount);
    ending.paintOver?.(frame);
  }

  return {
    setPicture(index, picture) {
      gl.bindTexture(gl.TEXTURE_2D, textures[index]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    },

    setShadow(shadow) {
      if (shadow === lastShadow) {
        return;
      }
      lastShadow = shadow;
      gl.bindTexture(gl.TEXTURE_2D, shadowTexture);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        DRAWING_WIDTH,
        1,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        shadow,
      );
    },

    paint(frame) {
      if (frame.hasGalaxy) {
        ending.prepare?.(frame);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      const rows = Math.min(canvas.height, Math.ceil(frame.shownHeight * frame.pixelRatio));
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, canvas.height - rows, canvas.width, rows);
      paintAll(frame);
      gl.disable(gl.SCISSOR_TEST);
    },

    destroy() {
      for (const texture of [...textures, noise, shadowTexture]) {
        gl.deleteTexture(texture);
      }
      for (const brush of [gas, beam, loose, ending]) {
        brush.destroy();
      }
    },
  };
}
