import { createTexture } from '../sky/brush';
import { createProgram } from '../spiral/program';
import { getCars } from './cars';
import { createLamp } from './lamp';
import { getPeople } from './people';
import type { StreetLines } from './street-lines';
import {
  FULL_VERTEX_SHADER,
  SHOW_FRAGMENT_SHADER,
  SHOW_GRID,
  SHOW_VERTEX_SHADER,
  STREET_FRAGMENT_SHADER,
} from './street-shaders';

/** The pictures of the street in the folder "public", and their names in the shaders. */
export const STREET_PICTURES = [
  { name: 'shops', file: '/street/shops.webp' },
  { name: 'shopsLight', file: '/street/shops-light.webp' },
  { name: 'towersFar', file: '/street/towers-far.webp' },
  { name: 'towersNear', file: '/street/towers-near.webp' },
  { name: 'glow', file: '/street/glow.webp' },
  { name: 'gasFar', file: '/sky/far.webp' },
  { name: 'gasNear', file: '/sky/near.webp' },
  { name: 'people', file: '/street/people.webp' },
  { name: 'carPictures', file: '/street/cars.webp' },
] as const;

/** The rows to draw, in CSS pixels from the top of the canvas. */
export interface StreetView {
  top: number;
  bottom: number;
}

/** The clocks of the street, in seconds. */
export interface StreetTimes {
  /** Since the start of the intro. */
  time: number;
  /** Since he landed. */
  age: number;
  /** Since the street began to appear. */
  shownFor: number;
}

/** Draws the street on its canvas. */
export interface StreetPainter {
  setLines(lines: StreetLines): void;
  /**
   * `mouse` goes from -1 at the left of the screen to 1. Only the rows of `view` are drawn.
   */
  paint(times: StreetTimes, mouse: number, view: StreetView): void;
  destroy(): void;
}

// How far the mouse moves the eye, in his pixels
const MOUSE_REACH = 7;

// Where the highest near and far towers end, in pixels of the street above the shops' feet, and
// how much of the room above the shops they may fill, so that the sky still shows
const TOWER_TOPS = [277, 374];
const TOWER_SHARES = [0.76, 0.98];

// One place for each picture, then the lamp, the finished pixel art and the rain
const LAMP_UNIT = STREET_PICTURES.length;
const STREET_UNIT = LAMP_UNIT + 1;
const RAIN_UNIT = STREET_UNIT + 1;

const SHOW_TILES = SHOW_GRID.columns * SHOW_GRID.rows;

