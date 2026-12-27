import gsap from 'gsap';
import type { Silhouette } from './canvas-tools';
import { clearCanvas, createSilhouette, getContext } from './canvas-tools';
import { BLACK, CLEAR } from './colors';
import {
  EDGE_PADDING,
  FLIGHT_HEIGHT,
  FLYER_FRAME_SIZE,
  FLYER_LOWEST_ROW,
  HAND_FRAME_SIZE,
  LIGHT_DETAIL,
} from './constants';
import { createGaze } from './gaze';
import type { Burst } from './layers/burst';
import {
  createBurst,
  drawOpening,
  drawSparkGlow,
} from './layers/burst';
import {
  drawCharacter,
  drawLightOnCharacter,
  getTrailingLightX,
} from './layers/character';
import type { Curtain } from './layers/curtain';
import { createCurtain, drawCurtain } from './layers/curtain';
import type { Dust } from './layers/dust';
import { createDust, drawCrumblingHand, drawDust } from './layers/dust';
import {
  drawCurtainTear,
  drawFlyer,
  drawFlyerShadow,
  getFlyerFrameIndex,
  getFlyerX,
} from './layers/flight';
import type { HandLayer } from './layers/hand';
import {
  createHandLayer,
  createHandSurfaces,
  drawHandGlow,
  drawHandShadow,
  getHandBeat,
} from './layers/hand';
import { createHeadlineLayer } from './layers/headline';
import { getIdleActor } from './layers/idle';
import { drawFrontRain } from './layers/rain';
import type { LightRays } from './layers/rays';
import { createLightRays, drawLightRays } from './layers/rays';
import type { Bloom } from './layers/snap-light';
import { createBloom, drawSnapLight } from './layers/snap-light';
import type { BeamPainter } from './layers/spotlight';
import { createBeamPainter, drawFloorShadow, drawSpotlight } from './layers/spotlight';
import type { PixelGrid } from './pixel-grid';
import { createPixelGrid } from './pixel-grid';
import type { SceneSize } from './scene-size';
import { createSceneSize } from './scene-size';
import { createScrollWatch } from '../scroll/scroll-watch';
import type { AuraSprite } from '../sky/aura-sprite';
import { createAuraSprite, FLYER_CUT } from '../sky/aura-sprite';
import { createPace } from '../spiral/pace';
import { createStreet, WHOLE_STREET } from '../street/create-street';
import type { StreetView } from '../street/street-painter';
import { REVEAL_TIME } from '../street/street-shaders';
import type { SpriteSet } from './sprites';
import { loadSprites } from './sprites';
import type { SceneTimeline } from './timeline';
import {
  createTimeline,
  DUST_GONE,
  FLIGHT_LENGTH,
  FLIGHT_STARTS,
  FRAME_DURATION_MS,
  HAND_APPEARS,
  HAND_BREAKS_UP,
  HAND_FADE_IN,
  HAND_GONE,
  SNAP,
  TEAR_LENGTH,
  WALK_STARTS,
} from './timeline';

// The screen shake of the snap: how far everything moves in each frame, in pixels
const SCREEN_SHAKE = [
  [0, 6],
  [-5, -4],
  [4, 3],
  [-3, 2],
  [2, -1],
  [-1, 0],
];

// The spotlight trails him by this many frames while he flies
const LIGHT_DELAY_IN_FLIGHT = 0.35;

// His eyes are this far above the floor, in pixels
const FACE_HEIGHT = 47;

// The hand starts at this scale and grows to its full size while it fades in
const HAND_FADE_IN_SCALE = 0.9;
const easeOut = gsap.parseEase('power3.out');

// The street appears by at most this many seconds in one draw, so that a pause between two draws
// doesn't skip it
const REVEAL_STEP = 0.2;

// The scene draws with every frame of the screen, without any limit. Only while the page scrolls, a
// device that can't keep up leaves out every second draw, so that the scroll is smoother. It
// watches for this many seconds before it judges how fast the device is.
const WATCH_TIME = 0.6;

// GSAP by itself stops at 240 frames a second, and some screens are faster
const FASTEST_SCREEN = 1000;
gsap.ticker.fps(FASTEST_SCREEN);

