// "Pixel" in this folder means one big pixel of the pixel art, not a pixel of the screen.

/** Extra pixels around the stage, so the screen shake never shows an edge. */
export const EDGE_PADDING = 8;

/** The smooth light is drawn this many times finer than the pixel art. */
export const LIGHT_DETAIL = 2;

// The hand's drawings
export const HAND_FRAME_SIZE = 128;
export const HAND_FRAME_COUNT = 12;

// Where the fingers snap, inside a hand drawing
export const SPARK_COLUMN = 67;
export const SPARK_ROW = 75;

// The character's drawings: the column through his middle, and the row that touches the floor
export const CHARACTER_FRAME_WIDTH = 44;
export const CHARACTER_FRAME_HEIGHT = 72;
export const CHARACTER_MIDDLE_COLUMN = 20;
export const CHARACTER_FEET_ROW = 67;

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
