import { EDGE_PADDING } from '../scene/constants';
import type { SceneSize } from '../scene/scene-size';

// Rows of his pixels. His eyes are this far above the floor. Everyone on the street is about as
// tall, so this is also how high the horizon is.
const EYE_HEIGHT = 58;

// How far below the horizon the shops stand
const WALL_FOOT = 19;

// The pixels of the street are this part of his pixels, about as fine as the sea in the projects
const PIXEL_PART = 0.4;

// The shop signs start this many pixels of the street above the ground
const SIGNS_ABOVE_GROUND = 80;

// The people behind him are drawn with smaller pixels than his, as they are further away. Their
// eyes are this many of their pixels above their feet.
const PERSON_PIXEL_PART = 0.6;
const PERSON_EYE_HEIGHT = 80;

// The people walk on this part of the sidewalk, in rows of his pixels below the horizon. The curb
// ends at 37, and the lamp and the cat stand at 52 and 53. The path is where the eyes of the people
// are about on the horizon, so that nobody looks like a giant.
const PATH = { farthest: 39, nearest: 43, depth: 8 };

// More canvas pixels than this for each CSS pixel only cost time
const MOST_DETAIL = 2;

/** Where the street goes. Lengths are in CSS pixels, from the top left corner of the stage. */
export interface StreetLines {
  width: number;
  /** Of the canvas, which goes on below the stage. */
  height: number;
  /** Where the stage ends. From here on the sidewalk breaks up. */
  stageHeight: number;
  /** Canvas pixels for each CSS pixel. */
  pixelRatio: number;
  /** Size of one pixel of the street. */
  pixelSize: number;
  /** Size of one of his pixels. */
  characterPixel: number;
  middleX: number;
  /** The first row of the ground, where the shops stand. */
  wallFoot: number;
  /** From the horizon down to where the shops stand, and to his feet. */
  wallBelowHorizon: number;
  feetBelowHorizon: number;
  nameBottom: number;
  signsTop: number;
  /** Size of one pixel of the people behind him. */
  personPixel: number;
  /** The first and the last row that they walk on. */
  pathTop: number;
  pathBottom: number;
}

/** Works out where the street goes, so that it fits the place where he stands. */
export function getStreetLines(
  stage: HTMLElement,
  canvas: HTMLElement,
  { pixelSize: characterPixel, middleX, floorY, nameBottomY }: SceneSize,
): StreetLines {
  // On very sharp screens, each canvas pixel covers a whole number of screen pixels
  const ratio = window.devicePixelRatio;
  const pixelRatio = ratio / Math.ceil(ratio / MOST_DETAIL);
  const canvasPixels = Math.max(1, Math.round(characterPixel * PIXEL_PART * pixelRatio));
  const pixelSize = canvasPixels / pixelRatio;
  const personPixel =
    Math.max(1, Math.round(characterPixel * PERSON_PIXEL_PART * pixelRatio)) / pixelRatio;
  const horizon = floorY - EDGE_PADDING - EYE_HEIGHT;
  const middleOfPath = (PERSON_EYE_HEIGHT * personPixel) / characterPixel;
  const pathStart = middleOfPath - PATH.depth / 2;
  const pathTop = horizon + Math.max(PATH.farthest, Math.min(PATH.nearest, pathStart));
  const wallFoot = (horizon + WALL_FOOT) * characterPixel;
  return {
    width: stage.clientWidth,
    height: canvas.clientHeight,
    stageHeight: stage.clientHeight,
    pixelRatio,
    pixelSize,
    characterPixel,
    middleX: (middleX - EDGE_PADDING) * characterPixel,
    wallFoot,
    wallBelowHorizon: WALL_FOOT * characterPixel,
    feetBelowHorizon: EYE_HEIGHT * characterPixel,
    nameBottom: (nameBottomY - EDGE_PADDING) * characterPixel,
    signsTop: wallFoot - SIGNS_ABOVE_GROUND * pixelSize,
    personPixel,
    pathTop: pathTop * characterPixel,
    pathBottom: (pathTop + PATH.depth) * characterPixel,
  };
}
