/** A canvas-sized block of packed colors that layers draw single pixels on. */
export interface PixelGrid {
  imageData: ImageData;
  colors: Uint32Array;
  width: number;
  height: number;
}

/** Makes an empty grid for a canvas. */
export function createPixelGrid(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
): PixelGrid {
  const imageData = context.createImageData(width, height);
  return { imageData, colors: new Uint32Array(imageData.data.buffer), width, height };
}

/** Colors the pixel nearest to a position, or does nothing outside the grid. */
export function setPixel(grid: PixelGrid, x: number, y: number, color: number): void {
  const column = Math.round(x);
  const row = Math.round(y);
  if (column >= 0 && row >= 0 && column < grid.width && row < grid.height) {
    grid.colors[row * grid.width + column] = color;
  }
}
