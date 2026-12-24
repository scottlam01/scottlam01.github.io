/** One drawing on the stage: him, his box, or the dust under his feet. */
export interface Actor {
  sheet: 'idle' | 'boxWalk' | 'boxFly' | 'jump' | 'mouth';
  drawing: number;
  /** How far it is from the middle of the stage. Negative is left. */
  offsetX: number;
  /** How far it is above the floor. */
  height: number;
  hasShadow: boolean;
}
