import type { GradientStops } from '../scene/canvas-tools';
import { addStops } from '../scene/canvas-tools';
import type { BadgeSize } from './badge-size';
import { getShadowColor } from './colors';
import {
  CARD_HEIGHT,
  CARD_THICKNESS,
  CARD_WIDTH,
  CLIP_ABOVE_CARD,
  CLIP_HEIGHT,
  CLIP_WIDTH,
  GLINT_MARGIN,
} from './constants';
import type { Front } from './front';
import type { GoldShine } from './gold-shine';
import type { LanyardArt } from './lanyard';
import { drawAddressLight, getCardPlace } from './links';
import { limit } from './math';
import type { BadgePose, BadgeSide } from './motion';
import type { Surface } from './pixel-art';
import {
  createDarkCopy,
  createSurface,
  fillBox,
  fillWithArt,
  LAYER_STYLE,
  resizeCanvas,
} from './pixel-art';
import type { Point } from './swing';

// How far in front of the middle of the card each sheet is, in art pixels. The sheets in the
// middle give the card and the clip their thickness.
const CARD_FRONT_DEPTH = CARD_THICKNESS / 2;
const CARD_EDGE_DEPTHS = [-0.6 * CARD_FRONT_DEPTH, 0, 0.6 * CARD_FRONT_DEPTH];
const CLIP_FRONT_DEPTH = 2.2;
const CLIP_EDGE_DEPTHS = [-1.5, -0.5, 0.5, 1.5];
const LINK_SHINE = 0.3;
const CARD_EDGE_DARKNESS = 0.45;
const CLIP_EDGE_DARKNESS = 0.5;

// The soft lamp light on the card: where it lands when the card hangs still, and how far it
// slides when the card turns
const LAMP_LEFT = -17;
const LAMP_TOP = 18;
const LAMP_RADIUS = 92;
const LAMP_SLIDE = 200;
const LAMP_SWING_SLIDE = 30;
const LAMP_DRAG_SLIDE = 0.4;
const WIDEST_LAMP_ANGLE = 1.2;
const LAMP_STOPS: GradientStops = [
  [0, 'rgba(247, 220, 148, 0.19)'],
  [0.4, 'rgba(247, 220, 148, 0.11)'],
  [0.75, 'rgba(240, 200, 98, 0.03)'],
  [1, 'rgba(240, 200, 98, 0)'],
];

// The card gets darker when it turns away from the visitor
const DARKEST_SHADE = 0.5;

// The shade changes in steps of this much, too small to see, so that the card is drawn less often
const SHADE_STEP = 1 / 96;

// The bright band on the clip
const CLIP_SHINE_COLOR = 'rgba(255, 240, 200, 0.3)';
const CLIP_SHINE_HEIGHT = 5;

const SPACE_STYLE = `${LAYER_STYLE}transform-style:preserve-3d;width:0;height:0;`;
const SHEET_STYLE = `${LAYER_STYLE}transform-origin:0 0;`;
const ONE_SIDED_STYLE = 'backface-visibility:hidden;-webkit-backface-visibility:hidden;';

// One flat canvas of the stack that makes up the card and the clip
interface Sheet extends Surface {
  kind: 'card' | 'clip';
  /** How far it is in front of the middle of the card, in art pixels. */
  depth: number;
  /** The back is only seen from behind, and the front only from the front. */
  facing: 'front' | 'back' | 'both';
}

/** The drawings that the card is made of. */
export interface CardViewOptions {
  front: Front;
  backArt: HTMLCanvasElement;
  lanyardArt: LanyardArt;
  shine: GoldShine;
}

/** The card and the clip on the page. */
export interface CardView {
  /** The parts of the view, from back to front. */
  elements: HTMLElement[];
  resize(size: BadgeSize): void;
  draw(size: BadgeSize, pose: BadgePose): void;
}

