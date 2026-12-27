import { createEnding } from './endings';
import { GAS_LAYERS } from './gas-layers';
import { createGasLight } from './gas-light';
import type { LitCharacter } from './lit-character';
import { createLitCharacter } from './lit-character';
import { createNoisePicture } from './noise-picture';
import { createScrollWatch } from '../scroll/scroll-watch';
import { createPace } from '../spiral/pace';
import type { SkyFrame, SkyPainter } from './sky-painter';
import { createSkyPainter } from './sky-painter';

// How carefully the sky is drawn, from the best to the lightest. It moves with every frame of the
// screen, without any limit. A slow device goes down one step at a time, and gives up sharpness to
// stay fast. "ratio" is the most pixels for each CSS pixel. If even that is too much, the last step
// leaves out every second drawing, but only while the page scrolls, so that the scroll is smoother.
const QUALITIES = [
  { ratio: 1.5, starShare: 1, canSkip: false },
  { ratio: 1, starShare: 0.7, canSkip: false },
  { ratio: 0.7, starShare: 0.5, canSkip: false },
  { ratio: 0.5, starShare: 0.35, canSkip: false },
  { ratio: 0.35, starShare: 0.25, canSkip: false },
  { ratio: 0.35, starShare: 0.25, canSkip: true },
];

// The sky watches the computer for this many seconds before it judges how fast it is
const WATCH_TIME = 0.6;

// No drawing moves on by more than this many seconds, so that nothing jumps after a hiccup
const LONGEST_STEP = 0.1;

// The sky draws this much more than the window shows, as a part of the window's height. A fast
// scroll can move the page before the next drawing. While the page rests, a little is enough.
const SCROLL_ROOM = 0.35;
const REST_ROOM = 0.05;

// The galaxy and the beam wake up when their part of the page is this close, counted the same way
const GALAXY_ROOM = 0.15;

// The width where globals.css puts the text beside the staircase
const WIDE_SCREEN = 1024;

// The beam is this much wider than the character
const BEAM_ROOM = 1.22;

// On narrow screens the galaxy is this far above the words, as a part of half its width
const NARROW_LIFT = 0.3;

// Moving this many climbs or screens in a second gives the sky its full energy. The energy rises
// and falls at these speeds.
const FULL_SPEED = 1.2;
const ENERGY_RISE = 6;
const ENERGY_FALL = 1.1;

// The sky remembers this many taps, for this many seconds
const MOST_TAPS = 5;
const TAP_TIME = 5;

// A finger or mouse that moves more than this many pixels turns the staircase instead
const TAP_REACH = 8;

// How much of the way to the mouse the gas moves in each second
const MOUSE_SPEED = 3.7;

// The pictures load when the section is half a screen away, or earlier when the visitor scrolls
const LOAD_MARGIN = '50% 0px';

// At the top of the page the sky only touches the screen, which doesn't count as on screen
const SCREEN_MARGIN = '-1px';

// The drawings of the character, from the folder "public"
const CHARACTER_SHEET = '/sprites/character/float.webp';

// Without the projects, the clouds show from the middle of their pictures. They move up together
// with the page, by this part of its scroll.
const QUIET_CLIMB = 0.5;
const QUIET_SCROLL = 0.3;

/** What the sky draws around the projects: the galaxy, and the beam that lifts the character. */
export interface SkyLift {
  /** The part of the projects that stays on the screen. Its place moves the gas and the galaxy. */
  stage: HTMLElement;
  /** The beam lifts this element, and the sky around it lights it. */
  character: HTMLElement;
  /** Tells how far the visitor climbed, from 0 to 1. */
  getClimb: () => number;
}

/** The elements that the sky needs, and who hears about changes. */
export interface SkyOptions {
  canvas: HTMLCanvasElement;
  /** Leave it out for a quiet sky with only clouds and stars. */
  lift?: SkyLift;
  /** Runs with true once the sky is on the canvas, and with false if the browser drops it. */
  onReadyChange: (isReady: boolean) => void;
}

/** The controls of the sky. */
export interface Sky {
  destroy(): void;
}

