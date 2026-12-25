import { FLYER_FRAME_SIZE, SPARK_COLUMN, SPARK_ROW } from '../constants';
import { mix, smooth } from '../math';
import { noise } from '../random';
import type { SceneSize } from '../scene-size';
import {
  createTimeline,
  DUST_GONE,
  FLIGHT_LENGTH,
  FLIGHT_STARTS,
  HAND_BREAKS_UP,
  WALK_STARTS,
} from '../timeline';
import { getTrailingLightX } from './character';
import { getFlyerX, getFlyerY } from './flight';
import type { Beam } from './spotlight';
import {
  getBeam,
  getBeamHalfWidth,
  getBeamMiddleX,
  getBeamProgress,
  getDustFall,
  getDustLoopLength,
  getDustSpot,
} from './spotlight';

const FULL_CIRCLE = Math.PI * 2;

// The hand dissolves from the spark outwards. The furthest pixels leave this much later.
const DISSOLVE_LENGTH = 0.6;
const DISSOLVE_ROUGHNESS = 0.3;
const FURTHEST_PIXEL = 51;

// The spiral: two arms on a tilted disc that turns slowly
const ARM_COUNT = 2;
const ARM_TWIST = 4.4;
const ARM_WIDTH = 0.5;
const TURN_SPEED = 0.075;
const SPIRAL_EASE = 3.8;
const LARGEST_RADIUS = 112;
const RADIUS_SHARE_OF_WIDTH = 0.44;
const DISC_TILT = 0.4;
const DISC_THICKNESS = 9;
const BOB_HEIGHT = 1.5;
const RISE_HEIGHT = 9;

// On phones he flies far below the hand, so the spiral sinks to meet him in this time
const SINK_STARTS = HAND_BREAKS_UP + 3;
const SINK_LENGTH = 9;
const SINK_MARGIN = 14;

// He parts the motes this far above and below him. It starts ahead of him and closes behind.
const PARTING_HEIGHT = 31;
const PARTING_STARTS = 140;
const PARTING_OPEN = 44;
const PARTING_CLOSES = 170;

// A mote picks its side this long before he reaches it. Where it is at this frame, just before
// he gets to most of them, tells when that will be.
const MEETING_FRAME = FLIGHT_STARTS + 4.5;
const PICKS_SIDE_BEFORE = 2.5;

// Once he has passed, the wake pulls the motes near his path along and makes them curl
const WAKE_PULL = 34;
const WAKE_REACH = 34;
const WAKE_CURL = 6;

// The beam lights the motes down to just below the floor
const LIGHT_ENDS = 1.1;

/** A place on the stage, in pixels. */
export interface Spot {
  x: number;
  y: number;
}

/** How one pixel of the hand moves after it breaks off. */
export interface GrainPath {
  startsAt: number;
  /** Where it starts, seen from the spark, as an angle and a distance. */
  startAngle: number;
  startDistance: number;
  /** How far it turns to reach its arm, and how far out it goes, from 0 to 1. */
  turn: number;
  reach: number;
  /** How far it sits above or below the disc, from -1 to 1. */
  lift: number;
  /** Where it is in its bobbing when it starts, as an angle. */
  bobStart: number;
}

/** What a mote does after the spiral. */
export interface MotePath {
  /** How far he pushes it aside. */
  partingHeight: number;
  /** Its place in the beam, when it sets off after he has passed, and how long that takes. */
  dustIndex: number;
  gatherDelay: number;
  gatherLength: number;
}

/** What is the same for all the dust in one frame. */
export interface DustMoment {
  size: SceneSize;
  frame: number;
  spiralRadius: number;
  /** How far the spiral has to sink to meet him. */
  sinkDepth: number;
  flightTime: number;
  flyerX: number;
  beam: Beam;
  isBeamLit: boolean;
}