/** Draws the card and the clip as stacked canvases that the browser turns in 3D. */
export function createCardView(options: CardViewOptions): CardView {
  const { front, backArt, lanyardArt, shine } = options;

  // The element that moves, inside one that stays in place
  const space = document.createElement('div');
  space.style.cssText = SPACE_STYLE;
  const card = document.createElement('div');
  card.style.cssText = SPACE_STYLE;
  space.append(card);

  const cardEdges = CARD_EDGE_DEPTHS.map((depth) => createSheet('card', depth, 'both'));
  const cardFaces = {
    front: createSheet('card', CARD_FRONT_DEPTH, 'front'),
    back: createSheet('card', -CARD_FRONT_DEPTH, 'back'),
  };
  const clipEdges = CLIP_EDGE_DEPTHS.map((depth) => createSheet('clip', depth, 'both'));
  const clipFaces = {
    front: createSheet('clip', CLIP_FRONT_DEPTH, 'front'),
    back: createSheet('clip', -CLIP_FRONT_DEPTH, 'back'),
  };
  const sheets = [
    ...cardEdges,
    cardFaces.front,
    cardFaces.back,
    ...clipEdges,
    clipFaces.front,
    clipFaces.back,
  ];
  card.append(...sheets.map((sheet) => sheet.canvas));

  // The glints lie over the card and are larger than it
  const glints = createSurface(1, 1);
  glints.canvas.style.cssText = SHEET_STYLE;

  // The face is mixed at its own size first, then enlarged
  const face = createSurface(CARD_WIDTH, CARD_HEIGHT);
  const lamp = createSurface(CARD_WIDTH, CARD_HEIGHT);
  const cardEdgeArt = createDarkCopy(front.canvas, CARD_EDGE_DARKNESS);
  const clipEdgeArt = createDarkCopy(lanyardArt.clipCore, CLIP_EDGE_DARKNESS);

  // What is on the canvases now, so that nothing is drawn again while it looks the same
  let drawnFace = '';
  let drawnLamp = '';
  let drawnGlints = -1;
  let faceRatio = 0;
  const drawnClipShine = { front: NaN, back: NaN };

  // The faces get more pixels while the card is close, so that they stay sharp
  function sizeFaces({ scale, pixelRatio }: BadgeSize, zoom: number) {
    const ratio = zoom > 1 ? (pixelRatio * (scale + 1)) / scale : pixelRatio;
    if (ratio !== faceRatio) {
      faceRatio = ratio;
      drawnFace = '';
      for (const { canvas } of [cardFaces.front, cardFaces.back]) {
        resizeCanvas(canvas, CARD_WIDTH * scale, CARD_HEIGHT * scale, ratio);
      }
    }
  }

  function drawFace(size: BadgeSize, pose: BadgePose) {
    const { context } = face;
    const art = pose.side === 'front' ? front.canvas : backArt;

    // How much it turns away or nods forward. The angle is the same for both sides.
    const angle = Math.atan(Math.tan(pose.yaw + pose.turn * Math.PI));
    const fullShade = 0.62 * (1 - Math.cos(angle)) + Math.max(0, pose.pitch) * 0.45;
    const shade = Math.round(Math.min(DARKEST_SHADE, fullShade) / SHADE_STEP) * SHADE_STEP;
    const lampPlace = getLampPlace(size, pose, angle);

    // A card that only sways looks the same for many frames, and the browser just moves it
    const key = [
      pose.side,
      pose.side === 'front' ? front.getVersion() : 0,
      shine.getLightVersion(),
      shade,
      lampPlace.x,
      lampPlace.y,
      pose.link,
    ].join(' ');
    if (key === drawnFace) {
      return;
    }
    drawnFace = key;

    // The card's own drawing with the gold shine on it
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    context.drawImage(art, 0, 0);
    // The shine is weaker over a link, so that the code is easy to scan
    context.globalAlpha = pose.link ? LINK_SHINE : 1;
    context.drawImage(shine.light, 0, 0);
    context.globalAlpha = 1;
    if (pose.link === pose.side) {
      drawAddressLight(context);
    }

    // Darken it
    context.globalCompositeOperation = 'source-atop';
    fillBox(context, 0, 0, CARD_WIDTH, CARD_HEIGHT, getShadowColor(shade));

    // Add the lamp light, which brightens what is under it
    drawLamp(art, pose.side, lampPlace);
    context.globalCompositeOperation = 'screen';
    context.drawImage(lamp.canvas, 0, 0);

    fillWithArt(cardFaces[pose.side], face.canvas);
  }

  function drawLamp(art: HTMLCanvasElement, side: BadgeSide, { x, y }: Point) {
    const { context } = lamp;
    const key = `${side} ${x} ${y}`;
    if (key === drawnLamp) {
      return;
    }
    drawnLamp = key;

    // Replace the old light with a round glow
    const glow = context.createRadialGradient(x, y, 0, x, y, LAMP_RADIUS);
    addStops(glow, LAMP_STOPS);
    context.globalCompositeOperation = 'copy';
    context.fillStyle = glow;
    context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    // Keep only what falls on the card, and not in the slot
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(art, 0, 0);
  }

  function drawClip(pose: BadgePose) {
    // One bright band across the steel moves with the turn, in whole pixels
    const slide = (pose.yaw + pose.angle) * 60 + pose.pitch * 40;
    const shineTop = Math.round(CLIP_HEIGHT * 0.3 + slide);
    if (drawnClipShine[pose.side] === shineTop) {
      return;
    }
    drawnClipShine[pose.side] = shineTop;

    const { canvas, context } = clipFaces[pose.side];
    fillWithArt({ canvas, context }, lanyardArt.clipFace);
    context.save();
    context.globalCompositeOperation = 'source-atop';
    context.scale(canvas.width / CLIP_WIDTH, canvas.height / CLIP_HEIGHT);
    for (let x = 0; x < CLIP_WIDTH; x++) {
      const y = shineTop - Math.floor(x / 2);
      fillBox(context, x, y, 1, CLIP_SHINE_HEIGHT, CLIP_SHINE_COLOR);
    }
    context.restore();
  }

  return {
    elements: [space, glints.canvas],

    resize({ scale, pixelRatio }) {
      for (const sheet of sheets) {
        placeSheet(sheet, scale, pixelRatio);
      }

      // The edges always look the same, so they are only drawn here
      for (const edge of cardEdges) {
        fillWithArt(edge, cardEdgeArt);
      }
      for (const edge of clipEdges) {
        fillWithArt(edge, clipEdgeArt);
      }

      const { width, height } = shine.glints;
      resizeCanvas(glints.canvas, width * scale, height * scale, pixelRatio);

      // A new size wipes the canvases, so everything has to be drawn again
      drawnFace = '';
      drawnGlints = -1;
      faceRatio = pixelRatio;
      drawnClipShine.front = NaN;
      drawnClipShine.back = NaN;
    },

    draw(size, pose) {
      // Move the card, then turn it
      const { scale } = size;
      const depth = (-CARD_THICKNESS / 2) * scale;
      const place = getCardPlace(pose, scale, depth);
      card.style.transform = `${place} rotateY(${pose.yaw + pose.turn * Math.PI}rad)`;

      // The browser has less to put together when it leaves out what can't be seen
      show(cardFaces.front, pose.side === 'front');
      show(cardFaces.back, pose.side === 'back');
      show(clipFaces.front, pose.side === 'front');
      show(clipFaces.back, pose.side === 'back');
      show(glints, shine.hasGlints());

      sizeFaces(size, pose.zoom);
      drawFace(size, pose);
      drawClip(pose);

      // The glints move along with the card, but they don't flip with it
      const left = (-CARD_WIDTH / 2 - GLINT_MARGIN) * scale;
      const top = (CLIP_ABOVE_CARD - GLINT_MARGIN) * scale;
      glints.canvas.style.transform =
        `${place} rotateY(${pose.yaw}rad) translate(${left}px, ${top}px)`;
      if (drawnGlints !== shine.getGlintVersion()) {
        drawnGlints = shine.getGlintVersion();
        fillWithArt(glints, shine.glints);
      }
    },
  };
}