// The street is drawn this far above and below the window, as a part of the window's height. A fast
// scroll can move the page before the next draw. While the page rests, a little is enough.
const SCROLL_ROOM = 0.2;
const REST_ROOM = 0.05;

/**
 * The canvases of the scene, from back to front. The headline sits between street and light.
 * The wall holds the curtain and the shadows on it.
 */
export interface SceneCanvases {
  wall: HTMLCanvasElement;
  burst: HTMLCanvasElement;
  street: HTMLCanvasElement;
  light: HTMLCanvasElement;
  character: HTMLCanvasElement;
  hand: HTMLCanvasElement;
  dust: HTMLCanvasElement;
}

/** The parts of the page that the scene draws on and follows. */
export interface SceneOptions {
  canvases: SceneCanvases;
  /** The element that the scene fills. */
  stage: HTMLElement;
  /** The words of the headline, one element for each. */
  headlineWords: HTMLElement[];
  /** The name. On upright screens he stands below it. */
  textAbove: HTMLElement;
  /** The role. On upright screens he stands above it. */
  textBelow: HTMLElement;
}

/** The controls of the scene. */
export interface Scene {
  /** Loads the sprites and waits for the fonts. Calling it again returns the same promise. */
  load(): Promise<void>;
  /** Plays from the hand to the idling character. Load the scene first. */
  playIntro(onLightsUp: () => void): void;
  /** Jumps to the finished scene, or shows it as soon as it has loaded. */
  showFinished(): void;
  /** Clears the stage, for example before a replay. */
  hide(): void;
  isHidden(): boolean;
  setPaused(isPaused: boolean): void;
  /** How fast the intro plays. 1 is its own speed. */
  setSpeed(speed: number): void;
  destroy(): void;
}

// What has to be loaded or worked out once
interface SceneArt {
  sprites: SpriteSet;
  handLayer: HandLayer;
  dust: Dust;
  lightRays: LightRays;
  beamPainter: BeamPainter;
  silhouette: Silhouette;
  bloom: Bloom;
  flyer: AuraSprite;
}

// What depends on the size of the stage
interface SceneLayout {
  size: SceneSize;
  timeline: SceneTimeline;
  curtain: Curtain;
  burst: Burst;
  burstGrid: PixelGrid;
  characterGrid: PixelGrid;
}

