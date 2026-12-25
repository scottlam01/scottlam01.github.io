import { createProgram } from '../spiral/program';
import type { SkyFrame } from './sky-painter';

/** One program with the shape that it draws. */
export interface Brush {
  /** Gets it ready, and hands over the numbers that every shader knows. */
  use(frame: SkyFrame): void;
  setNumbers(name: string, ...numbers: number[]): void;
  setNumber(name: string, value: number): void;
  setWhole(name: string, value: number): void;
  destroy(): void;
}

/** The numbers that a vertex shader reads for each point. */
export interface Points {
  /** What the shader calls them. */
  name: string;
  numbers: Float32Array;
  /** How many numbers belong to one point. */
  size: number;
}

/** Builds the program, and hands it its points. */
export function createBrush(
  gl: WebGL2RenderingContext,
  vertexShader: string,
  fragmentShader: string,
  points?: Points,
): Brush {
  const program = createProgram(gl, vertexShader, fragmentShader);

  // Remember which numbers belong to this program. Without any, the shader counts the points.
  const shape = gl.createVertexArray();
  const buffer = gl.createBuffer();
  gl.bindVertexArray(shape);
  if (points) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, points.numbers, gl.STATIC_DRAW);
    const input = gl.getAttribLocation(program, points.name);
    gl.enableVertexAttribArray(input);
    gl.vertexAttribPointer(input, points.size, gl.FLOAT, false, 0, 0);
  }

  // Looking up a place is slow, so do it once for each name
  const places = new Map<string, WebGLUniformLocation | null>();
  const findPlace = (name: string): WebGLUniformLocation | null => {
    const known = places.get(name);
    if (known !== undefined) {
      return known;
    }
    const place = gl.getUniformLocation(program, name);
    places.set(name, place);
    return place;
  };

  return {
    use(frame) {
      gl.useProgram(program);
      gl.bindVertexArray(shape);
      gl.uniform2f(findPlace('size'), frame.width, frame.height);
      gl.uniform2f(findPlace('center'), frame.centerX, frame.centerY);
      gl.uniform1f(findPlace('feetY'), frame.feetY);
      gl.uniform1f(findPlace('beamTop'), frame.beamTop);
      gl.uniform1f(findPlace('unit'), frame.galaxySize);
      gl.uniform1f(findPlace('time'), frame.time);
      gl.uniform1f(findPlace('climb'), frame.climb);
      gl.uniform1f(findPlace('pass'), frame.pass);
      gl.uniform1f(findPlace('energy'), frame.energy);
      gl.uniform1f(findPlace('beamWidth'), frame.beamWidth);
      gl.uniform1f(findPlace('pixelRatio'), frame.pixelRatio);
    },
    setNumbers(name, ...numbers) {
      const place = findPlace(name);
      if (numbers.length === 2) {
        gl.uniform2fv(place, numbers);
      } else {
        gl.uniform3fv(place, numbers);
      }
    },
    setNumber(name, value) {
      gl.uniform1f(findPlace(name), value);
    },
    setWhole(name, value) {
      gl.uniform1i(findPlace(name), value);
    },
    destroy() {
      gl.deleteVertexArray(shape);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

/** Creates an empty texture that repeats past its edges in these ways. */
export function createTexture(
  gl: WebGL2RenderingContext,
  across: number,
  down: number,
): WebGLTexture {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, across);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, down);
  return texture;
}
