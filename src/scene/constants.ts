// "Pixel" in this folder means one big pixel of the pixel art, not a pixel of the screen.

/** Extra pixels around the stage, so the screen shake never shows an edge. */
export const EDGE_PADDING = 8;

/** The smooth light is drawn this many times finer than the pixel art. */
export const LIGHT_DETAIL = 2;

/** The width and height of one hand drawing. */
export const HAND_FRAME_SIZE = 104;
/** How many drawings the hand has. */
export const HAND_FRAME_COUNT = 11;

// The middle finger lands on the pad at the base of the thumb
/** The column where the middle finger lands in a hand drawing. */
export const SPARK_COLUMN = 42;
/** The row where the middle finger lands in a hand drawing. */
export const SPARK_ROW = 54;

/** The row that touches the floor in the idle drawings. He is this tall, with a little room. */
export const CHARACTER_FEET_ROW = 67;

/** Where things are in one drawing of a sprite sheet, in pixels. */
export interface ActorSheet {
  width: number;
  height: number;
  middleColumn: number;
  feetRow: number;
}

/**
 * The size of one drawing in each sprite sheet of the entrance, the column through his middle
 * and the row that touches the floor.
 */
export const ACTOR_SHEETS: Record<
  'idle' | 'boxWalk' | 'boxFly' | 'jump' | 'mouth',
  ActorSheet
> = {
  idle: { width: 44, height: 72, middleColumn: 20, feetRow: CHARACTER_FEET_ROW },
  boxWalk: { width: 96, height: 72, middleColumn: 48, feetRow: 67 },
  boxFly: { width: 128, height: 128, middleColumn: 64, feetRow: 85 },
  jump: { width: 128, height: 104, middleColumn: 64, feetRow: 88 },
  mouth: { width: 128, height: 104, middleColumn: 64, feetRow: 88 },
};

/** From the middle of the box to its edge, so that he starts out of sight. */
export const BOX_HALF_WIDTH = 34;

/** The width and height of one flying drawing. */
export const FLYER_FRAME_SIZE = 128;
/** How many drawings the flight has. */
export const FLYER_FRAME_COUNT = 3;
/** How many flying drawings go by in each frame. */
export const FLYER_FRAME_RATE = 1.2;

/** The lowest row of the flying drawings. */
export const FLYER_LOWEST_ROW = 96;
/** How far above the floor he flies. */
export const FLIGHT_HEIGHT = 52;

/** Pixels he moves with each walking drawing. */
export const PACE_LENGTH = 3;
/** How many drawings one round of walking has. */
export const WALK_FRAME_COUNT = 8;
