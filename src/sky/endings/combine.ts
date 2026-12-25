import type { CreateEnding, EndingLayer } from './ending';

/** Puts a layer on top of an ending. The ending decides where the beam ends, and how. */
export function combineEndings(
  createLower: CreateEnding,
  createUpper: (gl: WebGL2RenderingContext) => EndingLayer,
): CreateEnding {
  return (gl) => {
    const lower = createLower(gl);
    const upper = createUpper(gl);
    return {
      rise: lower.rise,
      reach: Math.max(lower.reach, upper.reach),
      footFlatness: lower.footFlatness,
      footSoftness: lower.footSoftness,
      prepare(frame) {
        lower.prepare?.(frame);
        upper.prepare?.(frame);
      },
      paint(frame) {
        lower.paint(frame);
        upper.paint(frame);
      },
      paintOver(frame) {
        lower.paintOver?.(frame);
        upper.paintOver?.(frame);
      },
      destroy() {
        lower.destroy();
        upper.destroy();
      },
    };
  };
}
