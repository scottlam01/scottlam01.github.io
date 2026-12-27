'use client';

import { useEffect, useRef } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import gsap from 'gsap';

// Phones and tablets say "Tap" instead of "Click". The page carries both words, and globals.css
// hides one, so that the right one is there from the first moment.
const LETTERS = [
  ...splitWord('Click', 'entrance-click'),
  ...splitWord('Tap', 'entrance-tap'),
  ...splitWord(' to Start', ''),
];

// The light: its size in pixels, larger while it follows the visitor, and how quickly it
// catches up, as a share of the distance for each 60th of a second
const ROAMING_RADIUS = 120;
const FOLLOWING_RADIUS = 140;
const MOVE_SPEED = 0.12;
const GROW_SPEED = 0.1;

// Letters rise and grow when the light is within this many pixels of them
const LETTER_REACH = 90;
const LETTER_LIFT = 6;
const LETTER_GROWTH = 0.1;
const LETTER_SPEED = 0.18;

// Without JavaScript nothing can start the intro, so show the finished page
const NO_SCRIPT_STYLES = `
  [data-entrance], [data-skip-intro] { display: none !important; }
  html { overflow: visible !important; }
  [data-hero] { z-index: auto !important; }
  [data-site-header], [data-hero-text], [data-hero-text] * {
    visibility: visible !important;
    opacity: 1 !important;
  }
  [data-hero-headline] { --beam: 1 !important; }
`;

export interface EntranceProps {
  /** The visitor has clicked, so all the words light up. */
  isLit: boolean;
  onStart: () => void;
}

function splitWord(word: string, className: string) {
  return word.split('').map((letter) => ({ letter, className }));
}

// Where the light heads next when nobody points at the screen, in percent of the screen.
// Two slow waves on each axis make loops that never quite repeat.
function getRoamingTarget(time: number, phases: number[]) {
  return {
    x: 50 + 36 * Math.sin(time * 0.55 + phases[0]) + 8 * Math.sin(time * 1.3 + phases[1]),
    y: 50 + 30 * Math.cos(time * 0.47 + phases[2]) + 8 * Math.cos(time * 1.1 + phases[3]),
  };
}

// How much of the way to go in this frame, so that the speed is the same on every screen
function getCatchUp(speed: number) {
  return 1 - (1 - speed) ** gsap.ticker.deltaRatio(60);
}

/**
 * The start button: "Click to Start" or "Tap to Start" in the dark, lit by a light that follows
 * the pointer.
 */
