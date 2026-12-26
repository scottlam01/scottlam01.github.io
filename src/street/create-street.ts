import type { SceneSize } from '../scene/scene-size';
import { getStreetLines } from './street-lines';
import type { StreetPainter, StreetView } from './street-painter';
import { createStreetPainter, STREET_PICTURES } from './street-painter';

// How much of the way to the mouse the street moves in each second
const MOUSE_SPEED = 3;

/** The view that shows every row. */
export const WHOLE_STREET: StreetView = { top: 0, bottom: Infinity };

/** The controls of the street. */
export interface Street {
  setSize(size: SceneSize): void;
  /**
   * Draws the rows of `view` at this time, `age` seconds after he landed. Tells if there is
   * anything to show.
   */
  paint(time: number, age: number, view: StreetView): boolean;
  destroy(): void;
}

/**
 * Creates the street at night behind him: pixel art in front of a moving sky, with smooth light.
 * The pictures load right away, so that they are ready when he lands. `onReady` runs once it can be
 * shown, and again when the browser gives the canvas back.
 */
export function createStreet(
  canvas: HTMLCanvasElement,
  stage: HTMLElement,
  onReady: () => void,
): Street {
  // Ending this removes the listeners, and stops the loading
  const listening = new AbortController();
  const { signal } = listening;
  let pictures: ImageBitmap[] = [];
  let painter: StreetPainter | null = null;
  let size: SceneSize | null = null;
  let mouse = 0;
  let mouseGoal = 0;
  let paintedAt = 0;

  async function load() {
    const files = STREET_PICTURES.map(({ file }) => loadPicture(file, signal));
    pictures = await Promise.all(files);
    if (signal.aborted) {
      closePictures();
      return;
    }
    start();
  }

  function start() {
    painter = createStreetPainter(canvas, pictures);
    // The page below only opens up to the street if there is one
    stage.toggleAttribute('data-street', painter !== null);
    updateLines();
    // Paint once before anyone sees it, because the first time is the slowest
    painter?.paint(0, 0, 0, WHOLE_STREET);
    onReady();
  }

  function reportError(error: unknown) {
    // He keeps standing in the dark
    if (!signal.aborted) {
      console.error('Failed to load the street.', error);
    }
  }

  function updateLines() {
    if (!size) {
      return;
    }
    const lines = getStreetLines(stage, canvas, size);
    painter?.setLines(lines);

    // Tell the name how much room it has above the signs. On upright screens the street follows
    // the name instead, and the width already keeps the name small.
    if (lines.width > lines.stageHeight) {
      stage.style.setProperty('--signs-top', `${lines.signsTop}px`);
    } else {
      stage.style.removeProperty('--signs-top');
    }
  }

  function closePictures() {
    for (const picture of pictures) {
      picture.close();
    }
  }

  load().catch(reportError);

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'mouse') {
        mouseGoal = (event.clientX / window.innerWidth) * 2 - 1;
      }
    },
    { signal, passive: true },
  );

  // The browser can take the canvas away, for example when the computer wakes up
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      painter = null;
      stage.removeAttribute('data-street');
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      if (pictures.length === 0) {
        return;
      }
      try {
        start();
      } catch (error) {
        reportError(error);
      }
    },
    { signal },
  );

  return {
    setSize(newSize) {
      size = newSize;
      updateLines();
    },
    paint(time, age, view) {
      if (!painter || !size) {
        return false;
      }
      // The street follows the mouse a little late
      const seconds = Math.max(0, time - paintedAt);
      paintedAt = time;
      mouse += (mouseGoal - mouse) * (1 - Math.exp(-MOUSE_SPEED * seconds));
      painter.paint(time, age, mouse, view);
      return true;
    },
    destroy() {
      listening.abort();
      painter?.destroy();
      painter = null;
      stage.removeAttribute('data-street');
      closePictures();
    },
  };
}

async function loadPicture(file: string, signal: AbortSignal): Promise<ImageBitmap> {
  const response = await fetch(file, { signal });
  if (!response.ok) {
    throw new Error(`Failed to load ${file}: ${response.status}`);
  }
  return createImageBitmap(await response.blob(), { premultiplyAlpha: 'premultiply' });
}
