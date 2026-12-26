import type { StreetLines } from './street-lines';

/** One picture of a walk is this wide, in pixels of the people. */
export const PERSON_WIDTH = 64;

/** Nobody is taller than this, and no reflection is longer. */
export const PERSON_REACH = 100;

// Everyone who walks in one direction is equally fast, so that nobody runs into someone's back. The
// speed is in pixels of the people in each second.
const LEFT_SPEED = -50;
const RIGHT_SPEED = 42;

// Everyone leaves on one side and comes back on the other. The way is at least this long, so that
// a narrow screen only shows about one of them at a time.
const SHORTEST_WAY = 1000;

// The rows of the picture are the drawings. "steps" is how far the foot on the ground moves back
// from each picture of the walk to the next one, so the body has to move just as far. "start" is a
// part of the way, and "lane" is a part of the path, from 0 at the far side to 1 at the near one.
// When he lands, someone is on each side of him.
const PEOPLE = [
  { drawing: 1, speed: RIGHT_SPEED, steps: [4, 5, 5, 5, 4, 4, 4, 7, 6, 6], start: 0.1, lane: 0.1 },
  { drawing: 3, speed: LEFT_SPEED, steps: [3, 4, 4, 4, 4, 4, 4, 4, 6, 6], start: 0.95, lane: 0.65 },
  { drawing: 2, speed: RIGHT_SPEED, steps: [5, 6, 5, 5, 5, 5, 4, 5, 4, 5], start: 0.6, lane: 0.4 },
  { drawing: 0, speed: LEFT_SPEED, steps: [4, 5, 6, 5, 6, 5, 6, 6, 7, 7], start: 0.45, lane: 0.95 },
];

// Two people who come toward each other make room. People who walk to the right go to the far side
// of the path, and the others to the near side. They start this far apart, and have made all the
// room before they meet, in pixels of the people.
const SEEN_AT = 300;
const ROOM_MADE_AT = 90;

// The cat sits next to the lamp and looks at him. The place is in his pixels, from the middle and
// from the horizon. Each picture shows for a part of a second, and the first one most of the time.
const CAT = { drawing: 4, x: 33, below: 53, pictureTime: 0.13 };
const CAT_PICTURES = [
  ...[1, 2, 2, 1, 0, 5, 5, 0],
  ...Array.from({ length: 22 }, () => 0),
  8,
  ...Array.from({ length: 30 }, () => 0),
];

type Person = (typeof PEOPLE)[number];

/** How many people are on the street, and the cat. */
export const PERSON_COUNT = PEOPLE.length + 1;

/** Where everyone walks. */
export interface PeoplePlaces {
  /**
   * Four numbers for each person: the place of the feet in CSS pixels, and the column and the row
   * in the picture. People who walk to the right have a negative column, one lower than the real
   * one, because the drawings face left.
   */
  places: number[];
  /** How far the body of each person is to the right of the feet, in pixels of the people. */
  leans: number[];
  /** The first and the last row with a person, a shadow or a reflection, in CSS pixels. */
  rows: [first: number, last: number];
}

/**
 * Tells where everyone walks at this time, in seconds. `camera` is how far the mouse moves the eye,
 * in CSS pixels. The feet stay on their spot of the ground until the next picture.
 */
export function getPeople(lines: StreetLines, time: number, camera: number): PeoplePlaces {
  const { width, middleX, pixelRatio, personPixel, pathTop, pathBottom } = lines;
  const way = Math.max(SHORTEST_WAY, width / personPixel + PERSON_WIDTH);
  const horizon = lines.wallFoot - lines.wallBelowHorizon;
  // Start their pixels on a whole pixel of the canvas
  const snap = (length: number) => Math.round(length * pixelRatio) / pixelRatio;

  const people = PEOPLE.map((person) => {
    const { drawing, speed, steps, start } = person;
    const direction = Math.sign(speed);
    const walked = Math.abs(speed) * time;
    const { picture, feet, step } = getPicture(steps, walked);
    const place = start * way + direction * feet;
    const fromMiddle = place - Math.floor(place / way) * way - way / 2;

    // They only change lanes when they lift a foot, so look at the start of this step
    const lane = getLane(person, feet / Math.abs(speed), way);
    const y = pathTop + lane * (pathBottom - pathTop);

    // The ground under their feet moves with the mouse, less than the shops and more than his
    const nearness = (y - horizon) / lines.feetBelowHorizon;
    const x = middleX + fromMiddle * personPixel - camera * (1 - nearness);
    return {
      y,
      place: [snap(x), snap(y), direction > 0 ? -1 - picture : picture, drawing],
      lean: direction * (walked - feet - step / 2),
    };
  });
  // The near ones cover the far ones
  people.sort((one, other) => one.y - other.y);

  const { below, pictureTime } = CAT;
  const catPicture = CAT_PICTURES[Math.floor(time / pictureTime) % CAT_PICTURES.length];
  const catNearness = (below * lines.characterPixel) / lines.feetBelowHorizon;
  const catX = middleX + CAT.x * lines.characterPixel - camera * (1 - catNearness);
  const catY = horizon + below * lines.characterPixel;
  const feet = [...people.map(({ place }) => place[1]), snap(catY)];
  return {
    rows: [
      Math.min(...feet) - PERSON_REACH * personPixel,
      Math.max(...feet) + PERSON_REACH * personPixel,
    ],
    places: [
      ...people.flatMap(({ place }) => place),
      ...[snap(catX), snap(catY), catPicture, CAT.drawing],
    ],
    leans: [...people.map(({ lean }) => lean), 0],
  };
}

// Finds the part of the path where someone walks at this time. It is the own lane, unless somebody
// comes the other way.
function getLane({ speed, start, lane }: Person, time: number, way: number): number {
  const place = start * way + speed * time;
  let room = 0;
  for (const other of PEOPLE) {
    if (Math.sign(other.speed) === Math.sign(speed)) {
      continue;
    }
    // The way is a loop, so measure in both directions
    const ahead = Math.abs(other.start * way + other.speed * time - place) % way;
    const distance = Math.min(ahead, way - ahead);
    const near = Math.max(0, Math.min(1, (SEEN_AT - distance) / (SEEN_AT - ROOM_MADE_AT)));
    room = Math.max(room, near * near * (3 - 2 * near));
  }
  const side = speed > 0 ? 0 : 1;
  return lane + (side - lane) * room;
}

// Finds the picture of the walk after this distance, how far the feet are, and the next step
function getPicture(steps: number[], walked: number) {
  const stride = steps.reduce((sum, step) => sum + step, 0);
  let feet = Math.floor(walked / stride) * stride;
  let picture = 0;
  while (picture < steps.length - 1 && walked >= feet + steps[picture]) {
    feet += steps[picture];
    picture += 1;
  }
  return { picture, feet, step: steps[picture] };
}