/** Plans how a pixel of the hand moves. `random` gives a fixed number for each key. */
export function createGrainPath(
  column: number,
  row: number,
  random: (key: number) => number,
): GrainPath {
  const startX = column + 0.5 - SPARK_COLUMN;
  const startY = row + 0.5 - SPARK_ROW;
  const startAngle = Math.atan2(startY, startX);
  const startDistance = Math.hypot(startX, startY);

  // Give it a place on one of the arms, and let it turn there, always clockwise
  const reach = 0.1 + 0.9 * random(1) ** 0.75;
  const armWander = (random(2) + random(3) - 1) * ARM_WIDTH;
  const arm = Math.floor(random(9) * ARM_COUNT) / ARM_COUNT;
  const armAngle = ARM_TWIST * Math.sqrt(reach) + armWander + arm * FULL_CIRCLE;
  const turn = (((armAngle - startAngle) % FULL_CIRCLE) + FULL_CIRCLE) % FULL_CIRCLE;

  // The edge of the dissolve is a little wavy, so it looks eaten away
  const wave = 0.05 * Math.sin(startAngle * 5 + startDistance * 0.12);
  const edgeArrives = (startDistance / FURTHEST_PIXEL) * DISSOLVE_LENGTH + wave;

  return {
    startsAt: HAND_BREAKS_UP + Math.max(0, edgeArrives) + random(4) * DISSOLVE_ROUGHNESS,
    startAngle,
    startDistance,
    turn,
    reach,
    lift: random(7) + random(8) - 1,
    bobStart: random(5) * FULL_CIRCLE,
  };
}

/** Plans what a mote does after the spiral, up to its place in the beam. */
export function createMotePath(
  column: number,
  row: number,
  dustIndex: number,
  random: (key: number) => number,
): MotePath {
  return {
    partingHeight: PARTING_HEIGHT * (1 + 0.8 * noise(column, row) ** 1.5),
    dustIndex,
    gatherDelay: 1.5 + 4 * random(2),
    gatherLength: 9 + 3 * random(3),
  };
}

/** Works out once per frame what all the dust shares. */
export function getDustMoment(size: SceneSize, frame: number): DustMoment {
  // The beam that lights his walk. Before he walks in, it waits at his first step.
  // The number of words only changes the headline, so any number will do here.
  const timeline = createTimeline(size.paceCount, size.overshoot, 1);
  const lightX = getTrailingLightX(size, timeline, Math.max(WALK_STARTS, frame));

  const flightTime = frame - FLIGHT_STARTS;
  return {
    size,
    frame,
    spiralRadius: Math.min(LARGEST_RADIUS, size.width * RADIUS_SHARE_OF_WIDTH),
    sinkDepth: Math.max(0, getFlyerY(size, size.sparkX) - size.sparkY - SINK_MARGIN),
    flightTime,
    flyerX: getFlyerX(size, flightTime),
    beam: getBeam(size, lightX),
    isBeamLit: frame >= WALK_STARTS,
  };
}

/** Where the spiral has carried a grain by this frame. It starts at its place in the hand. */
export function getSpiralSpot(moment: DustMoment, path: GrainPath, frame: number): Spot {
  const { size, spiralRadius, sinkDepth } = moment;
  const age = Math.max(0, frame - path.startsAt);
  const progress = 1 - Math.exp(-((age / SPIRAL_EASE) ** 1.5));
  const angle = path.startAngle + path.turn * progress + TURN_SPEED * age * progress;
  const distance = mix(path.startDistance, path.reach * spiralRadius, progress);
  const tilt = mix(1, DISC_TILT, progress);

  // It rises first, then hangs and bobs
  const bob = BOB_HEIGHT * Math.sin(path.bobStart + age * 0.3);
  const lift = (path.lift * DISC_THICKNESS + bob - RISE_HEIGHT) * progress;

  // It sinks towards his path, but only as fast as it has let go of the hand
  let sunk = 0;
  if (sinkDepth > 0) {
    sunk = sinkDepth * smooth((frame - SINK_STARTS) / SINK_LENGTH) * smooth(age / 4);
  }
  return {
    x: size.sparkX + Math.cos(angle) * distance,
    y: size.sparkY + Math.sin(angle) * distance * tilt + lift + sunk,
  };
}

/**
 * Where a mote is: on the spiral, then pushed aside by him, then sinking into the beam.
 * `gathered` goes from 0 to 1 as it takes its place in the beam.
 */
