import type { SkyFrame } from '../sky-painter';

/** What the beam ends in, at the bottom of the projects. */
export interface Ending {
  /** How far its middle is above the bottom edge of the projects, in screens. Wide screens only. */
  rise: number;
  /** How far it reaches below its middle, as a part of half the width of the galaxy. */
  reach: number;
  /** How tall the round foot of the beam is, as a part of its width. */
  footFlatness: number;
  /** How softly the foot of the beam ends. */
  footSoftness: number;
  /** Gets pictures ready before anything is painted. */
  prepare?(frame: SkyFrame): void;
  /** Paints it behind the beam. Light adds up: the blending is ONE, ONE. */
  paint(frame: SkyFrame): void;
  /** Paints its part in front of the beam and its sparks. */
  paintOver?(frame: SkyFrame): void;
  destroy(): void;
}

/** Something that lies on top of an ending. */
export type EndingLayer = Omit<Ending, 'rise' | 'footFlatness' | 'footSoftness'>;

/** Creates an ending. */
export type CreateEnding = (gl: WebGL2RenderingContext) => Ending;
