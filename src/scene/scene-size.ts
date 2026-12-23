import {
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

// The hand is drawn a bit smaller than the rest. This spot in its drawing goes in the middle.
const HAND_SCALE = 0.78;
const HAND_MIDDLE_COLUMN = 60;
const HAND_MIDDLE_ROW = 84;

// The floor sits this far below the middle, and never closer than this to the bottom
const FLOOR_BELOW_MIDDLE = 44;
const FLOOR_ABOVE_BOTTOM = 12;

// Phones and upright tablets: he stands below the text, with this share of the spare room above
// his head and the rest below his feet. The width matches the `md` breakpoint, where the text
// moves to his left.
const WIDE_LAYOUT_MIN_WIDTH = 768;
const SPARE_ROOM_ABOVE_HEAD = 0.4;
const SPACE_BELOW_FEET_PX = 24;

// The burst was designed for a screen where the furthest corner is this far from the spark
const BURST_DESIGN_REACH = 195;

export interface SceneSize {
  /** The drawing area in pixels of the pixel art, with the padding on every side. */
  width: number;
  height: number;
  /** Size of one pixel of the pixel art, in CSS pixels. */
  pixelSize: number;
  /** Size of one pixel of the hand, compared with the other pixels. */
  handScale: number;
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
  paceCount: number;
}

/**
 * Works out the pixel size and where everything goes for a stage of this many CSS pixels.
 * `textBottom` is where the text ends, measured from the top of the stage.
 */
export function createSceneSize(
  stageWidth: number,
  stageHeight: number,
  textBottom: number,
  devicePixelRatio: number,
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

  // The hand is smaller, but still lands on whole screen pixels so that it stays sharp
  const handScreenPixels = Math.max(1, Math.round(pixelSize * HAND_SCALE * devicePixelRatio));
  const handScale = handScreenPixels / devicePixelRatio / pixelSize;
  const handLeft = middleX - HAND_MIDDLE_COLUMN * handScale;
  const handTop = middleY - HAND_MIDDLE_ROW * handScale;
  const sparkX = handLeft + SPARK_COLUMN * handScale;
  const sparkY = handTop + SPARK_ROW * handScale;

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

  // Count whole rounds of walking, so that he always stops on the same foot.
  // He starts at least half his width off screen.
  const walkDistance = width / 2 - EDGE_PADDING + 12;
  const paceCount =
    WALK_FRAME_COUNT * Math.ceil(walkDistance / (WALK_FRAME_COUNT * PACE_LENGTH));

  return {
    width,
    height,
    pixelSize,
    handScale,
    handLeft,
    handTop,
    sparkX,
    sparkY,
    distanceToSpark,
    burstScale: Math.max(1, furthestDistance / BURST_DESIGN_REACH),
    middleX,
    floorY,
    paceCount,
  };
}
