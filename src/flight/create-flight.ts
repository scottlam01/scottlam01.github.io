import gsap from 'gsap';
import { getTurn } from '../sky/aura';
import { getHeightAtPageEnd } from './page-end';
import type { AuraSprite } from '../sky/aura-sprite';
import { createAuraSprite, FLYER_CUT } from '../sky/aura-sprite';
import type { Landing } from './landing';
import {
  createLanding,
  LANDING_STARTS,
  LANDING_URL,
  LIFTOFF,
  MIDDLE_HEIGHT,
  TAKE_OFF_ENDS,
  TOUCHDOWN,
} from './landing';

const FLYER_URL = '/sprites/character/fly.webp';

// One pixel of the drawings is this many CSS pixels, the same as where he lands
const PIXEL = 2;

// The flying drawings look to the left. Each one stays for this many seconds.
const FLYER_COUNT = 6;
const FLYER_TIME = 0.08;

// The last rows of the drawing of him standing are empty
const EMPTY_ROWS = 5;

// He takes off and lands when his feet are this far down the window, as a part of its height
const TAKE_OFF_HEIGHT = 0.4;
const LANDING_HEIGHT = 0.42;

// Between them the page scrolls by at least this many window heights
const SHORTEST_SCROLL = 0.6;

// On phones the skills are long. If the way is longer than this, he flies off to the left and
// comes back from the right before the letter. Both parts take this many window heights.
const LONGEST_SCROLL = 2.2;
const LEAVING_SCROLL = 0.5;
const COMING_SCROLL = 0.9;

// This place of his way is then out of sight
const HIDDEN_PLACE = 0.4;

// On tall windows the page ends before that, so he lands this much earlier than its end
const END_ROOM = 0.02;

// He follows the scroll softly, and takes at least this many seconds for the whole way. So he
// also flies when a link jumps to the end of the page.
const FOLLOW_SPEED = 9;
const SHORTEST_FLIGHT = 1.4;

// He bends his knees and rises this many times slower, and also comes down softly
const KNEES_SLOWDOWN = 5;
const RISE_SLOWDOWN = 1.8;
const LANDING_SLOWDOWN = 2;

// Closer to the goal than this, he is there. Where he stands, he has stood up by then.
const NEAR = 0.0005;
const NEAR_EDGE = 0.003;

// Stardust in the colors of the two orbs falls behind him while he moves
const DUST_COLORS = ['#c9b3ff', '#8b3dff', '#ffe08a', '#f5b832'];
const DUST_LIFE = 0.9;
const DUST_GAP = 5;
const DUST_SPREAD = 22;
const DUST_FALL = 26;

// The orbs turn this much faster while he moves, from 0 to 1
const ENERGY = 0.5;

// While the page rests, he floats up and down by this many pixels
const FLOAT = { height: 3, speed: 2.4 };

interface Point {
  x: number;
  y: number;
}

interface Dust extends Point {
  color: string;
  age: number;
}

/** His flight from the skills to the letter. */
export interface Flight {
  destroy(): void;
}

/**
 * Lets him fly over the page, from the skills to the letter. The scroll carries him, so he also
 * flies back.
 *
 * @param canvas Covers the window. It only shows while he is in the air.
 * @param first The element of him standing on the skills.
 * @param last The element of him standing on the letter.
 */
