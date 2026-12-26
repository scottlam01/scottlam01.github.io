'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { skills } from '../../content/site';
import { createSeededRandom } from '../../scene/random';
import { drawSkill } from './skill-drawing';
import { useSkillIcons } from './use-skill-icons';

// The last group is what I am still learning, so it only appears in the list under the projects
const SKILL_NAMES = skills.slice(0, -1).flatMap(({ items }) => items.split(', '));

const SEED = 4127;

// The skills rise in lanes, so that they never run into each other. A lane is about this wide.
const LANE_WIDTH = 270;

// How far apart the skills of one lane are, in CSS pixels
const SKILL_GAP = 230;

// Lanes take turns: how large a pixel is, how fast they rise in CSS pixels a second, and how clear
// they are. The near ones are larger, faster and clearer.
const DEPTHS = [
  { pixelSize: 2, speed: 17, opacity: 0.42 },
  { pixelSize: 3, speed: 29, opacity: 0.62 },
  { pixelSize: 2, speed: 22, opacity: 0.5 },
];
const SMALL_SCREEN = 768;

// A skill fades in and out over this many CSS pixels, at the bottom and the top of the section
const FADE_WAY = 130;

// The tallest skill, in CSS pixels
const SKILL_HEIGHT = 56;

// The first time the section is seen, the skills appear one after another, in milliseconds. They
// wait until the section is this far above the lower edge of the screen.
const SEEN_MARGIN = '0px 0px -30% 0px';
const APPEAR = { duration: 900, longestDelay: 1100 };

// At the top of the page the section only touches the screen, which doesn't count as on screen
const SCREEN_MARGIN = '-1px';

// Weightless things also sway and turn a little: CSS pixels, degrees and CSS pixels of way
const SWAY = { width: 7, least: 1.5, most: 4, way: 210 };

// One point of the path for every so many CSS pixels
const PATH_STEP = 24;

const MILLISECONDS = 1000;

// A fact that opens changes the height many times. The paths wait this long for the last one.
const REST_TIME = 120;

// Skills fade out before they pass behind words, over this many CSS pixels
const QUIET_WAY = 70;

/** A part of the way where the skill can't be seen, in CSS pixels from the top. */
type QuietPart = {
  top: number;
  bottom: number;
};

type FloatingSkill = {
  element: HTMLElement;
  rising: Animation;
  opacity: number;
  lean: number;
  phase: number;
};

