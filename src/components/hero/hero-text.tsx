'use client';

import { useEffect } from 'react';
import type { ReactNode, RefObject } from 'react';
import { profile } from '../../content/site';

const NAME_WORDS = profile.name.split(' ');

const ROLE_CLASS =
  'hero-role on-street absolute right-5 bottom-20 left-5 text-base font-medium ' +
  'md:bottom-24 md:left-8 md:text-lg lg:right-auto lg:bottom-23 ' +
  'lg:text-[clamp(18px,1.15vw,22px)]';
const ROLE_NAME_CLASS =
  'mb-2.5 text-[clamp(25px,3.6vw,56px)] leading-[1.05] font-bold tracking-[-0.03em]';

export interface HeroTextProps {
  headlineRef: RefObject<HTMLHeadingElement | null>;
  roleRef: RefObject<HTMLDivElement | null>;
}

/** The name across the whole screen, with the role at the bottom left. */
export function HeroText({ headlineRef, roleRef }: HeroTextProps): ReactNode {
  // Tell each letter where it stands, so that the light behind them all lines up.
  // globals.css reads the position from --letter-left.
  useEffect(() => {
    if (!headlineRef.current) {
      return;
    }
    const letters = Array.from(headlineRef.current.querySelectorAll<HTMLElement>('[data-word]'));
    const placeLight = () => {
      for (const letter of letters) {
        letter.style.setProperty('--letter-left', `${letter.offsetLeft}px`);
      }
    };

    // Letters change size when the font arrives, and the name moves when the screen changes
    const observer = new ResizeObserver(placeLight);
    observer.observe(headlineRef.current);
    for (const letter of letters) {
      observer.observe(letter);
    }
    return () => {
      observer.disconnect();
    };
  }, [headlineRef]);

  return (
    <>
      <div data-hero-text aria-hidden="true" className="hero-glow absolute inset-0" />

      {/* The box that the size of the letters is measured from */}
      <div data-hero-text className="hero-name-box relative">
        {/* The letters fall one by one, so screen readers get the whole name from the label.
            It can take focus because focus moves here when the intro ends. */}
        <h1
          ref={headlineRef}
          tabIndex={-1}
          aria-label={profile.name}
          data-hero-headline
          className="hero-name relative font-normal outline-none"
        >
          {NAME_WORDS.map((word) => (
            <span key={word} aria-hidden="true" className="hero-name-word">
              {Array.from(word).map((letter, i) => (
                <span key={i} data-word data-letter={letter} className="hero-letter">
                  {letter}
                </span>
              ))}
            </span>
          ))}
        </h1>
      </div>

      {/* This fades in when the lights come up */}
      <div ref={roleRef} data-hero-text className={ROLE_CLASS}>
        <p className={ROLE_NAME_CLASS}>{profile.role}</p>
        <p>{profile.focus}</p>
        <p className="mt-1.5 font-semibold">{profile.lookingFor}</p>
      </div>
    </>
  );
}
