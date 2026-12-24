// "Pixel" in this folder means one big pixel of the pixel art, not a pixel of the screen.

/** Extra pixels around the stage, so the screen shake never shows an edge. */
export const EDGE_PADDING = 8;

/** The smooth light is drawn this many times finer than the pixel art. */
export const LIGHT_DETAIL = 2;

// The hand's drawings
export const HAND_FRAME_SIZE = 104;
export const HAND_FRAME_COUNT = 11;

// Where the middle finger lands in a hand drawing: the pad at the base of the thumb
export const SPARK_COLUMN = 42;
export const SPARK_ROW = 54;

/** The row that touches the floor in the idle drawings. He is this tall, with a little room. */
export const CHARACTER_FEET_ROW = 67;

/**
 * The size of one drawing in each sprite sheet of the entrance, the column through his middle
 * and the row that touches the floor.
 */
export const ACTOR_SHEETS = {
  idle: { width: 44, height: 72, middleColumn: 20, feetRow: CHARACTER_FEET_ROW },
  boxWalk: { width: 96, height: 72, middleColumn: 48, feetRow: 67 },
  boxFly: { width: 128, height: 128, middleColumn: 64, feetRow: 85 },
  jump: { width: 128, height: 104, middleColumn: 64, feetRow: 88 },
  mouth: { width: 128, height: 104, middleColumn: 64, feetRow: 88 },
};

/** From the middle of the box to its edge, so that he starts out of sight. */
export const BOX_HALF_WIDTH = 34;

// The flying drawings, and how quickly they change
export const FLYER_FRAME_SIZE = 128;
export const FLYER_FRAME_COUNT = 3;
export const FLYER_FRAME_RATE = 1.2;

// The lowest row of the flying drawings, and how far above the floor he flies
export const FLYER_LOWEST_ROW = 96;
export const FLIGHT_HEIGHT = 52;

// Pixels he moves with each walking drawing, and how many drawings one round of walking has
export const PACE_LENGTH = 3;
export const WALK_FRAME_COUNT = 8;
