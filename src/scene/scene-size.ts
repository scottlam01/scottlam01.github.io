import {
  BOX_HALF_WIDTH,
  CHARACTER_FEET_ROW,
  EDGE_PADDING,
  PACE_LENGTH,
  SPARK_COLUMN,
  SPARK_ROW,
  WALK_FRAME_COUNT,
} from './constants';

// The pixel size is chosen so that about this many pixels or more fit across and down the stage
const PIXELS_ACROSS = 190;
const PIXELS_DOWN = 175;
const SMALLEST_PIXEL = 2;

// This spot in the drawing of the hand goes in the middle
const HAND_MIDDLE_COLUMN = 47;
const HAND_MIDDLE_ROW = 52;

// The floor sits this far below the middle, and never closer than this to the bottom
const FLOOR_BELOW_MIDDLE = 44;
const FLOOR_ABOVE_BOTTOM = 12;

// Phones and upright tablets: he stands below the text, with this share of the spare room above
// his head and the rest below his feet. The width matches the `md` breakpoint, where the text
// moves to his left.
const WIDE_LAYOUT_MIN_WIDTH = 768;
const SPARE_ROOM_ABOVE_HEAD = 0.4;
const SPACE_BELOW_FEET_PX = 24;

// How far past the middle he walks under the box, as a share of the width of the stage
const OVERSHOOT_SHARE = 0.25;

// The burst was designed for a screen where the furthest corner is this far from the spark
const BURST_DESIGN_REACH = 195;

/** The sizes and places of everything on the stage. They are in pixels of the pixel art. */
export interface SceneSize {
  /** The drawing area in pixels of the pixel art, with the padding on every side. */
  width: number;
  height: number;
  /** Size of one pixel of the pixel art, in CSS pixels. */
  pixelSize: number;
  handLeft: number;
  handTop: number;
  sparkX: number;
  sparkY: number;
  /** How far every pixel is from the spark, row by row. */
  distanceToSpark: Float32Array;
  /** Makes the burst reach the corners of any screen. */
  burstScale: number;
  /** The middle of the stage, where he ends up. */
  middleX: number;
  floorY: number;
  /** Walking drawings from where he starts, out of sight, to the middle. */
  paceCount: number;
  /** How far past the middle he walks at first, in pixels. */
  overshoot: number;
}

/**
 * Works out the pixel size and where everything goes for a stage of this many CSS pixels.
 * `textBottom` is where the text ends, measured from the top of the stage.
 */
export function createSceneSize(
  stageWidth: number,
  stageHeight: number,
  textBottom: number,
): SceneSize {
  // Whole pixel sizes only, so the pixel art stays even
  const pixelSize = Math.max(
    SMALLEST_PIXEL,
    Math.round(Math.min(stageWidth / PIXELS_ACROSS, stageHeight / PIXELS_DOWN)),
  );
  const width = Math.ceil(stageWidth / pixelSize) + 2 * EDGE_PADDING;
  const height = Math.ceil(stageHeight / pixelSize) + 2 * EDGE_PADDING;
  const middleX = width >> 1;
  const middleY = height >> 1;

  // The hand is on the same pixel grid as everything else
  const handLeft = middleX - HAND_MIDDLE_COLUMN;
  const handTop = middleY - HAND_MIDDLE_ROW;
  const sparkX = handLeft + SPARK_COLUMN;
  const sparkY = handTop + SPARK_ROW;

  // Measure once how far each pixel is from the spark, because the burst needs it every frame
  const distanceToSpark = new Float32Array(width * height);
  let furthestDistance = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const distance = Math.hypot(x - sparkX, y - sparkY);
      distanceToSpark[y * width + x] = distance;
      furthestDistance = Math.max(furthestDistance, distance);
    }
  }

  // Pick the floor: between the text and the bottom when the text is above him, otherwise just
  // below the middle
  let floorY: number;
  if (stageWidth < WIDE_LAYOUT_MIN_WIDTH || stageWidth < stageHeight) {
    const rowsBelowFeet = Math.ceil(SPACE_BELOW_FEET_PX / pixelSize) + 2;
    const lowestFloorY = height - EDGE_PADDING - rowsBelowFeet;
    const textBottomY = EDGE_PADDING + Math.ceil(textBottom / pixelSize);
    const spareRows = height - EDGE_PADDING - textBottomY - CHARACTER_FEET_ROW;
    const rowsAboveHead = Math.max(0, Math.round(spareRows * SPARE_ROOM_ABOVE_HEAD));
    floorY = Math.min(lowestFloorY, textBottomY + rowsAboveHead + CHARACTER_FEET_ROW);
  } else {
    floorY = Math.min(height - EDGE_PADDING - FLOOR_ABOVE_BOTTOM, middleY + FLOOR_BELOW_MIDDLE);
  }

  // Count whole rounds of walking. The box starts out of sight, also from under the padding.
  const walkDistance = width / 2 + BOX_HALF_WIDTH;
  const paceCount =
    WALK_FRAME_COUNT * Math.ceil(walkDistance / (WALK_FRAME_COUNT * PACE_LENGTH));

  // He walks past the middle to about three quarters of the stage, in whole paces
  const overshoot =
    PACE_LENGTH * Math.round((stageWidth / pixelSize) * OVERSHOOT_SHARE / PACE_LENGTH);

  return {
    width,
    height,
    pixelSize,
    handLeft,
    handTop,
    sparkX,
    sparkY,
    distanceToSpark,
    burstScale: Math.max(1, furthestDistance / BURST_DESIGN_REACH),
    middleX,
    floorY,
    paceCount,
    overshoot,
  };
}