/** Hands the pictures to the graphics card. Gives nothing if the browser has no WebGL. */
export function createStreetPainter(
  canvas: HTMLCanvasElement,
  pictures: ImageBitmap[],
): StreetPainter | null {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl || gl.isContextLost()) {
    return null;
  }

  const street = createProgram(gl, FULL_VERTEX_SHADER, STREET_FRAGMENT_SHADER);
  const show = createProgram(gl, SHOW_VERTEX_SHADER, SHOW_FRAGMENT_SHADER);
  const shape = gl.createVertexArray();
  gl.bindVertexArray(shape);

  // The pictures are pixel art or smooth, and the shaders read both kinds in their own way
  const textures = pictures.map((picture, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    const texture = createTexture(gl, gl.REPEAT, gl.MIRRORED_REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    return texture;
  });
  gl.activeTexture(gl.TEXTURE0 + LAMP_UNIT);
  const lampTexture = createTexture(gl, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0 + STREET_UNIT);
  const streetTexture = createTexture(gl, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
  gl.activeTexture(gl.TEXTURE0 + RAIN_UNIT);
  const rainTexture = createTexture(gl, gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE);
  const target = gl.createFramebuffer();
  gl.enable(gl.SCISSOR_TEST);

  // Tell both programs where to find everything
  const units = [...STREET_PICTURES.map(({ name }) => name), 'lamp', 'street', 'rain'];
  for (const program of [street, show]) {
    gl.useProgram(program);
    for (const [unit, name] of units.entries()) {
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    }
  }
  const moving = [street, show].map((program) => ({
    program,
    time: gl.getUniformLocation(program, 'time'),
    age: gl.getUniformLocation(program, 'age'),
    camera: gl.getUniformLocation(program, 'camera'),
    cars: gl.getUniformLocation(program, 'cars'),
  }));
  const turnsPlace = gl.getUniformLocation(street, 'carTurns');
  const shownForPlace = gl.getUniformLocation(show, 'shownFor');
  const personsPlace = gl.getUniformLocation(show, 'persons');
  const leansPlace = gl.getUniformLocation(show, 'leans');
  let lines: StreetLines | null = null;
  const grid = { columns: 0, rows: 0, top: 0, characterScale: 1 };

  function updateGrid({ width, height, pixelSize, middleX, wallFoot }: StreetLines) {
    // The pixels start in the middle and where the shops stand, so that both lie on whole ones
    const left = Math.ceil(middleX / pixelSize);
    const top = Math.ceil(wallFoot / pixelSize);
    grid.columns = left + Math.ceil((width - middleX) / pixelSize);
    grid.rows = top + Math.ceil((height - wallFoot) / pixelSize);
    grid.top = wallFoot - top * pixelSize;
    return { left, top };
  }

  function setLines(gl: WebGL2RenderingContext, lines: StreetLines) {
    const { pixelRatio, pixelSize, characterPixel, middleX, wallFoot } = lines;
    canvas.width = Math.round(lines.width * pixelRatio);
    canvas.height = Math.round(lines.height * pixelRatio);
    const { left, top } = updateGrid(lines);
    grid.characterScale = characterPixel / pixelSize;

    // The pixel art gets a small picture of its own, with one pixel for each
    gl.activeTexture(gl.TEXTURE0 + STREET_UNIT);
    const { RGBA, TEXTURE_2D, UNSIGNED_BYTE } = gl;
    gl.texImage2D(TEXTURE_2D, 0, RGBA, grid.columns, grid.rows, 0, RGBA, UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, TEXTURE_2D, streetTexture, 0);
    gl.activeTexture(gl.TEXTURE0 + RAIN_UNIT);
    const { R8, RED } = gl;
    gl.texImage2D(TEXTURE_2D, 0, R8, grid.columns, grid.rows, 0, RED, UNSIGNED_BYTE, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, TEXTURE_2D, rainTexture, 0);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);

    const lamp = createLamp(lines);
    gl.activeTexture(gl.TEXTURE0 + LAMP_UNIT);
    gl.texImage2D(TEXTURE_2D, 0, RGBA, RGBA, UNSIGNED_BYTE, lamp.image);

    for (const program of [street, show]) {
      gl.useProgram(program);
      const find = (name: string) => gl.getUniformLocation(program, name);
      gl.uniform1f(find('wallScale'), lines.wallBelowHorizon / pixelSize);
      gl.uniform1f(find('feetScale'), lines.feetBelowHorizon / pixelSize);
    }
    gl.useProgram(street);
    gl.uniform2i(gl.getUniformLocation(street, 'origin'), left, top);
    gl.uniform2i(gl.getUniformLocation(street, 'lampPlace'), lamp.left, lamp.top);
    gl.uniform1f(gl.getUniformLocation(street, 'characterScale'), grid.characterScale);
    const [breakStart, breakEnd] = [lines.stageHeight, lines.height].map(
      (y) => (y - wallFoot) / pixelSize,
    );
    gl.uniform2f(gl.getUniformLocation(street, 'breakUp'), breakStart, breakEnd);
    const [nearSink, farSink] = TOWER_TOPS.map((height, index) =>
      Math.max(0, Math.round(height - top * TOWER_SHARES[index])),
    );
    gl.uniform2f(gl.getUniformLocation(street, 'towerSink'), nearSink, farSink);
    gl.useProgram(show);
    const find = (name: string) => gl.getUniformLocation(show, name);
    gl.uniform2f(find('size'), lines.width, lines.height);
    gl.uniform1f(find('pixelRatio'), pixelRatio);
    gl.uniform1f(find('pixelSize'), pixelSize);
    gl.uniform2f(find('gridStart'), middleX - left * pixelSize, wallFoot - top * pixelSize);
    gl.uniform2f(find('middle'), middleX, wallFoot);
    gl.uniform1f(find('nameBottom'), lines.nameBottom);
    gl.uniform1f(find('personPixel'), lines.personPixel);
    gl.uniform1f(find('stageHeight'), lines.stageHeight);
  }

  // The rows of a picture that the window shows, so that nobody works on the others
  function getRows(isStreet: boolean, lines: StreetLines, view: StreetView) {
    const { height, pixelSize, pixelRatio } = lines;
    const top = Math.max(0, view.top);
    const bottom = Math.max(top, Math.min(height, view.bottom));
    if (isStreet) {
      // The first row of the pixel art is the top one
      const first = Math.max(0, Math.floor((top - grid.top) / pixelSize) - 1);
      const end = Math.min(grid.rows, Math.ceil((bottom - grid.top) / pixelSize) + 1);
      return { first, count: Math.max(0, end - first) };
    }
    // The first row of the canvas is the bottom one
    const first = Math.max(0, Math.floor((height - bottom) * pixelRatio));
    const end = Math.min(canvas.height, Math.ceil((height - top) * pixelRatio) + 1);
    return { first, count: Math.max(0, end - first) };
  }

  return {
    setLines(newLines) {
      lines = newLines;
      setLines(gl, newLines);
    },
    paint({ time, age, shownFor }, mouse, view) {
      // Only whole steps, or the pixels would wobble
      const camera = Math.round(mouse * MOUSE_REACH * grid.characterScale);
      if (!lines) {
        return;
      }
      const people = getPeople(lines, time, camera * lines.pixelSize);
      gl.useProgram(show);
      gl.uniform1f(shownForPlace, shownFor);
      gl.uniform4fv(personsPlace, people.places);
      gl.uniform1fv(leansPlace, people.leans);
      const cars = getCars(lines, time, camera);
      gl.useProgram(street);
      gl.uniform1fv(turnsPlace, cars.turns);

      for (const { program, ...places } of moving) {
        gl.useProgram(program);
        gl.uniform1f(places.time, time);
        gl.uniform1f(places.age, age);
        gl.uniform1f(places.camera, camera);
        gl.uniform4fv(places.cars, cars.places);
        const isStreet = program === street;
        gl.bindFramebuffer(gl.FRAMEBUFFER, isStreet ? target : null);
        const columns = isStreet ? grid.columns : canvas.width;
        gl.viewport(0, 0, columns, isStreet ? grid.rows : canvas.height);
        const { first, count } = getRows(isStreet, lines, view);
        gl.scissor(0, first, columns, count);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, isStreet ? 1 : SHOW_TILES);
      }
    },
    destroy() {
      for (const texture of [...textures, lampTexture, streetTexture, rainTexture]) {
        gl.deleteTexture(texture);
      }
      gl.deleteFramebuffer(target);
      gl.deleteVertexArray(shape);
      gl.deleteProgram(street);
      gl.deleteProgram(show);
    },
  };
}
