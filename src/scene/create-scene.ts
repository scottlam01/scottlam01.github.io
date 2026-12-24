import gsap from 'gsap';
import type { Silhouette } from './canvas-tools';
import { clearCanvas, createSilhouette, getContext } from './canvas-tools';
import { BLACK, CLEAR } from './colors';
import {
  CHARACTER_FEET_ROW,
  CHARACTER_MIDDLE_COLUMN,
  EDGE_PADDING,
  FLIGHT_HEIGHT,
  FLYER_FRAME_SIZE,
  FLYER_LOWEST_ROW,
  HAND_FRAME_SIZE,
  LIGHT_DETAIL,
} from './constants';
import type { Burst } from './layers/burst';
import {
  createBurst,
  drawBurstPixels,
  drawSparkGlow,
} from './layers/burst';
import {
  drawCharacter,
  drawLightOnCharacter,
  getCharacterFrame,
  getCharacterPose,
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
  drawTrail,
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
import type { LightRays } from './layers/rays';
import { createLightRays, drawLightRays } from './layers/rays';
import { createBeamProfile, drawFloorShadow, drawSpotlight } from './layers/spotlight';
import type { PixelGrid } from './pixel-grid';
import { createPixelGrid } from './pixel-grid';
import type { SceneSize } from './scene-size';
import { createSceneSize } from './scene-size';
import type { SpriteSet } from './sprites';
import { loadSprites } from './sprites';
import type { SceneTimeline } from './timeline';
import {
  createTimeline,
  DUST_GONE,
  FLIGHT_LENGTH,
  FLIGHT_STARTS,
  FRAME_DURATION_MS,
  HAND_BREAKS_UP,
  HAND_FADE_IN,
  HAND_GONE,
  HAND_HOLD,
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

// The hand starts at this scale and grows to its full size while it fades in
const HAND_FADE_IN_SCALE = 0.9;
const easeOut = gsap.parseEase('power3.out');

/**
 * The canvases of the scene, from back to front. The headline sits between burst and light.
 * The wall holds the curtain and the shadows on it.
 */
export interface SceneCanvases {
  wall: HTMLCanvasElement;
  burst: HTMLCanvasElement;
  light: HTMLCanvasElement;
  character: HTMLCanvasElement;
  hand: HTMLCanvasElement;
  dust: HTMLCanvasElement;
}

interface SceneOptions {
  canvases: SceneCanvases;
  /** The element that the scene fills. */
  stage: HTMLElement;
  /** The words of the headline, one element for each. */
  headlineWords: HTMLElement[];
  /** The last part of the text. On phones he stands below it. */
  details: HTMLElement;
}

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
  destroy(): void;
}

// What has to be loaded or worked out once
interface SceneArt {
  sprites: SpriteSet;
  handLayer: HandLayer;
  dust: Dust;
  lightRays: LightRays;
  beamProfile: HTMLCanvasElement;
  silhouette: Silhouette;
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

/** Creates the hero's canvas scene: the snap, the flight, the walk and the idling character. */
export function createScene({ canvases, stage, headlineWords, details }: SceneOptions): Scene {
  const contexts = {
    wall: getContext(canvases.wall),
    burst: getContext(canvases.burst),
    light: getContext(canvases.light),
    character: getContext(canvases.character),
    hand: getContext(canvases.hand),
    dust: getContext(canvases.dust),
  };
  const headline = createHeadlineLayer(headlineWords);

  let art: SceneArt | null = null;
  let layout: SceneLayout | null = null;
  let loading: Promise<void> | null = null;
  let mode: 'hidden' | 'intro' | 'finished' = 'hidden';
  // The time in animation frames. It is below 0 while the hand fades in and holds still.
  let frame = 0;
  let handDrawnAt: number | null = null;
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
      beamProfile: createBeamProfile(),
      silhouette: createSilhouette(),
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
    const textBottom = details.getBoundingClientRect().bottom - stage.getBoundingClientRect().top;
    const size = createSceneSize(
      stage.clientWidth,
      stage.clientHeight,
      textBottom,
      window.devicePixelRatio,
    );
    const timeline = createTimeline(size.paceCount, headlineWords.length);
    placeCanvases(size);
    layout = {
      size,
      timeline,
      curtain: createCurtain(contexts.wall, size),
      burst: createBurst(size),
      burstGrid: createPixelGrid(contexts.burst, size.width, size.height),
      characterGrid: createPixelGrid(contexts.character, size.width, size.height),
    };
    headline.measure();

    // A resized canvas is empty, so the hand has to be drawn again
    handDrawnAt = null;

    // On a wider stage the walk is longer. Don't make him walk again if he had arrived.
    if (mode === 'finished') {
      frame = Math.max(frame, timeline.standing);
    }
  }

  function placeCanvases(size: SceneSize) {
    // Most layers cover the whole stage. The smooth ones have more, smaller canvas pixels.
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

    // The hand has its own small canvas, placed on whole CSS pixels
    const handSize = `${HAND_FRAME_SIZE * size.handScale * pixelSize}px`;
    canvases.hand.width = HAND_FRAME_SIZE;
    canvases.hand.height = HAND_FRAME_SIZE;
    canvases.hand.style.width = handSize;
    canvases.hand.style.height = handSize;
    canvases.hand.style.left = `${Math.round((size.handLeft - EDGE_PADDING) * pixelSize)}px`;
    canvases.hand.style.top = `${Math.round((size.handTop - EDGE_PADDING) * pixelSize)}px`;
  }

  // ---------- The clock ----------

  function tick(_time: number, deltaTimeMs: number) {
    // The first moments only fade the hand in, so there is nothing to redraw
    frame += deltaTimeMs / FRAME_DURATION_MS;
    if (frame < 0) {
      placeHandAndShake();
    } else {
      drawScene();
    }

    // Tell the page once when he stops and the lights come up
    if (handleLightsUp && layout && frame >= layout.timeline.lightsUp) {
      const onLightsUp = handleLightsUp;
      handleLightsUp = null;
      mode = 'finished';
      onLightsUp();
    }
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
    if (time < FLIGHT_STARTS) {
      drawSnap(art, layout, time);
    } else {
      drawSpotlightScene(art, layout, time);
    }
    contexts.burst.putImageData(layout.burstGrid.imageData, 0, 0);
    drawHand(art, time);
    drawFlyingDust(art, layout, time);
    headline.draw(layout.timeline, time);

    // The curtain and the burst only exist from the snap on, and the curtain is torn away later.
    // Hide the canvases that aren't needed, so the browser doesn't have to paint them.
    showCanvas(canvases.wall, time >= SNAP && time < FLIGHT_STARTS + TEAR_LENGTH);
    showCanvas(canvases.burst, time >= SNAP);
    showCanvas(canvases.light, true);
    showCanvas(canvases.character, time >= FLIGHT_STARTS);
    showCanvas(canvases.hand, time < HAND_GONE);
    showCanvas(canvases.dust, time >= HAND_BREAKS_UP && time < DUST_GONE);
    placeHandAndShake();
  }

  function drawSnap(sceneArt: SceneArt, sceneLayout: SceneLayout, time: number) {
    const { sprites, silhouette, lightRays } = sceneArt;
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

    // The pixel burst
    drawBurstPixels(burstGrid, size, burst, time);
  }

  function drawSpotlightScene(sceneArt: SceneArt, sceneLayout: SceneLayout, time: number) {
    const { sprites, silhouette, beamProfile } = sceneArt;
    const { size, timeline, curtain, burstGrid, characterGrid } = sceneLayout;
    const flightTime = time - FLIGHT_STARTS;
    const walkTime = time - WALK_STARTS;
    const isFlying = flightTime <= FLIGHT_LENGTH;
    const isTearing = flightTime < TEAR_LENGTH;

    // 1. The curtain tears away behind him, with his shadow on what is left of it
    if (isTearing) {
      drawCurtainTear(burstGrid, size, flightTime);
      drawCurtain(contexts.wall, size, curtain, time);
      if (isFlying) {
        drawFlyerShadow(contexts.wall, size, sprites.flyer, silhouette, flightTime);
      }
    } else {
      burstGrid.colors.fill(BLACK);
    }

    // 2. The spotlight follows him a moment later, in the air and on the ground
    const pose = walkTime < 0 ? null : getCharacterPose(timeline, walkTime);
    const lightX = pose
      ? getTrailingLightX(size, timeline, walkTime)
      : getFlyerX(size, flightTime - LIGHT_DELAY_IN_FLIGHT);
    clearCanvas(contexts.light, LIGHT_DETAIL);
    drawSpotlight(contexts.light, size, beamProfile, flightTime, lightX);

    // 3. His shadow on the floor, then himself
    characterGrid.colors.fill(CLEAR);
    if (pose) {
      drawFloorShadow(contexts.light, size, {
        image: sprites.character.image,
        frame: getCharacterFrame(pose),
        x: size.middleX + pose.offsetX,
        middleColumn: CHARACTER_MIDDLE_COLUMN,
        feetRow: CHARACTER_FEET_ROW,
        height: 0,
        strength: 0.9,
      });
      drawCharacter(characterGrid, size, sprites.character, pose);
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

    // 4. The trail stays for a while after he has left the screen
    drawTrail(characterGrid, size, flightTime);
    if (isFlying) {
      drawFlyer(characterGrid, size, sprites.flyer, flightTime);
    }
    contexts.character.putImageData(characterGrid.imageData, 0, 0);
    if (pose) {
      drawLightOnCharacter(contexts.character, size, pose);
    }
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
    const progress = easeOut(gsap.utils.clamp(0, 1, (frame + HAND_HOLD) / HAND_FADE_IN));
    const scale = HAND_FADE_IN_SCALE + (1 - HAND_FADE_IN_SCALE) * progress;
    canvases.hand.style.transform = progress < 1 ? `scale(${scale.toFixed(4)})` : shake;
    canvases.hand.style.opacity = progress.toFixed(3);
    canvases.light.style.transform = shake;
    canvases.light.style.opacity = progress.toFixed(3);
  }

  function showCanvas(canvas: HTMLCanvasElement, isShown: boolean) {
    canvas.style.visibility = isShown ? 'visible' : 'hidden';
  }

  // ---------- Setup and controls ----------

  // Follow the size of the stage and the text, not the window. The observer also runs once
  // right away.
  const resizeObserver = new ResizeObserver(() => {
    updateLayout();
    drawScene();
  });
  resizeObserver.observe(stage);
  resizeObserver.observe(details);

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
      frame = -HAND_HOLD;
      handleLightsUp = onLightsUp;
      drawScene();
      updateClock();
    },

    showFinished() {
      mode = 'finished';
      frame = layout?.timeline.standing ?? 0;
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
      isPaused = shouldPause;
      updateClock();
    },

    destroy() {
      isDestroyed = true;
      resizeObserver.disconnect();
      updateClock();
      headline.reset();
    },
  };
}
