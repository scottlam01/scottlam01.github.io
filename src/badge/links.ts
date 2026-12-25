import { DEEP_GOLD, PURPLE, WARM_GOLD } from './colors';
import { CARD_WIDTH, CLIP_ABOVE_CARD } from './constants';
import type { BadgePose, BadgeSide } from './motion';
import { drawPicture, fillBox } from './pixel-art';
import { drawText, measureText, SMALL_FONT } from './pixel-font';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

// The address under the barcode and under the code, and the row it starts in
const ADDRESS = 'github.com/scottlam01';
const ADDRESS_TOP = 131;

// The part of both sides that opens the page, in art pixels. It is a little higher than the words,
// so that they are easy to tap.
const ADDRESS_BOX: Box = { left: 7, top: 130, width: 94, height: 16 };

// The code on the back opens it too, but the card doesn't come closer for it
const CODE_BOX: Box = { left: 6, top: 62, width: 66, height: 66 };

const LINK_STYLE = 'position:absolute;display:none;cursor:pointer;-webkit-touch-callout:none;';

// The least height of a link in CSS pixels
const TAP_HEIGHT = 44;

// An arrow that points out of the page, like the one after the other links of the site
const ARROW = ['.####', '...##', '..#.#', '.#..#', '#....'];
const ARROW_GAP = 3;
const ARROW_COLORS = { '#': DEEP_GOLD };

// The gold light over the words while the mouse is on them
const LIGHT_MARGIN = 3;
const TEXT_HEIGHT = 8;

/** The words on one of the sides, or the code on the back. */
export type LinkPart = BadgeSide | 'code';

/** The links on both sides of the card. */
export interface CardLinks {
  elements: HTMLElement[];
  /** Tells whether an event is on the words of a side, on the code, or on neither. */
  find(target: EventTarget | null): LinkPart | null;
  /** Shows the link of the side that faces the visitor, over its words. */
  place(side: BadgeSide, scale: number): void;
}

/** Makes a real link for each side, so that the browser shows where it goes. */
export function createCardLinks(url: string): CardLinks {
  const links = { front: createLink(url), back: createLink(url), code: createLink(url) };
  let placed = '';

  return {
    elements: Object.values(links),

    find(target) {
      if (target === links.code) {
        return 'code';
      }
      if (target === links.front) {
        return 'front';
      }
      return target === links.back ? 'back' : null;
    },

    place(side, scale) {
      const key = `${side} ${scale}`;
      if (key === placed) {
        return;
      }
      placed = key;
      placeLink(links.front, ADDRESS_BOX, scale, side === 'front');
      placeLink(links.back, ADDRESS_BOX, scale, side === 'back');
      placeLink(links.code, CODE_BOX, scale, side === 'back');
    },
  };
}

function placeLink({ style }: HTMLElement, box: Box, scale: number, isShown: boolean) {
  style.display = isShown ? 'block' : 'none';
  style.left = `${box.left * scale}px`;
  // A small badge needs a higher link to stay easy to tap, so it reaches up over the barcode
  const height = Math.max(box.height * scale, TAP_HEIGHT);
  style.top = `${(box.top + box.height) * scale - height}px`;
  style.width = `${box.width * scale}px`;
  style.height = `${height}px`;
}

function createLink(url: string): HTMLAnchorElement {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener';
  link.draggable = false;
  // The same link is in the text next to the badge, for people who use a keyboard
  link.tabIndex = -1;
  link.style.cssText = LINK_STYLE;
  return link;
}

/** Writes the address as a link, with a gold line under it and an arrow after it. */
export function drawAddress(context: CanvasRenderingContext2D): void {
  const { left, width } = getAddressPlace();
  drawText(context, { font: SMALL_FONT, text: ADDRESS, x: left, y: ADDRESS_TOP, color: PURPLE });
  fillBox(context, left, ADDRESS_TOP + TEXT_HEIGHT - 1, width, 1, DEEP_GOLD);
  drawPicture(context, ARROW, left + width + ARROW_GAP, ADDRESS_TOP + 1, ARROW_COLORS);
}

/** Draws gold light over the address. */
export function drawAddressLight(context: CanvasRenderingContext2D): void {
  const { left, width } = getAddressPlace();
  // Multiplying keeps the words dark
  context.globalCompositeOperation = 'multiply';
  fillBox(
    context,
    left - LIGHT_MARGIN,
    ADDRESS_TOP - 2,
    width + LIGHT_MARGIN * 2 + ARROW_GAP + ARROW[0].length,
    TEXT_HEIGHT + 1,
    WARM_GOLD,
  );
  context.globalCompositeOperation = 'source-over';
}

// The words and the arrow stand in the middle together
function getAddressPlace(): { left: number; width: number } {
  const width = measureText(SMALL_FONT, ADDRESS, 1);
  const wholeWidth = width + ARROW_GAP + ARROW[0].length;
  return { left: Math.round((CARD_WIDTH - wholeWidth) / 2), width };
}

/**
 * Turns the swing, the nod and the zoom of the card into a CSS transform. The card grows from its
 * link, so that the link stays under the mouse.
 */
export function getCardPlace(pose: BadgePose, scale: number, depth: number): string {
  const { top, height } = ADDRESS_BOX;
  const linkY = (CLIP_ABOVE_CARD + top + height / 2) * scale;
  const zoom = pose.zoom.toFixed(4);
  return (
    `translate3d(${pose.x.toFixed(2)}px, ${pose.y.toFixed(2)}px, ${depth}px) ` +
    `rotateZ(${-pose.angle}rad) rotateX(${-pose.pitch}rad) ` +
    `translateY(${linkY}px) scale3d(${zoom}, ${zoom}, ${zoom}) translateY(${-linkY}px)`
  );
}