/** Creates the hero's canvas scene: the snap, the flight, the box, the jump and the idling. */
export function createScene({
  canvases,
  stage,
  headlineWords,
  textAbove,
  textBelow,
}: SceneOptions): Scene {
  const contexts = {
    wall: getContext(canvases.wall),
    burst: getContext(canvases.burst),
    light: getContext(canvases.light),
    character: getContext(canvases.character),
    hand: getContext(canvases.hand),
    dust: getContext(canvases.dust),
  };
  const headline = createHeadlineLayer(headlineWords);
  const gaze = createGaze(stage);
  // Nothing else draws it if it gets ready during a pause
  const street = createStreet(canvases.street, stage, drawScene);

  let art: SceneArt | null = null;
  let layout: SceneLayout | null = null;
  let loading: Promise<void> | null = null;
  let mode: 'hidden' | 'intro' | 'finished' = 'hidden';
  // The time in animation frames
  let frame = 0;
  let speed = 1;
  let handDrawnAt: number | null = null;
  // The last draw: which idle drawing it shows, or null for another one, and if the burst canvas
  // was all black
  let idleDrawnAs: number | null = null;
  let isBurstBlack = false;
  // How far the page has scrolled past the top of the stage, and the rows of the street that were
  // drawn last
  let scrolled = 0;
  let drawnView: StreetView = WHOLE_STREET;
  // How many seconds the street has been appearing, and when it was last drawn
  let shownFor = 0;
  let streetDrawnAt = 0;
  let stageWidth = 0;
  // Ending this removes the listeners
  const listening = new AbortController();
  const scroll = createScrollWatch(listening.signal);
  const pace = createPace(1, WATCH_TIME);
  let hasSkipped = false;
  let isPaused = false;
  let isDestroyed = false;
  let handleLightsUp: (() => void) | null = null;

  // ---------- Loading and sizes ----------

  async function loadArt() {
    // Wait for the fonts too, because the headline is measured before its words fall
    const [sprites] = await Promise.all([loadSprites(), document.fonts.ready]);
    if (isDestroyed) {
      return;
    }

    // Do the slow work now, so that it doesn't hold up the animation
    const surfaces = createHandSurfaces(sprites.hand);
    art = {
      sprites,
      handLayer: createHandLayer(contexts.hand, surfaces),
      dust: createDust(surfaces),
      lightRays: createLightRays(),
      beamPainter: createBeamPainter(),
      silhouette: createSilhouette(),
      bloom: createBloom(),
      flyer: createAuraSprite(sprites.flyer.image, FLYER_CUT),
    };

    // The finished scene may already be waiting for the art, so draw it now
    updateLayout();
    drawScene();
    updateClock();
  }

  function updateLayout() {
    // A stage that is not on the page has no size
    if (stage.clientWidth === 0 || stage.clientHeight === 0) {
      return;
    }

    // Work out the new sizes and times
    const stageTop = stage.getBoundingClientRect().top;
    stageWidth = stage.clientWidth;
    scrolled = -stageTop;
    const size = createSceneSize(stage.clientWidth, stage.clientHeight, {
      top: textAbove.getBoundingClientRect().bottom - stageTop,
      bottom: textBelow.getBoundingClientRect().top - stageTop,
    });
    const timeline = createTimeline(size.paceCount, size.overshoot, headlineWords.length);

    // On a wider stage the walk is longer. Once the page is lit, keep his place in what follows,
    // so that he doesn't have to walk again.
    if (mode === 'finished') {
      frame = layout ? frame + timeline.lightsUp - layout.timeline.lightsUp : timeline.standing;
    }

    placeCanvases(size);
    layout = {
      size,
      timeline,
      curtain: createCurtain(contexts.wall, size),
      burst: createBurst(size),
      burstGrid: createPixelGrid(contexts.burst, size.width, size.height),
      characterGrid: createPixelGrid(contexts.character, size.width, size.height),
    };
    street.setSize(size);
    headline.measure();

    // A resized canvas is empty, so these have to be drawn again
    handDrawnAt = null;
    idleDrawnAs = null;
    isBurstBlack = false;
  }

  function placeCanvases(size: SceneSize) {
    // Most layers cover the whole stage. The street sizes its own canvas. The smooth ones have
    // more, smaller canvas pixels.
    const { pixelSize } = size;
    const detailByLayer = [
      [canvases.wall, 1],
      [canvases.burst, 1],
      [canvases.light, LIGHT_DETAIL],
      [canvases.character, 1],
      [canvases.dust, pixelSize],
    ] as const;
    for (const [canvas, detail] of detailByLayer) {
      canvas.width = size.width * detail;
      canvas.height = size.height * detail;
      canvas.style.width = `${size.width * pixelSize}px`;
      canvas.style.height = `${size.height * pixelSize}px`;
      canvas.style.left = `${-EDGE_PADDING * pixelSize}px`;
      canvas.style.top = `${-EDGE_PADDING * pixelSize}px`;
    }

    // The hand has its own small canvas, on the same pixel grid
    const handSize = `${HAND_FRAME_SIZE * pixelSize}px`;
    canvases.hand.width = HAND_FRAME_SIZE;
    canvases.hand.height = HAND_FRAME_SIZE;
    canvases.hand.style.width = handSize;
    canvases.hand.style.height = handSize;
    canvases.hand.style.left = `${(size.handLeft - EDGE_PADDING) * pixelSize}px`;
    canvases.hand.style.top = `${(size.handTop - EDGE_PADDING) * pixelSize}px`;
  }

  // ---------- The clock ----------

  function tick(_time: number, deltaTimeMs: number) {
    frame += (deltaTimeMs / FRAME_DURATION_MS) * speed;
    // Leaving out draws only helps during a scroll, so only judge it there
    if (mode === 'finished' && scroll.isScrolling()) {
      pace.update(deltaTimeMs / 1000);
    }
    hasSkipped = !hasSkipped && canSkip();
    if (!hasSkipped) {
      drawScene();
    }

    // Tell the page once when the box lands in the middle and the lights come up
    if (handleLightsUp && layout && frame >= layout.timeline.lightsUp) {
      const onLightsUp = handleLightsUp;
      handleLightsUp = null;
      mode = 'finished';
      onLightsUp();
    }
  }

  // A draw can only wait while the rows that the window shows are there
  function canSkip(): boolean {
    if (pace.step === 0 || !layout || frame < layout.timeline.standing) {
      return false;
    }
    const { top, bottom } = getView(0);
    const isDrawn = top >= drawnView.top && bottom <= drawnView.bottom;
    return isDrawn && scroll.isScrolling();
  }

  // The rows of the street that the window shows
  function getView(room: number): StreetView {
    const { innerHeight } = window;
    return { top: scrolled - room * innerHeight, bottom: scrolled + (1 + room) * innerHeight };
  }

  // Only the end of the sidewalk is still on the screen. The other canvases reach a little below
  // the stage too.
  function isStageGone(): boolean {
    if (!layout || frame < layout.timeline.standing) {
      return false;
    }
    const { height, pixelSize } = layout.size;
    return scrolled > (height - EDGE_PADDING) * pixelSize;
  }

  function updateClock() {
    // GSAP already stops its clock in a hidden tab and skips the lost time afterwards
    gsap.ticker.remove(tick);
    if (art && mode !== 'hidden' && !isPaused && !isDestroyed) {
      gsap.ticker.add(tick);
    }
  }

  // ---------- Drawing ----------

  function drawScene() {
    if (!art || !layout) {
      return;
    }
    if (mode === 'hidden') {
      for (const canvas of Object.values(canvases)) {
        showCanvas(canvas, false);
      }
      headline.reset();
      return;
    }

    // Draw the snap or the spotlight scene, then what goes over both
    const time = Math.max(0, frame);
    // Nothing draws again during a pause, so then the whole street has to be there
    const room = scroll.mayScroll() ? SCROLL_ROOM : REST_ROOM;
    drawnView = isPaused ? WHOLE_STREET : getView(room);
    if (isStageGone() && !isPaused) {
      showStreet(layout, time);
      return;
    }
    if (time < FLIGHT_STARTS) {
      drawSnap(art, layout, time);
    } else {
      drawSpotlightScene(art, layout, time);
    }
    drawHand(art, time);
    drawFlyingDust(art, layout, time);
    headline.draw(layout.timeline, time);
    const hasDust = time >= SNAP && time < DUST_GONE;
    const hasRain = showStreet(layout, time);

    // The curtain and the burst only exist from the snap on, and the curtain is torn away later.
    // Hide the canvases that aren't needed, so the browser doesn't have to paint them.
    showCanvas(canvases.wall, time >= SNAP && time < FLIGHT_STARTS + TEAR_LENGTH);
    // The street covers the black page once it is there
    const isCovered = hasRain && shownFor >= REVEAL_TIME;
    showCanvas(canvases.burst, time >= SNAP && !isCovered);
    showCanvas(canvases.light, true);
    showCanvas(canvases.character, time >= FLIGHT_STARTS);
    showCanvas(canvases.hand, time < HAND_GONE);
    showCanvas(canvases.dust, hasDust || hasRain);
    placeHandAndShake();
  }

  function drawSnap(sceneArt: SceneArt, sceneLayout: SceneLayout, time: number) {
    const { sprites, silhouette, lightRays, bloom } = sceneArt;
    const { size, curtain, burst, burstGrid } = sceneLayout;

    // The curtain and the hand's shadow on it. Both only show from the snap on.
    if (time >= SNAP) {
      drawCurtain(contexts.wall, size, curtain, time);
      drawHandShadow(contexts.wall, size, sprites.hand, silhouette, time);
    }

    // The light around the hand and through its fingers
    clearCanvas(contexts.light, LIGHT_DETAIL);
    drawHandGlow(contexts.light, size, sprites.hand, silhouette, time);
    drawSparkGlow(contexts.light, size, time);
    drawLightRays(contexts.light, size, lightRays, sprites.hand, silhouette, time);

    // The black page opens up, and the light of the snap goes over everything
    if (time >= SNAP) {
      drawOpening(burstGrid, size, time);
      contexts.burst.putImageData(burstGrid.imageData, 0, 0);
      isBurstBlack = false;
      drawSnapLight(contexts.dust, size, burst, sprites.hand, sprites.handFront, bloom, time);
    }
  }

  function drawSpotlightScene(sceneArt: SceneArt, sceneLayout: SceneLayout, time: number) {
    const { sprites, silhouette, beamPainter } = sceneArt;
    const { size, timeline, curtain, burstGrid, characterGrid } = sceneLayout;
    const flightTime = time - FLIGHT_STARTS;
    const isWalking = time >= WALK_STARTS;
    const isFlying = flightTime <= FLIGHT_LENGTH;
    const isTearing = flightTime < TEAR_LENGTH;

    // 1. The curtain tears away behind him, with his shadow on what is left of it
    if (isTearing) {
      drawCurtainTear(burstGrid, size, flightTime);
      contexts.burst.putImageData(burstGrid.imageData, 0, 0);
      isBurstBlack = false;
      drawCurtain(contexts.wall, size, curtain, time);
      if (isFlying) {
        drawFlyerShadow(contexts.wall, size, sprites.flyer, silhouette, flightTime);
      }
    } else if (!isBurstBlack) {
      // It stays black from here on, so draw it only once
      burstGrid.colors.fill(BLACK);
      contexts.burst.putImageData(burstGrid.imageData, 0, 0);
      isBurstBlack = true;
    }

    // 2. The spotlight follows him a moment later, in the air and on the ground
    const lightX = isWalking
      ? getTrailingLightX(size, timeline, time)
      : getFlyerX(size, flightTime - LIGHT_DELAY_IN_FLIGHT);
    clearCanvas(contexts.light, LIGHT_DETAIL);
    drawSpotlight(contexts.light, size, beamPainter, flightTime, lightX);

    // 3. His shadow on the floor, then himself
    characterGrid.colors.fill(CLEAR);
    const eyes = getGazeEyes(size);
    if (isWalking) {
      drawCharacter(characterGrid, contexts.light, size, sprites, timeline, time, eyes);
    } else if (isFlying) {
      const flyerFrame = {
        index: getFlyerFrameIndex(flightTime),
        width: FLYER_FRAME_SIZE,
        height: FLYER_FRAME_SIZE,
      };
      drawFloorShadow(contexts.light, size, {
        image: sprites.flyer.image,
        frame: flyerFrame,
        x: lightX,
        middleColumn: FLYER_FRAME_SIZE / 2,
        feetRow: FLYER_LOWEST_ROW,
        height: FLIGHT_HEIGHT,
        strength: 0.6,
      });
    }

    // While he only stands there, his canvas stays the same for many frames
    const idleDrawing =
      time < timeline.standing ? null : getIdleActor(timeline, time, eyes).drawing;
    if (idleDrawing !== null && idleDrawing === idleDrawnAs) {
      return;
    }
    idleDrawnAs = idleDrawing;
    contexts.character.putImageData(characterGrid.imageData, 0, 0);
    if (isFlying) {
      drawFlyer(contexts.character, size, sceneArt.flyer, flightTime);
    }
    if (isWalking) {
      drawLightOnCharacter(contexts.character, size, timeline, time);
    }
  }

  function getGazeEyes(size: SceneSize): number {
    const faceRow = size.floorY - FACE_HEIGHT - EDGE_PADDING;
    return gaze.getEyes({ x: stageWidth / 2, y: faceRow * size.pixelSize });
  }

  function drawHand({ handLayer, dust }: SceneArt, time: number) {
    if (time >= HAND_GONE) {
      return;
    }
    if (time < HAND_BREAKS_UP) {
      // The whole hand only changes on half frames, so skip the draws in between
      const beat = getHandBeat(time);
      if (beat !== handDrawnAt) {
        handDrawnAt = beat;
        handLayer.draw(time);
      }
    } else {
      handDrawnAt = null;
      drawCrumblingHand(contexts.hand, dust, time);
    }
  }

  function drawFlyingDust({ dust }: SceneArt, { size }: SceneLayout, time: number) {
    if (time >= HAND_BREAKS_UP && time < DUST_GONE) {
      drawDust(contexts.dust, size, dust, time);
    }
  }

  function placeHandAndShake() {
    if (!layout) {
      return;
    }

    // Shake everything except him and the text for the first frames after the snap
    const [shakeX, shakeY] = SCREEN_SHAKE[Math.floor(frame - SNAP)] ?? [0, 0];
    const { pixelSize } = layout.size;
    const shake = `translate(${shakeX * pixelSize}px, ${shakeY * pixelSize}px)`;
    for (const canvas of [canvases.wall, canvases.burst, canvases.dust]) {
      canvas.style.transform = shake;
    }

    // At the very start the hand and its glow fade in, and the hand grows to its full size
    const progress = easeOut(gsap.utils.clamp(0, 1, (frame - HAND_APPEARS) / HAND_FADE_IN));
    const scale = HAND_FADE_IN_SCALE + (1 - HAND_FADE_IN_SCALE) * progress;
    canvases.hand.style.transform = progress < 1 ? `scale(${scale.toFixed(4)})` : shake;
    canvases.hand.style.opacity = progress.toFixed(3);
    canvases.light.style.transform = shake;
    canvases.light.style.opacity = progress.toFixed(3);
  }

  // The street and its rain appear around him when his feet hit the floor
  function showStreet({ size, timeline }: SceneLayout, time: number): boolean {
    const [seconds, age, passed] = [
      time,
      time - timeline.streetAppears,
      time - streetDrawnAt,
    ].map((frames) => (frames * FRAME_DURATION_MS) / 1000);
    const isShown = age >= 0 && street.isReady();
    showCanvas(canvases.street, isShown);
    streetDrawnAt = time;
    if (!isShown) {
      shownFor = 0;
      return false;
    }

    // It also builds up when the intro was skipped, or when its pictures come late. A pause shows
    // all of it, because nothing moves on then.
    shownFor += gsap.utils.clamp(0, REVEAL_STEP, passed);
    if (isPaused) {
      shownFor = REVEAL_TIME;
    }
    street.paint({ time: seconds, age, shownFor }, drawnView);
    if (isPaused || !isStageGone()) {
      drawFrontRain(contexts.dust, size, time, Math.min(1, shownFor / REVEAL_TIME));
    }
    return true;
  }

  function showCanvas(canvas: HTMLCanvasElement, isShown: boolean) {
    canvas.style.visibility = isShown ? 'visible' : 'hidden';
  }

  // ---------- Setup and controls ----------

  // Remember it here, because asking for it in every frame makes the browser measure the page
  window.addEventListener(
    'scroll',
    () => {
      scrolled = -stage.getBoundingClientRect().top;
    },
    { signal: listening.signal, passive: true },
  );

  // Follow the size of the stage and the text, not the window. The observer also runs once
  // right away.
  const resizeObserver = new ResizeObserver(() => {
    updateLayout();
    drawScene();
  });
  resizeObserver.observe(stage);
  resizeObserver.observe(textAbove);
  resizeObserver.observe(textBelow);

  return {
    load() {
      // After a failed load, forget it so that a replay can try again
      loading ??= loadArt().catch((error: unknown) => {
        loading = null;
        throw error;
      });
      return loading;
    },

    playIntro(onLightsUp) {
      mode = 'intro';
      frame = HAND_APPEARS;
      handleLightsUp = onLightsUp;
      drawScene();
      updateClock();
    },

    showFinished() {
      mode = 'finished';
      frame = layout?.timeline.standing ?? 0;
      shownFor = 0;
      streetDrawnAt = frame;
      handleLightsUp = null;
      drawScene();
      updateClock();
    },

    hide() {
      mode = 'hidden';
      handleLightsUp = null;
      drawScene();
      updateClock();
    },

    isHidden: () => mode === 'hidden',

    setPaused(shouldPause) {
      const isNew = shouldPause !== isPaused;
      isPaused = shouldPause;
      updateClock();
      if (isNew && isPaused) {
        drawScene();
      }
    },

    setSpeed(newSpeed) {
      speed = newSpeed;
    },

    destroy() {
      isDestroyed = true;
      resizeObserver.disconnect();
      listening.abort();
      gaze.destroy();
      street.destroy();
      updateClock();
      headline.reset();
    },
  };
}
