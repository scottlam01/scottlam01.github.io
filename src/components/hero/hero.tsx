'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, Pause, Play } from 'lucide-react';
import type { Scene } from '../../scene/create-scene';
import { Countdown } from '../intro/countdown';
import { Entrance } from '../intro/entrance';
import { FastForward } from '../intro/fast-forward';
import { SkipButton } from '../intro/skip-button';
import { useIntro } from '../intro/use-intro';
import { HeroStage } from './hero-stage';
import { HeroText } from './hero-text';

// On phones and tablets this link shares the bottom row with the buttons. From `lg` up it is in
// the middle, below his feet.
const PROJECTS_LINK_CLASS =
  'on-street absolute bottom-5 left-5 inline-flex h-11 items-center gap-1 text-sm font-medium ' +
  'text-ink transition-colors hover:text-gold md:bottom-8 md:left-8 md:text-base ' +
  'lg:bottom-6 lg:left-1/2 lg:h-auto lg:-translate-x-1/2 lg:flex-col lg:gap-0.5';
const CONTROLS_CLASS =
  'on-street absolute right-5 bottom-5 flex items-center gap-1 md:right-8 md:bottom-8 md:gap-2';
const REPLAY_BUTTON_CLASS =
  'h-11 cursor-pointer rounded-[10px] px-1 text-sm text-ink-soft transition-colors ' +
  'hover:text-gold focus-visible:text-gold sm:px-3';
const PAUSE_BUTTON_CLASS =
  'grid size-11 cursor-pointer place-items-center rounded-[10px] bg-raised text-ink ' +
  'transition-colors hover:bg-raised-2';

// The street goes on this far below the hero, at most. globals.css sets the real length.
const STREET_BELOW = 200;

/** The first screen. The intro plays here, then the character idles under the name. */
export function Hero(): ReactNode {
  const sectionRef = useRef<HTMLElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const roleRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const { step, countdownNumber, start, skip, setFast, replay } = useIntro({
    scene,
    introRef,
    headlineRef,
  });

  const [isPaused, setIsPaused] = useState(false);
  const [isOnScreen, setIsOnScreen] = useState(true);

  // Notice when the hero scrolls out of view, also when only its edge still touches the screen
  useEffect(() => {
    if (!sectionRef.current) {
      return;
    }
    const updateOnScreen = ([entry]: IntersectionObserverEntry[]) => {
      setIsOnScreen(entry.isIntersecting);
    };
    const observer = new IntersectionObserver(updateOnScreen, {
      rootMargin: `${STREET_BELOW}px -1px -1px`,
    });
    observer.observe(sectionRef.current);
    return () => {
      observer.disconnect();
    };
  }, []);

  // Stop the scene's clock when nobody can see it, or when the visitor paused it
  useEffect(() => {
    scene?.setPaused(isPaused || !isOnScreen);
  }, [scene, isPaused, isOnScreen]);

  // A replay always moves, even if the scene was paused
  const handleReplay = () => {
    setIsPaused(false);
    replay();
  };

  const isEntrance = step === 'entrance' || step === 'starting';
  const isDone = step === 'done';

  return (
    <section
      ref={sectionRef}
      data-hero
      className="hero relative isolate min-h-[max(100svh,640px)] overflow-x-clip"
    >
      <HeroStage
        stageRef={sectionRef}
        headlineRef={headlineRef}
        roleRef={roleRef}
        onSceneChange={setScene}
      >
        <HeroText headlineRef={headlineRef} roleRef={roleRef} />
      </HeroStage>

      {/* Everything beside this element is inert while the intro is on */}
      <div ref={introRef}>
        {isEntrance && <Entrance isLit={step === 'starting'} onStart={start} />}
        {step === 'countdown' && <Countdown currentNumber={countdownNumber} />}
        {!isDone && !isEntrance && <FastForward onChange={setFast} />}
        {!isDone && <SkipButton takesFocus={!isEntrance} onSkip={skip} />}
      </div>

      {isDone && (
        <a href="#projects" className={PROJECTS_LINK_CLASS}>
          See my projects
          <ChevronDown size={20} strokeWidth={2} aria-hidden="true" className="text-gold" />
        </a>
      )}

      {isDone && (
        <div className={CONTROLS_CLASS}>
          <button type="button" onClick={handleReplay} className={REPLAY_BUTTON_CLASS}>
            Replay intro
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPaused(!isPaused);
            }}
            aria-label={isPaused ? 'Play animation' : 'Pause animation'}
            className={PAUSE_BUTTON_CLASS}
          >
            {isPaused ? (
              <Play size={18} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Pause size={18} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </section>
  );
}