function show({ canvas }: Surface, isShown: boolean) {
  canvas.style.visibility = isShown ? 'visible' : 'hidden';
}

// The light slides over the card as it turns, nods, swings and moves, in whole pixels
function getLampPlace(size: BadgeSize, pose: BadgePose, angle: number): Point {
  const turn = limit(angle, -WIDEST_LAMP_ANGLE, WIDEST_LAMP_ANGLE);
  const moved = (pose.x - size.middleX) / size.scale;
  return {
    x: Math.round(
      CARD_WIDTH / 2 + LAMP_LEFT - Math.tan(turn) * LAMP_SLIDE - moved * LAMP_DRAG_SLIDE,
    ),
    y: Math.round(
      LAMP_TOP - Math.tan(pose.pitch) * LAMP_SLIDE + Math.sin(pose.angle) * LAMP_SWING_SLIDE,
    ),
  };
}

function createSheet(kind: Sheet['kind'], depth: number, facing: Sheet['facing']): Sheet {
  const surface = createSurface(1, 1);
  surface.canvas.style.cssText = SHEET_STYLE + (facing === 'both' ? '' : ONE_SIDED_STYLE);
  return { ...surface, kind, depth, facing };
}

// Sizes a sheet and puts it at its depth, centered under the strap
function placeSheet({ canvas, kind, depth, facing }: Sheet, scale: number, pixelRatio: number) {
  const width = (kind === 'card' ? CARD_WIDTH : CLIP_WIDTH) * scale;
  const height = (kind === 'card' ? CARD_HEIGHT : CLIP_HEIGHT) * scale;
  const top = kind === 'card' ? CLIP_ABOVE_CARD * scale : 0;
  resizeCanvas(canvas, width, height, pixelRatio);

  // Sheets on the back are turned around
  const turn = facing === 'back' ? ` translateX(${width}px) rotateY(180deg)` : '';
  canvas.style.transform = `translate3d(${-width / 2}px, ${top}px, ${depth * scale}px)${turn}`;
}