export function getMoteSpot(
  moment: DustMoment,
  path: GrainPath,
  mote: MotePath,
): Spot & { gathered: number } {
  // 1. The spiral, with the push and the wake on top
  const spiralSpot = getSpiralSpot(moment, path, moment.frame);
  const passedAt = getPassingTime(moment.size, spiralSpot.x);
  const spot = getWakeSpot(moment, path, mote, spiralSpot, moment.flightTime - passedAt);

  // 2. A while after he has passed, it sets off for the beam
  const gatherStart = passedAt + mote.gatherDelay;
  const gathered = smooth((moment.flightTime - gatherStart) / mote.gatherLength);
  if (gathered === 0) {
    return { x: spot.x, y: spot.y, gathered };
  }
  const beamSpot = getPlaceInBeam(moment, mote.dustIndex);
  return {
    x: mix(spot.x, beamSpot.x, gathered),
    y: mix(spot.y, beamSpot.y, gathered ** 0.8),
    gathered,
  };
}

// How long after the start of the flight he passes this point
function getPassingTime(size: SceneSize, x: number): number {
  const distance = size.width + FLYER_FRAME_SIZE;
  return ((size.width + FLYER_FRAME_SIZE / 2 - x) / distance) * FLIGHT_LENGTH;
}

// Whether a mote goes over him (-1) or under him (1), by where it is just before he gets there
function getSideOfPath(moment: DustMoment, path: GrainPath): number {
  const { size } = moment;
  const aroundX = getSpiralSpot(moment, path, MEETING_FRAME).x;
  const picksSideAt = FLIGHT_STARTS + getPassingTime(size, aroundX) - PICKS_SIDE_BEFORE;
  const spot = getSpiralSpot(moment, path, picksSideAt);
  return spot.y < getFlyerY(size, spot.x) ? -1 : 1;
}

// Parts the motes around him, and pulls them along a little once he has passed
function getWakeSpot(
  moment: DustMoment,
  path: GrainPath,
  mote: MotePath,
  spot: Spot,
  timeSincePassing: number,
): Spot {
  // Leave it alone while he is still far away
  const ahead = moment.flyerX - spot.x;
  if (ahead >= PARTING_STARTS) {
    return spot;
  }
  const opening = smooth((PARTING_STARTS - ahead) / (PARTING_STARTS - PARTING_OPEN));
  const closing = smooth((-ahead - PARTING_OPEN) / PARTING_CLOSES);
  const parting = opening * (1 - 0.75 * closing);

  // The closer it is to his path, the further it has to move out of the way. It keeps to one
  // side all along, even if the spiral carries it across his path.
  const side = getSideOfPath(moment, path);
  const pathY = getFlyerY(moment.size, spot.x);
  const outwards = (spot.y - pathY) * side;
  const pushedOutwards = (outwards + Math.hypot(outwards, 2 * mote.partingHeight)) / 2;
  const parted = side * mix(outwards, pushedOutwards, parting);

  // The wake pulls it after him, and it curls as it slows down
  const time = Math.max(0, timeSincePassing);
  const closeness = Math.exp(-((outwards / WAKE_REACH) ** 2));
  const pull = WAKE_PULL * closeness * (1 - Math.exp(-time * 0.35));
  const curl = WAKE_CURL * closeness * smooth(time / 2) * Math.exp(-time * 0.12);
  const curlAngle = path.bobStart + time * 0.8;
  return {
    x: spot.x - pull + curl * Math.cos(curlAngle),
    y: pathY + parted + side * curl * Math.sin(curlAngle),
  };
}

// Its place in the beam. It never jumps back to the top on the way there, but in the last frame
// it is exactly where the spotlight draws the dust with the same number.
function getPlaceInBeam({ beam, flightTime }: DustMoment, dustIndex: number): Spot {
  const loopLength = getDustLoopLength(beam);
  const lastFall = getDustFall(dustIndex, DUST_GONE - FLIGHT_STARTS);
  const loopsBefore = Math.floor(lastFall / loopLength) * loopLength;
  const fallen = getDustFall(dustIndex, flightTime) - loopsBefore;
  return getDustSpot(beam, dustIndex, flightTime, fallen);
}

/** How much of the beam falls on this spot, from 0 to 1. */
export function getBeamLight({ beam, isBeamLit }: DustMoment, { x, y }: Spot): number {
  const progress = getBeamProgress(beam, y);
  if (!isBeamLit || progress > LIGHT_ENDS) {
    return 0;
  }
  const fromMiddle = Math.abs(x - getBeamMiddleX(beam, progress));
  return smooth(1 - fromMiddle / getBeamHalfWidth(Math.max(0, progress)));
}