export function createFlight(
  canvas: HTMLCanvasElement,
  first: HTMLElement,
  last: HTMLElement,
): Flight {
  const context = canvas.getContext('2d');
  const listening = new AbortController();
  const flyer = new Image();
  const lander = new Image();
  let place = 0;
  let isFacingRight = false;
  let isLeaving = false;
  let isRunning = false;
  let time = 0;
  let turn = 0;
  let sprites: { flyer: AuraSprite; landing: Landing } | null = null;
  let dust: Dust[] = [];
  let lastDust: Point | null = null;

  // Until his drawings are there, he just stands on the letter
  flyer.src = FLYER_URL;
  lander.src = LANDING_URL;
  Promise.all([flyer.decode(), lander.decode()]).then(
    () => {
      if (listening.signal.aborted) {
        return;
      }
      sprites = { flyer: createAuraSprite(flyer, FLYER_CUT), landing: createLanding(lander) };
      // Don't fly if the page opens at its end
      isLeaving = isLongWay();
      place = getGoal();
      showStanding();
      resize();
      window.addEventListener('scroll', start, { signal: listening.signal, passive: true });
      window.addEventListener('resize', resize, { signal: listening.signal });
    },
    () => {
      // Safe to ignore: he stands on the letter without a flight
    },
  );

  function resize() {
    canvas.width = Math.ceil(window.innerWidth / PIXEL);
    canvas.height = Math.ceil(window.innerHeight / PIXEL);
    canvas.style.width = `${canvas.width * PIXEL}px`;
    canvas.style.height = `${canvas.height * PIXEL}px`;
    start();
  }

  // Where his feet are when he stands there, in pixels of the canvas
  function getFeet(standing: HTMLElement): Point {
    const { left, width, bottom } = standing.getBoundingClientRect();
    return { x: (left + width / 2) / PIXEL, y: bottom / PIXEL - EMPTY_ROWS };
  }

  // How far the page still scrolls until he takes off and until he lands, in window heights
  function getScrollLeft() {
    const feetY = getFeet(last).y * PIXEL;
    const landingHeight = Math.max(LANDING_HEIGHT, getHeightAtPageEnd(feetY) + END_ROOM);
    const toLanding = feetY / window.innerHeight - landingHeight;
    const toTakeOff = (getFeet(first).y * PIXEL) / window.innerHeight - TAKE_OFF_HEIGHT;
    return { toLanding, toTakeOff: Math.min(toTakeOff, toLanding - SHORTEST_SCROLL) };
  }

  function isLongWay(): boolean {
    const { toLanding, toTakeOff } = getScrollLeft();
    return toLanding - toTakeOff > LONGEST_SCROLL;
  }

  // How far the scroll wants him to be, from 0 on the skills to 1 on the letter. He never stops
  // while he takes off or lands.
  function getGoal(): number {
    const { toLanding, toTakeOff } = getScrollLeft();
    if (toTakeOff >= 0) {
      return 0;
    }
    let goal = toTakeOff / (toTakeOff - toLanding);
    if (isLeaving) {
      const coming = 1 - toLanding / COMING_SCROLL;
      goal =
        coming > 0
          ? HIDDEN_PLACE + (1 - HIDDEN_PLACE) * coming
          : HIDDEN_PLACE * Math.min(1, -toTakeOff / LEAVING_SCROLL);
    }
    return goal > LANDING_STARTS ? 1 : Math.max(TAKE_OFF_ENDS, goal);
  }

  function showStanding() {
    first.dataset.away = String(place > 0);
    last.dataset.away = String(place < 1);
  }

  // Which way he takes, before he sets off
  function chooseWay() {
    if (place > 0 && place < 1) {
      return;
    }
    isLeaving = isLongWay();
    // After a jump to the letter nobody sees him take off, so he just comes in from the right
    if (place === 0 && getGoal() > 0 && getFeet(first).y < 0) {
      isLeaving = true;
      place = HIDDEN_PLACE;
    }
  }

  function start() {
    if (isRunning) {
      return;
    }
    chooseWay();
    if (getGoal() !== place) {
      isRunning = true;
      dust = [];
      lastDust = null;
      gsap.ticker.add(tick);
    }
  }

  function stop() {
    isRunning = false;
    gsap.ticker.remove(tick);
    delete canvas.dataset.flying;
  }

  function tick(_time: number, deltaTimeMs: number) {
    const seconds = deltaTimeMs / 1000;
    time += seconds;

    // Follow the scroll, but not too fast
    const goal = getGoal();
    const way = goal - place;
    const fastest = seconds / (SHORTEST_FLIGHT * getSlowdown(place));
    const step = gsap.utils.clamp(
      -fastest,
      fastest,
      way * (1 - Math.exp(-FOLLOW_SPEED * seconds)),
    );
    const near = goal === 0 || goal === 1 ? NEAR_EDGE : NEAR;
    place = Math.abs(way) < near ? goal : place + step;
    if (step !== 0) {
      isFacingRight = step < 0;
    }

    showStanding();
    const isHidden = isLeaving && place === HIDDEN_PLACE;
    if (place === goal && (place === 0 || place === 1 || isHidden)) {
      // The canvas fades out, and he must not show twice
      context?.clearRect(0, 0, canvas.width, canvas.height);
      stop();
      return;
    }
    draw(getPoint(place), seconds);
  }

  // Where the middle of him is. The page scrolls away under him, so the way changes all the time.
  function getPoint(at: number): Point {
    const { width, height } = canvas;
    const start = getFeet(first);
    const end = getFeet(last);
    const startY = start.y - MIDDLE_HEIGHT;
    const endY = end.y - MIDDLE_HEIGHT;
    // Once he is in the air, he stays in the window while the skills go up
    const loose = gsap.utils.clamp(0, 1, (at - LIFTOFF) / TAKE_OFF_ENDS);
    const fromY = startY + (Math.max(startY, height * 0.25) - startY) * loose;
    const riseY = fromY - height * 0.3;
    // He never flies past the place where he lands
    const nextX = Math.max(width * 0.25, end.x);

    if (!isLeaving) {
      const share = getShare(at, LIFTOFF, TOUCHDOWN);
      return {
        x: curve(share, start.x, start.x - width * 0.1, nextX, end.x),
        y: curve(share, fromY, riseY, height * 0.1, endY),
      };
    }
    if (at < HIDDEN_PLACE) {
      const share = getShare(at, LIFTOFF, HIDDEN_PLACE);
      return {
        x: curve(share, start.x, start.x - width * 0.1, width * 0.2, -FLYER_CUT.width),
        y: curve(share, fromY, riseY, height * 0.2, height * 0.25),
      };
    }
    const share = getShare(at, HIDDEN_PLACE, TOUCHDOWN);
    return {
      x: curve(share, width + FLYER_CUT.width, width * 0.8, nextX, end.x),
      y: curve(share, height * 0.3, height * 0.85, height * -0.1, endY),
    };
  }

  function draw(point: Point, seconds: number) {
    if (!context || !sprites) {
      return;
    }
    // He only floats up and down while he flies
    const calm =
      getShare(place, LIFTOFF, TAKE_OFF_ENDS) - getShare(place, LANDING_STARTS, TOUCHDOWN);
    const float = Math.sin(time * FLOAT.speed) * FLOAT.height * calm;
    const { x } = point;
    const y = point.y + float;
    turn += getTurn(seconds, ENERGY);

    context.clearRect(0, 0, canvas.width, canvas.height);
    drawDust(context, { x, y }, seconds);
    const pose = { x, y, turn, time, isMirrored: isFacingRight };
    if (!sprites.landing.draw(context, pose, place)) {
      const index = Math.floor(time / FLYER_TIME) % FLYER_COUNT;
      sprites.flyer.draw(context, { ...pose, index });
    }
    canvas.dataset.flying = 'true';
  }

  // Lets some dust go every few pixels of his way, so a faster flight doesn't leave gaps
  function drawDust(target: CanvasRenderingContext2D, { x, y }: Point, seconds: number) {
    const last = lastDust ?? { x, y };
    const count = Math.floor(Math.hypot(x - last.x, y - last.y) / DUST_GAP);
    for (let i = 1; i <= count; i++) {
      dust.push({
        x: last.x + ((x - last.x) * i) / count,
        y: last.y + ((y - last.y) * i) / count + (Math.random() - 0.5) * 2 * DUST_SPREAD,
        color: DUST_COLORS[Math.floor(Math.random() * DUST_COLORS.length)],
        age: Math.random() * 0.3,
      });
    }
    if (count > 0 || !lastDust) {
      lastDust = { x, y };
    }

    dust = dust.filter((grain) => grain.age < DUST_LIFE);
    for (const grain of dust) {
      grain.age += seconds;
      const left = Math.max(0, 1 - grain.age / DUST_LIFE);
      const size = left > 0.5 ? 2 : 1;
      target.globalAlpha = left;
      target.fillStyle = grain.color;
      target.fillRect(
        Math.round(grain.x),
        Math.round(grain.y + grain.age * DUST_FALL),
        size,
        size,
      );
    }
    target.globalAlpha = 1;
  }

  return {
    destroy() {
      listening.abort();
      stop();
      delete first.dataset.away;
      delete last.dataset.away;
    },
  };
}

function getShare(place: number, from: number, to: number): number {
  return gsap.utils.clamp(0, 1, (place - from) / (to - from));
}

function getSlowdown(place: number): number {
  if (place < LIFTOFF) {
    return KNEES_SLOWDOWN;
  }
  if (place < TAKE_OFF_ENDS) {
    return RISE_SLOWDOWN;
  }
  return place > LANDING_STARTS ? LANDING_SLOWDOWN : 1;
}

// A smooth curve from the first number to the last. The two in the middle pull it to their side.
function curve(at: number, from: number, pull: number, nextPull: number, to: number): number {
  const rest = 1 - at;
  return (
    rest ** 3 * from + 3 * rest ** 2 * at * pull + 3 * rest * at ** 2 * nextPull + at ** 3 * to
  );
}
