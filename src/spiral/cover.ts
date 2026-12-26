import { CARD_ASPECT, CORNER, projectCardSpot, STEP_ANGLE } from './shape';

// How many steps the outline takes along each edge and around each corner of a card
const EDGE_STEPS = 10;
const CORNER_STEPS = 4;

// Something in the middle can glow past its box by this much of the width and height of the box
const GLOW_ROOM = 0.5;

// The outline of a flat card. The staircase bends it the same way as the card itself.
const OUTLINE = getOutline();

/** Where something in the middle of the staircase is on the page, in CSS pixels. */
export interface MiddleBox {
  width: number;
  height: number;
  /** The middle of the front card, from the top left corner of this box. */
  cardX: number;
  cardY: number;
  /** How tall the front card is. */
  cardHeight: number;
}

/**
 * Cuts the cards in front out of something that stands in the middle of the staircase and is drawn
 * over it. The cards at the back stay behind it.
 *
 * @returns A value for the CSS property clip-path.
 */
export function getUncoveredPart(position: number, cardCount: number, box: MiddleBox): string {
  const cards: string[] = [];
  for (let card = 0; card < cardCount; card++) {
    const place = card - position;
    // The near half of the cylinder is in front of its middle
    if (Math.cos(place * STEP_ANGLE) <= 0) {
      continue;
    }
    const points = OUTLINE.map(({ across, down }) => {
      const spot = projectCardSpot(place, across, down);
      return {
        x: box.cardX + spot.x * box.cardHeight,
        y: box.cardY - spot.y * box.cardHeight,
      };
    });
    if (isOverBox(points, box)) {
      cards.push(`M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`);
    }
  }
  if (cards.length === 0) {
    return 'none';
  }

  // With evenodd, a shape inside another one is a hole
  const { left, right, top, bottom } = getEdges(box);
  return `path(evenodd, "M${left} ${top}H${right}V${bottom}H${left}Z${cards.join('')}")`;
}

function isOverBox(points: Array<{ x: number; y: number }>, box: MiddleBox): boolean {
  const across = points.map(({ x }) => x);
  const down = points.map(({ y }) => y);
  const { left, right, top, bottom } = getEdges(box);
  return (
    Math.max(...across) > left &&
    Math.min(...across) < right &&
    Math.max(...down) > top &&
    Math.min(...down) < bottom
  );
}

// The edges of the box with the room for its glow
function getEdges({ width, height }: MiddleBox) {
  return {
    left: -width * GLOW_ROOM,
    right: width * (1 + GLOW_ROOM),
    top: -height * GLOW_ROOM,
    bottom: height * (1 + GLOW_ROOM),
  };
}

// Walks around a card with round corners, clockwise from the top left. Both numbers go from 0 to 1.
function getOutline(): Array<{ across: number; down: number }> {
  const cornerWidth = CORNER / CARD_ASPECT;
  const corners = [
    { across: cornerWidth, down: CORNER, angle: Math.PI },
    { across: 1 - cornerWidth, down: CORNER, angle: 1.5 * Math.PI },
    { across: 1 - cornerWidth, down: 1 - CORNER, angle: 0 },
    { across: cornerWidth, down: 1 - CORNER, angle: 0.5 * Math.PI },
  ];
  const turns = corners.flatMap((corner) =>
    Array.from({ length: CORNER_STEPS + 1 }, (_, step) => {
      const angle = corner.angle + (step / CORNER_STEPS) * 0.5 * Math.PI;
      return {
        across: corner.across + Math.cos(angle) * cornerWidth,
        down: corner.down + Math.sin(angle) * CORNER,
      };
    }),
  );

  // The edges between the corners bend too, so they need points of their own
  return turns.flatMap((from, index) => {
    const isEdge = index % (CORNER_STEPS + 1) === CORNER_STEPS;
    if (!isEdge) {
      return [from];
    }
    const to = turns[(index + 1) % turns.length];
    return Array.from({ length: EDGE_STEPS }, (_, step) => ({
      across: from.across + ((to.across - from.across) * step) / EDGE_STEPS,
      down: from.down + ((to.down - from.down) * step) / EDGE_STEPS,
    }));
  });
}
