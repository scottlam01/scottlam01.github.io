'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { skills } from '../../content/site';
import { SKILL_ICONS_URL } from '../../content/skill-icons';
import { createSkillDrift } from './skill-drift';
import { createSkillLight } from './skill-light';
import { drawSkillStrip, drawTwinkle } from './skill-strip';

gsap.registerPlugin(useGSAP);

// The last group is what I am still learning, so it only appears in the list under the projects
const SKILL_NAMES = skills.slice(0, -1).flatMap(({ items }) => items.split(', '));

// How many screen pixels one pixel of the drawings covers, on phones and on large screens
const SMALL_PIXEL = 2;
const LARGE_PIXEL = 3;
const LARGE_SCREEN = '(min-width: 1024px)';

// Only a mouse can hold the light over the rows, so phones don't need it
const HAS_MOUSE = '(any-hover: hover)';
const LESS_MOTION = '(prefers-reduced-motion: reduce)';

const TWINKLE_SECONDS = 0.5;
const TWINKLE_PAUSE_SECONDS = 0.7;

/** Rows of skills that drift behind the About section. They are only for show. */
export function SkillRows(): ReactNode {
  const boxRef = useRef<HTMLDivElement>(null);

  const [icons, setIcons] = useState<HTMLImageElement | null>(null);

  // Load the icons first. The rows are an extra, so the page goes on without them.
  useEffect(() => {
    const image = new Image();
    image.src = SKILL_ICONS_URL;
    image.decode().then(
      () => {
        setIcons(image);
      },
      (error: unknown) => {
        console.error('The skill icons could not load.', error);
      },
    );
  }, []);

  useGSAP(() => {
    const box = boxRef.current;
    if (!box || !icons) {
      return;
    }

    const media = gsap.matchMedia();
    const conditions = {
      isLarge: LARGE_SCREEN,
      isSmall: `not all and ${LARGE_SCREEN}`,
      isStill: LESS_MOTION,
    };
    media.add(conditions, (context) => {
      const pixelSize = context.conditions?.isLarge ? LARGE_PIXEL : SMALL_PIXEL;

      // Draw the skills once. Every row shows the same drawing from a different start.
      const strip = drawSkillStrip(SKILL_NAMES, icons, pixelSize);
      const drift = createSkillDrift(box, strip);
      const hasMouse = window.matchMedia(HAS_MOUSE).matches;
      const light = hasMouse ? createSkillLight({ box, strip, drift, pixelSize }) : null;

      // A star twinkles now and then, each time on another row
      const star = drawTwinkle(pixelSize);
      star.className = 'skill-twinkle';
      box.append(star);
      const moveStar = () => {
        gsap.set(star, {
          x: gsap.utils.random(0, box.clientWidth),
          y: gsap.utils.random(drift.getVisibleRows()).top,
        });
      };
      const twinkling = gsap
        .timeline({ repeat: -1, repeatDelay: TWINKLE_PAUSE_SECONDS, onRepeat: moveStar })
        .fromTo(star, { scale: 0 }, { scale: 1, duration: TWINKLE_SECONDS / 2 })
        .to(star, { scale: 0, duration: TWINKLE_SECONDS / 2 });
      moveStar();

      // Stop everything while the section is off the screen, also when it only touches the edge.
      // Nothing moves at all for visitors who ask for less motion.
      const isStill = context.conditions?.isStill ?? false;
      const setPaused = ([entry]: IntersectionObserverEntry[]) => {
        const isPaused = isStill || !entry.isIntersecting;
        drift.setPaused(isPaused);
        twinkling.paused(isPaused);
        if (!entry.isIntersecting) {
          light?.fadeOut();
        }
      };
      const observer = new IntersectionObserver(setPaused, { rootMargin: '-1px' });
      observer.observe(box);

      return () => {
        observer.disconnect();
        light?.destroy();
        drift.destroy();
        star.remove();
      };
    });
  }, [icons]);

  return <div ref={boxRef} aria-hidden="true" className="skill-rows" />;
}
