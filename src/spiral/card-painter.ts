import { FRAGMENT_SHADER, VERTEX_SHADER } from './shaders';
import {
  CARD_ANGLE,
  CARD_ASPECT,
  EYE_DISTANCE,
  FRONT_TILT,
  LEAN,
  RADIUS,
  STEP_ANGLE,
  STEP_HEIGHT,
  TILT,
} from './shape';

// Each card is this many flat slices, which is enough to look round
const SLICES = 20;

// The pictures are copied to this size first, so that every card has the same shape
const PICTURE_WIDTH = 1200;
const PICTURE_HEIGHT = 675;

/** Where the front card goes on the canvas, in canvas pixels. */
export interface FrontCard {
  x: number;
  y: number;
  height: number;
  /** How tall the soft edge at the top and bottom of the canvas is. */
  fadeHeight: number;
  /** How wide the soft edge on the left is, or 0 where the canvas starts at the screen's edge. */
  fadeLeft: number;
}

/** Paints the cards with WebGL. */
export interface CardPainter {
  /** Hands over the picture of one project. */
  setPicture(index: number, image: HTMLImageElement): void;
  /** Paints the staircase with this position in front. */
  paint(position: number, front: FrontCard): void;
  destroy(): void;
}

/** Creates the painter, or returns null when the browser has no WebGL 2. */
export function createCardPainter(
  canvas: HTMLCanvasElement,
  pictureCount: number,
): CardPainter | null {
  // The shader smooths the edges by itself, so the slower built-in way can stay off
  const gl = canvas.getContext('webgl2', { antialias: false });
  if (!gl || gl.isContextLost()) {
    return null;
  }

  const program = createProgram(gl);
  gl.useProgram(program);
  const slices = createSlices(gl, program);
  const textures = Array.from({ length: pictureCount }, (): WebGLTexture | null => null);
  const findUniform = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    place: findUniform('place'),
    middle: findUniform('middle'),
    scale: findUniform('scale'),
    fade: findUniform('fade'),
  };

  // These stay the same for every card
  gl.uniform1f(findUniform('radius'), RADIUS);
  gl.uniform1f(findUniform('cardAngle'), CARD_ANGLE);
  gl.uniform1f(findUniform('eyeDistance'), EYE_DISTANCE);
  gl.uniform1f(findUniform('tilt'), TILT);
  gl.uniform1f(findUniform('frontTilt'), FRONT_TILT);
  gl.uniform1f(findUniform('lean'), LEAN);
  gl.uniform1f(findUniform('aspect'), CARD_ASPECT);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  return {
    setPicture(index, image) {
      gl.deleteTexture(textures[index]);
      textures[index] = createPicture(gl, image);
    },

    paint(position, { x, y, height, fadeHeight, fadeLeft }) {
      const { width: canvasWidth, height: canvasHeight } = canvas;
      gl.viewport(0, 0, canvasWidth, canvasHeight);
      gl.clear(gl.COLOR_BUFFER_BIT);

      // WebGL counts from -1 to 1 across the canvas, and upward
      gl.uniform2f(uniforms.middle, (x / canvasWidth) * 2 - 1, 1 - (y / canvasHeight) * 2);
      gl.uniform2f(uniforms.scale, (height / canvasWidth) * 2, (height / canvasHeight) * 2);
      gl.uniform3f(uniforms.fade, canvasHeight, fadeHeight, fadeLeft);

      for (const { card, place } of getCardsFromBack(position, pictureCount)) {
        const texture = textures[card];
        if (!texture) {
          continue;
        }
        // The cards are already in order, so depth only counts within one card
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform2f(uniforms.place, -place * STEP_ANGLE, place * STEP_HEIGHT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SLICES + 1) * 2);
      }
    },

    destroy() {
      for (const texture of textures) {
        gl.deleteTexture(texture);
      }
      gl.deleteBuffer(slices);
      gl.deleteProgram(program);
    },
  };
}

// Lists the cards in the order to paint them: the farthest first, so that near ones cover it
function getCardsFromBack(
  position: number,
  cardCount: number,
): Array<{ card: number; place: number }> {
  const cards = [];
  for (let card = 0; card < cardCount; card++) {
    cards.push({ card, place: card - position });
  }
  return cards.sort((a, b) => Math.cos(a.place * STEP_ANGLE) - Math.cos(b.place * STEP_ANGLE));
}

function createProgram(gl: WebGL2RenderingContext): WebGLProgram {
  const program = gl.createProgram();
  const sources = [
    { type: gl.VERTEX_SHADER, source: VERTEX_SHADER },
    { type: gl.FRAGMENT_SHADER, source: FRAGMENT_SHADER },
  ];
  for (const { type, source } of sources) {
    const shader = gl.createShader(type);
    if (!shader) {
      throw new Error('Failed to create a shader for the projects.');
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    // The program keeps the shader for as long as it needs it
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`Failed to link the shaders of the projects: ${gl.getProgramInfoLog(program)}`);
  }
  return program;
}

// One flat card in slices, with 0 to 1 across and down. The shader bends it.
function createSlices(gl: WebGL2RenderingContext, program: WebGLProgram): WebGLBuffer {
  const corners: number[] = [];
  for (let slice = 0; slice <= SLICES; slice++) {
    corners.push(slice / SLICES, 0, slice / SLICES, 1);
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, 'corner');
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  return buffer;
}

function createPicture(gl: WebGL2RenderingContext, image: HTMLImageElement): WebGLTexture {
  // Copy the picture in the shape of a card
  const copy = document.createElement('canvas');
  copy.width = PICTURE_WIDTH;
  copy.height = PICTURE_HEIGHT;
  const context = copy.getContext('2d');
  if (!context) {
    throw new Error('Failed to copy a project picture, because there is no 2D canvas.');
  }
  drawInCard(context, image);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, copy);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // Smaller copies keep the far cards calm while they move
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  return texture;
}

// Draws the picture the way the page shows it. object-fit decides if it fills the card or fits in.
function drawInCard(context: CanvasRenderingContext2D, image: HTMLImageElement) {
  const { objectFit, backgroundColor } = getComputedStyle(image);
  const scaleX = PICTURE_WIDTH / image.naturalWidth;
  const scaleY = PICTURE_HEIGHT / image.naturalHeight;
  const isWhole = objectFit === 'contain';
  const scale = isWhole ? Math.min(scaleX, scaleY) : Math.max(scaleX, scaleY);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;

  context.fillStyle = backgroundColor;
  context.fillRect(0, 0, PICTURE_WIDTH, PICTURE_HEIGHT);
  // A cropped screenshot keeps its top left corner, where most sites have their name
  const left = isWhole ? (PICTURE_WIDTH - width) / 2 : 0;
  const top = isWhole ? (PICTURE_HEIGHT - height) / 2 : 0;
  context.drawImage(image, left, top, width, height);
}