/** Draws a moving sky, with a galaxy and a beam of light. It only moves while it is on screen. */
export function createSky({ canvas, lift, onReadyChange }: SkyOptions): Sky {
  // Ending this removes the listeners
  const listening = new AbortController();
  const { signal } = listening;

  const frame: SkyFrame = {
    width: 0,
    height: 0,
    shownHeight: 0,
    pixelRatio: 1,
    centerX: 0,
    centerY: 0,
    feetY: 0,
    galaxySize: 1,
    beamTop: 0,
    beamWidth: 1,
    characterWidth: 1,
    characterHeight: 1,
    starShare: 1,
    time: 0,
    climb: 0,
    pass: 0,
    energy: 0,
    taps: [],
    mouseX: 0,
    mouseY: 0,
    isWide: true,
    hasGalaxy: true,
  };
  // The middle of the galaxy and the feet of the character, from the top left corner of the stage
  const places = { x: 0, galaxyY: 0, feetY: 0 };
  // How the ending stands: ending.ts explains both
  let rise = 0;
  let reach = 0;
  // The part of the stage that holds the staircase
  const view = lift?.character.offsetParent?.parentElement;
  const mouse = { x: 0, y: 0 };
  const press = { x: 0, y: 0 };
  const noise = createNoisePicture();
  let pictures: ImageBitmap[] = [];
  let painter: SkyPainter | null = null;
  let litCharacter: LitCharacter | null = null;
  const scroll = createScrollWatch(signal);
  const pace = createPace(QUALITIES.length - 1, WATCH_TIME);
  let isLoading = false;
  // Counts the starts of the painter, so that an old start never gets in the way of a new one
  let lastStart = 0;
  let isOnScreen = false;
  let frameId = 0;
  let lastFrame: number | null = null;
  let lastPaint = 0;
  let hasSkipped = false;

  // ---------- Clock ----------

  function requestDraw() {
    if (frameId === 0 && isOnScreen && painter) {
      frameId = requestAnimationFrame(drawFrame);
    }
  }

  function drawFrame(milliseconds: number) {
    frameId = 0;
    const now = milliseconds / 1000;
    // The last step only helps during a scroll, so only judge it there
    const canJudge = !QUALITIES[pace.step].canSkip || scroll.isScrolling();
    if (lastFrame !== null && canJudge && pace.update(now - lastFrame)) {
      updateSize();
    }
    lastFrame = now;

    hasSkipped = !hasSkipped && QUALITIES[pace.step].canSkip && scroll.isScrolling();
    if (!hasSkipped) {
      updateFrame(Math.min(now - lastPaint, LONGEST_STEP));
      lastPaint = now;
      paint();
    }
    requestDraw();
  }

  function updateFrame(seconds: number) {
    const { climb, pass } = frame;
    frame.time += seconds;
    updatePlace();
    const moved = Math.abs(frame.climb - climb) + Math.abs(frame.pass - pass);
    if (seconds > 0) {
      const goal = Math.min(1, moved / seconds / FULL_SPEED);
      const speed = goal > frame.energy ? ENERGY_RISE : ENERGY_FALL;
      frame.energy += (goal - frame.energy) * (1 - Math.exp(-speed * seconds));
    }

    if (frame.taps.length > 0) {
      for (const tap of frame.taps) {
        tap.age += seconds;
      }
      frame.taps = frame.taps.filter(({ age }) => age < TAP_TIME);
    }

    // The gas follows the mouse a little late
    const share = 1 - Math.exp(-MOUSE_SPEED * seconds);
    frame.mouseX += (mouse.x - frame.mouseX) * share;
    frame.mouseY += (mouse.y - frame.mouseY) * share;
  }

  // Works out where the page scroll puts everything
  function updatePlace() {
    if (!lift) {
      frame.climb = QUIET_CLIMB;
      frame.pass = (-window.scrollY / Math.max(1, frame.height)) * QUIET_SCROLL;
      frame.centerX = frame.width / 2;
      frame.centerY = frame.height / 2;
      frame.hasGalaxy = false;
      frame.shownHeight = frame.height;
      return;
    }
    frame.climb = lift.getClimb();
    // The stage stands still at the top of the screen while the visitor climbs. After that it
    // leaves with the galaxy, and only the gas and the loose stars go on behind the next section.
    const canvasTop = canvas.getBoundingClientRect().top;
    const stageTop = lift.stage.getBoundingClientRect().top;
    frame.pass = -stageTop / Math.max(1, frame.height);
    frame.centerX = places.x;
    frame.centerY = places.galaxyY + stageTop - canvasTop;
    frame.feetY = places.feetY + stageTop - canvasTop;
    frame.beamTop = Math.max(0, stageTop - canvasTop);
    const isAbove = frame.centerY + frame.galaxySize * reach <= 0;
    const { innerHeight } = window;
    frame.hasGalaxy = !isAbove && stageTop < innerHeight * (1 + GALAXY_ROOM);
    const room = scroll.mayScroll() ? SCROLL_ROOM : REST_ROOM;
    const shown = innerHeight * (1 + room) - canvasTop;
    frame.shownHeight = Math.max(0, Math.min(frame.height, shown));
  }

  // The character goes first, because the beam needs his shadow
  function paint() {
    if (painter) {
      if (frame.hasGalaxy && litCharacter) {
        litCharacter.update(frame);
        painter.setShadow(litCharacter.shadow);
      }
      painter.paint(frame);
    }
  }

  // The first time is the slowest, so paint everything once while nobody can see it. Otherwise the
  // page would stop for a moment when the galaxy comes into view.
  function warmUp() {
    if (!lift) {
      return;
    }
    const { hasGalaxy, shownHeight } = frame;
    frame.hasGalaxy = true;
    frame.shownHeight = Infinity;
    paint();
    frame.hasGalaxy = hasGalaxy;
    frame.shownHeight = shownHeight;
  }

  // ---------- Size ----------

  function updateSize() {
    const { clientWidth: width, clientHeight: height } = canvas;
    // A page that is not shown has no size
    if (width === 0 || height === 0) {
      return;
    }
    const { ratio, starShare } = QUALITIES[pace.step];
    frame.width = width;
    frame.height = height;
    frame.isWide = width >= WIDE_SCREEN;
    frame.galaxySize = frame.isWide
      ? Math.min(900, width * 0.61, height * 1.05)
      : Math.min(width * 0.9, height * 0.61);
    frame.pixelRatio = Math.min(window.devicePixelRatio, ratio);
    frame.starShare = starShare;

    if (lift) {
      const stageBox = lift.stage.getBoundingClientRect();
      const characterBox = lift.character.getBoundingClientRect();
      frame.characterWidth = characterBox.width;
      frame.characterHeight = characterBox.height;
      places.x = characterBox.left + characterBox.width / 2;
      places.feetY = characterBox.bottom - stageBox.top;
      // The bottom edge of the projects cuts the galaxy in half. Narrow screens have the words
      // there, so the whole galaxy lies above them.
      const viewBottom = view
        ? view.getBoundingClientRect().bottom - stageBox.top
        : stageBox.height;
      const above = frame.isWide ? height * rise : frame.galaxySize * NARROW_LIFT;
      places.galaxyY = viewBottom - above;
      frame.beamWidth = (characterBox.width / 2) * BEAM_ROOM;
    }

    // A new size wipes the canvas, so only set it when it changes, and paint again right away
    const pixelWidth = Math.round(width * frame.pixelRatio);
    const pixelHeight = Math.round(height * frame.pixelRatio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      paint();
    }
  }

  // ---------- Pictures ----------

  async function load() {
    if (isLoading) {
      return;
    }
    isLoading = true;
    loadObserver.disconnect();
    try {
      const gasFiles = GAS_LAYERS.map(({ name }) => `/sky/${name}.webp`);
      const [gas, sheet] = await Promise.all([
        Promise.all(gasFiles.map((file) => loadPicture(file, signal))),
        lift ? loadPicture(CHARACTER_SHEET, signal) : null,
      ]);
      pictures = gas;
      if (signal.aborted) {
        [...gas, sheet].forEach((picture) => {
          picture?.close();
        });
        return;
      }
      if (lift && sheet) {
        const getGasLight = createGasLight(gas);
        litCharacter = createLitCharacter({
          element: lift.character,
          sheet,
          noise,
          getGasLight,
        });
        sheet.close();
      }
      await startPainter();
    } catch (error) {
      // The section keeps its plain background
      if (!signal.aborted) {
        console.error('Failed to start the sky.', error);
      }
    }
  }

  async function startPainter() {
    const start = ++lastStart;
    const newPainter = createSkyPainter(canvas, noise, (gl) => {
      const ending = createEnding(gl);
      ({ rise, reach } = ending);
      return ending;
    });
    if (!newPainter) {
      return;
    }
    // One picture for each frame, so that the page doesn't stop while it hands them over
    for (const [index, picture] of pictures.entries()) {
      await waitForFrame();
      // The browser may have taken the canvas away in the meantime
      if (signal.aborted || start !== lastStart) {
        newPainter.destroy();
        return;
      }
      newPainter.setPicture(index, picture);
    }
    painter = newPainter;
    lastFrame = null;
    updateSize();
    updateFrame(0);
    warmUp();
    paint();
    requestDraw();
    onReadyChange(true);
  }

  // ---------- Start ----------

  const loadObserver = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        void load();
      }
    },
    { rootMargin: LOAD_MARGIN },
  );
  loadObserver.observe(canvas);
  window.addEventListener(
    'scroll',
    () => {
      void load();
    },
    { signal, passive: true },
  );

  const screenObserver = new IntersectionObserver(
    (entries) => {
      // The last entry is the newest
      isOnScreen = entries[entries.length - 1].isIntersecting;
      lastFrame = null;
      requestDraw();
    },
    { rootMargin: SCREEN_MARGIN },
  );
  screenObserver.observe(canvas);

  // The room above the front card changes with the text below it, and moves the character
  const resizeObserver = new ResizeObserver(updateSize);
  resizeObserver.observe(canvas);
  if (lift) {
    resizeObserver.observe(lift.character);
  }
  if (view) {
    resizeObserver.observe(view);
  }

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'mouse') {
        mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
        mouse.y = (event.clientY / window.innerHeight) * 2 - 1;
      }
    },
    { signal, passive: true },
  );

  // Links and buttons keep their clicks, and a drag is no tap
  window.addEventListener(
    'pointerdown',
    ({ clientX, clientY }) => {
      press.x = clientX;
      press.y = clientY;
    },
    { signal, passive: true },
  );
  window.addEventListener(
    'click',
    ({ clientX, clientY, target }) => {
      const isDrag = Math.hypot(clientX - press.x, clientY - press.y) > TAP_REACH;
      const isControl = target instanceof Element && target.closest('a, button') !== null;
      if (!isOnScreen || !painter || isDrag || isControl) {
        return;
      }
      const box = canvas.getBoundingClientRect();
      const tap = {
        x: clientX - box.left - frame.centerX,
        y: clientY - box.top - frame.centerY,
        age: 0,
      };
      frame.taps = [tap, ...frame.taps].slice(0, MOST_TAPS);
    },
    { signal },
  );

  // The browser can take the canvas away, for example when the computer wakes up
  canvas.addEventListener(
    'webglcontextlost',
    (event) => {
      event.preventDefault();
      lastStart++;
      painter = null;
      onReadyChange(false);
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      // Without pictures the first start is still to come
      if (pictures.length > 0) {
        startPainter().catch((error: unknown) => {
          console.error('Failed to start the sky again.', error);
        });
      }
    },
    { signal },
  );

  return {
    destroy() {
      listening.abort();
      loadObserver.disconnect();
      screenObserver.disconnect();
      resizeObserver.disconnect();
      cancelAnimationFrame(frameId);
      painter?.destroy();
      painter = null;
      litCharacter?.destroy();
      litCharacter = null;
      for (const picture of pictures) {
        picture.close();
      }
    },
  };
}

async function loadPicture(file: string, signal: AbortSignal): Promise<ImageBitmap> {
  const response = await fetch(file, { signal });
  if (!response.ok) {
    throw new Error(`Failed to load ${file}: ${response.status}`);
  }
  // This unpacks the picture away from the page, so scrolling stays smooth
  return createImageBitmap(await response.blob(), { premultiplyAlpha: 'premultiply' });
}

function waitForFrame(): Promise<number> {
  return new Promise((resolve) => {
    requestAnimationFrame(resolve);
  });
}