/** Skills that rise slowly through space, as weightless as the character above the projects. */
export function FloatingSkills(): ReactNode {
  const boxRef = useRef<HTMLDivElement>(null);
  const icons = useSkillIcons();

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !icons) {
      return;
    }
    const isStill = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The rooms of the panels never turn, so their places are steady
    const target = box;
    const panels = Array.from(box.parentElement?.querySelectorAll('.tilt-room') ?? []);
    let floating: FloatingSkill[] = [];
    let appearing: Animation[] = [];
    let builtWidth = 0;
    let way = 0;
    let isOnScreen = false;
    let isSeen = false;
    let restTimer = 0;

    function build(target: HTMLElement, image: HTMLImageElement) {
      const { clientWidth: width, clientHeight: height } = target;
      const random = createSeededRandom(SEED);
      const isFirst = !isSeen;
      builtWidth = width;
      target.replaceChildren();
      floating = [];
      appearing = [];
      const laneCount = Math.max(2, Math.round(width / LANE_WIDTH));
      const perLane = Math.ceil(height / SKILL_GAP) + 2;
      way = perLane * SKILL_GAP;

      for (let index = 0; index < laneCount * perLane; index++) {
        const lane = index % laneCount;
        const depth = DEPTHS[lane % DEPTHS.length];
        const pixelSize = width < SMALL_SCREEN ? 2 : depth.pixelSize;
        const skill = drawSkill(SKILL_NAMES[index % SKILL_NAMES.length], image, pixelSize);
        const element = document.createElement('div');
        element.className = 'floating-skill';
        element.style.left = `${((lane + random.between(0.05, 0.3)) / laneCount) * 100}%`;
        element.append(skill);
        target.append(element);

        const duration = (way / depth.speed) * MILLISECONDS;
        const rising = element.animate(null, { duration, iterations: Infinity });
        rising.pause();
        const row = Math.floor(index / laneCount);
        rising.currentTime = (((row + (lane * 0.37) % 1) / perLane) % 1) * duration;
        const lean = random.between(SWAY.least, SWAY.most);
        const phase = random.between(0, 6);
        floating.push({ element, rising, opacity: depth.opacity, lean, phase });

        if (isFirst && !isStill) {
          const delay = random.between(0, APPEAR.longestDelay);
          const appear = skill.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: APPEAR.duration,
            delay,
            fill: 'backwards',
            easing: 'ease-out',
          });
          appear.pause();
          appearing.push(appear);
        }
      }
      drawPaths(height);
      updatePlaying();
    }

    // The way does not depend on the height, so the skills stay where they are if a fact opens
    function drawPaths(height: number) {
      // Find the words first, and measure everything before anything changes
      const boxEdges = target.getBoundingClientRect();
      const texts = panels.map((panel) => panel.getBoundingClientRect());
      const quietParts = floating.map(({ element }) => {
        const left = boxEdges.left + element.offsetLeft - SWAY.width;
        const right = left + element.offsetWidth + SWAY.width * 2;
        return texts
          .filter((text) => text.left < right && text.right > left)
          .map(({ top, bottom }) => ({
            top: top - boxEdges.top,
            bottom: bottom - boxEdges.top,
          }));
      });
      floating.forEach(({ rising, opacity, lean, phase }, index) => {
        const effect = rising.effect;
        if (effect instanceof KeyframeEffect) {
          effect.setKeyframes(getPath(way, height, opacity, lean, phase, quietParts[index]));
        }
      });
    }

    function updatePlaying() {
      for (const { rising } of floating) {
        if (isOnScreen && !isStill) {
          rising.play();
        } else {
          rising.pause();
        }
      }
      if (isSeen) {
        for (const appear of appearing) {
          appear.play();
        }
        appearing = [];
      }
    }

    const resizeObserver = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = box;
      if (width !== builtWidth || height > way - SKILL_GAP) {
        build(box, icons);
      } else {
        clearTimeout(restTimer);
        restTimer = window.setTimeout(() => {
          drawPaths(box.clientHeight);
        }, REST_TIME);
      }
    });
    resizeObserver.observe(box);
    for (const panel of panels) {
      resizeObserver.observe(panel);
    }
    const screenObserver = new IntersectionObserver(
      (entries) => {
        isOnScreen = entries[entries.length - 1].isIntersecting;
        updatePlaying();
      },
      { rootMargin: SCREEN_MARGIN },
    );
    screenObserver.observe(box);
    // The skills wait to appear until a good part of the section is on the screen
    const seenObserver = new IntersectionObserver(
      (entries) => {
        if (entries[entries.length - 1].isIntersecting) {
          isSeen = true;
          seenObserver.disconnect();
          updatePlaying();
        }
      },
      { rootMargin: SEEN_MARGIN },
    );
    seenObserver.observe(box);
    return () => {
      clearTimeout(restTimer);
      resizeObserver.disconnect();
      screenObserver.disconnect();
      seenObserver.disconnect();
      box.replaceChildren();
    };
  }, [icons]);

  return <div ref={boxRef} aria-hidden="true" className="floating-skills" />;
}

// One animation moves, turns and fades a skill, so the graphics card can do all of it
function getPath(
  way: number,
  height: number,
  opacity: number,
  lean: number,
  phase: number,
  quietParts: QuietPart[],
): Keyframe[] {
  const steps = Math.ceil(way / PATH_STEP);
  return Array.from({ length: steps + 1 }, (_, step) => {
    const y = way - SKILL_GAP - (step / steps) * way;
    const sway = Math.sin(phase + (y / SWAY.way) * Math.PI);
    const x = sway * SWAY.width;
    // Clear in the middle, and gone at both edges, where the box would cut the skill
    const shown = Math.min((height - SKILL_HEIGHT - y) / FADE_WAY, (y - SWAY.width) / FADE_WAY, 1);
    const turn = sway * lean;
    const loud = quietParts.map(({ top, bottom }) =>
      Math.max(top - SKILL_HEIGHT - y, y - bottom) / QUIET_WAY,
    );
    return {
      transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${turn.toFixed(2)}deg)`,
      opacity: Math.max(0, Math.min(shown, ...loud)) * opacity,
    };
  });
}
