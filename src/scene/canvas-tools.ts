const FULL_CIRCLE = Math.PI * 2;

// The angle between one copy and the next, in radians. It spreads them evenly over a disc.
const COPY_SPREAD_ANGLE = 2.4;
const SOFT_COPY_COUNT = 22;

/** Color stops of a gradient: where each color sits, from 0 to 1. */
export type GradientStops = ReadonlyArray<readonly [position: number, color: string]>;

/** Gets the drawing tools of a canvas. */
export function getContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('This browser could not create a 2D canvas.');
  }
  return context;
}

/** Wipes a canvas and sets how many canvas pixels one unit of drawing covers. */
export function clearCanvas(context: CanvasRenderingContext2D, scale: number): void {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = 'source-over';
  context.globalAlpha = 1;
  context.clearRect(0, 0, context.canvas.width, context.canvas.height);
  context.setTransform(scale, 0, 0, scale, 0, 0);
}

/** Adds color stops to a gradient. */
export function addStops(gradient: CanvasGradient, stops: GradientStops): CanvasGradient {
  for (const [position, color] of stops) {
    gradient.addColorStop(position, color);
  }
  return gradient;
}

/** Draws a soft round or oval glow. */
export function drawGlow(
  context: CanvasRenderingContext2D,
  glow: { x: number; y: number; radiusX: number; radiusY: number; opacity: number },
  stops: GradientStops,
): void {
  context.save();
  // Stretch a circle with a radius of 1 to the size of the glow
  context.translate(glow.x, glow.y);
  context.scale(glow.radiusX, glow.radiusY);
  context.globalAlpha = Math.min(1, glow.opacity);
  context.fillStyle = addStops(context.createRadialGradient(0, 0, 0, 0, 0, 1), stops);
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

/** Fills an oval, or a circle when both sizes are the same. */
export function fillOval(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
): void {
  context.beginPath();
  context.ellipse(x, y, radiusX, radiusY, 0, 0, FULL_CIRCLE);
  context.fill();
}

/** Opacity for each of several stacked copies, so that together they reach the given opacity. */
export function getLayeredOpacity(opacity: number, copyCount: number): number {
  return 1 - (1 - opacity) ** (1 / copyCount);
}

/** A spare canvas that holds a one-color copy of a drawing. */
export interface Silhouette {
  /** Fills the silhouette with one drawing of a sprite sheet, in one flat color. */
  trace(image: HTMLImageElement, frameIndex: number, frameSize: number, color: string): void;
  canvas: HTMLCanvasElement;
}

/** Makes a small spare canvas for one-color copies of drawings, used for shadows and glows. */
export function createSilhouette(): Silhouette {
  const canvas = document.createElement('canvas');
  const context = getContext(canvas);

  return {
    canvas,
    trace(image, frameIndex, frameSize, color) {
      // Setting the size also clears what was there
      canvas.width = frameSize;
      canvas.height = frameSize;
      context.drawImage(image, -frameIndex * frameSize, 0);

      // Color only the parts the drawing covers
      context.globalCompositeOperation = 'source-in';
      context.fillStyle = color;
      context.fillRect(0, 0, frameSize, frameSize);
      context.globalCompositeOperation = 'source-over';
    },
  };
}

/**
 * Draws a blurred copy of a square picture by stacking many faint copies in a small disc.
 * Stacking is much cheaper than a canvas blur filter, and it works in every browser.
 */
export function drawSoftCopy(
  context: CanvasRenderingContext2D,
  picture: HTMLCanvasElement,
  copy: { x: number; y: number; size: number; grow: number; spread: number; opacity: number },
): void {
  const size = copy.size * copy.grow;
  const overhang = (size - copy.size) / 2;
  context.globalAlpha = getLayeredOpacity(copy.opacity, SOFT_COPY_COUNT);

  // Place each copy a little further around and further out than the last
  for (let i = 0; i < SOFT_COPY_COUNT; i++) {
    const distance = copy.spread * Math.sqrt((i + 0.5) / SOFT_COPY_COUNT);
    const angle = i * COPY_SPREAD_ANGLE;
    context.drawImage(
      picture,
      copy.x - overhang + distance * Math.cos(angle),
      copy.y - overhang + distance * Math.sin(angle),
      size,
      size,
    );
  }
}