export function Entrance({ isLit, onStart }: EntranceProps): ReactNode {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dimWordsRef = useRef<HTMLSpanElement>(null);
  const litWordsRef = useRef<HTMLSpanElement>(null);
  const glowRef = useRef<HTMLSpanElement>(null);
  // Where the visitor points, in percent of the screen. Null lets the light roam.
  const pointerRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const button = buttonRef.current;
    const dimWords = dimWordsRef.current;
    const litWords = litWordsRef.current;
    const glow = glowRef.current;
    if (!button || !dimWords || !litWords || !glow) {
      return;
    }

    // Both copies of each letter move together, so the lit one stays on the dim one
    const litLetters = litWords.querySelectorAll('span');
    const letters = Array.from(dimWords.querySelectorAll('span'), (dimLetter, i) => ({
      copies: [dimLetter, litLetters[i]],
      x: 0,
      y: 0,
      lift: 0,
    }));
    const phases = [0, 1, 2, 3].map(() => Math.random() * Math.PI * 2);
    const light = { x: 50, y: 50, radius: ROAMING_RADIUS };
    const buttonSize = { width: 1, height: 1 };
    let wasNear = true;

    // Measure the letters once, and again when the screen or the font changes
    const measure = () => {
      buttonSize.width = button.clientWidth;
      buttonSize.height = button.clientHeight;
      for (const letter of letters) {
        const [dimLetter] = letter.copies;
        letter.x = dimLetter.offsetLeft + dimLetter.offsetWidth / 2;
        letter.y = dimLetter.offsetTop + dimLetter.offsetHeight / 2;
      }
    };
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(button);
    void document.fonts.ready.then(measure);

    const moveLight = (time: number) => {
      // Glide towards the pointer, or along the roaming path
      const target = pointerRef.current ?? getRoamingTarget(time, phases);
      const targetRadius = pointerRef.current ? FOLLOWING_RADIUS : ROAMING_RADIUS;
      light.x += (target.x - light.x) * getCatchUp(MOVE_SPEED);
      light.y += (target.y - light.y) * getCatchUp(MOVE_SPEED);
      light.radius += (targetRadius - light.radius) * getCatchUp(GROW_SPEED);
      const lightX = (light.x / 100) * buttonSize.width;
      const lightY = (light.y / 100) * buttonSize.height;
      glow.style.transform = `translate(${lightX}px, ${lightY}px)`;

      // The lit words sit in a small box in the middle. Leave them alone while the light is
      // nowhere near, because the browser has to paint them again after every change.
      const boxHeight = litWords.clientHeight;
      const lightYInBox = lightY - (buttonSize.height - boxHeight) / 2;
      const isNear = lightYInBox > -light.radius && lightYInBox < boxHeight + light.radius;
      if (isNear || wasNear) {
        litWords.style.setProperty('--light-x', `${lightX}px`);
        litWords.style.setProperty('--light-y', `${lightYInBox}px`);
        litWords.style.setProperty('--light-radius', `${light.radius}px`);
      }
      wasNear = isNear;

      // Lift the letters that are close to the light
      for (const letter of letters) {
        // Above and below count as further away, because the words are wide and flat
        const distance = Math.hypot(letter.x - lightX, (letter.y - lightY) * 1.4);
        const closeness = Math.max(0, 1 - distance / LETTER_REACH);
        const targetLift = closeness * closeness * (3 - 2 * closeness);
        letter.lift += (targetLift - letter.lift) * getCatchUp(LETTER_SPEED);

        const y = (-letter.lift * LETTER_LIFT).toFixed(2);
        const scale = (1 + letter.lift * LETTER_GROWTH).toFixed(3);
        for (const copy of letter.copies) {
          copy.style.transform = `translateY(${y}px) scale(${scale})`;
        }
      }
    };
    gsap.ticker.add(moveLight);

    return () => {
      gsap.ticker.remove(moveLight);
      resizeObserver.disconnect();
    };
  }, []);

  const followPointer = (event: PointerEvent<HTMLButtonElement>) => {
    pointerRef.current = {
      x: (event.clientX / event.currentTarget.clientWidth) * 100,
      y: (event.clientY / event.currentTarget.clientHeight) * 100,
    };
  };
  const stopFollowing = () => {
    pointerRef.current = null;
  };
  // A finger has left the screen when it lifts, but a mouse still points there after a click
  const handlePointerUp = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'mouse') {
      stopFollowing();
    }
  };

  const letterSpans = LETTERS.map(({ letter, className }, i) => (
    <span key={i} className={`inline-block ${className}`}>
      {letter}
    </span>
  ));

  return (
    <>
      <noscript>
        <style>{NO_SCRIPT_STYLES}</style>
      </noscript>
      <button
        ref={buttonRef}
        type="button"
        data-entrance
        data-lit={isLit}
        className="entrance fixed inset-0 z-10 w-full font-display"
        onClick={onStart}
        onPointerMove={followPointer}
        onPointerDown={followPointer}
        onPointerLeave={stopFollowing}
        onPointerUp={handlePointerUp}
      >
        {/* One plain copy for screen readers, because the visible words are split into letters */}
        <span className="sr-only">
          <span className="entrance-click">Click</span>
          <span className="entrance-tap">Tap</span> to Start
        </span>
        <span ref={glowRef} aria-hidden="true" className="entrance-glow" />
        <span ref={dimWordsRef} aria-hidden="true" className="entrance-words text-gold-950">
          {letterSpans}
        </span>
        <span
          ref={litWordsRef}
          aria-hidden="true"
          className="entrance-words entrance-words-lit text-gold-200"
        >
          {letterSpans}
        </span>
      </button>
    </>
  );
}
