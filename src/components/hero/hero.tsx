'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, Pause, Play, RotateCcw } from 'lucide-react';
import type { Scene } from '../../scene/create-scene';
import { Countdown } from '../intro/countdown';
import { Entrance } from '../intro/entrance';
import { FastForward } from '../intro/fast-forward';
import { SkipButton } from '../intro/skip-button';
import { useIntro } from '../intro/use-intro';
import { HeroStage } from './hero-stage';
import { HeroText } from './hero-text';

// These links share the bottom row with the small buttons, right below the role
const LINKS_CLASS =
  'absolute bottom-5 left-5 flex items-center gap-1.5 text-sm md:bottom-8 md:left-8 md:gap-3 ' +
  'md:text-[17px] lg:bottom-6';
const PROJECTS_LINK_CLASS = 'gold-button min-h-11! gap-1 px-2.5! md:min-h-12! md:px-5!';
// The smallest phones have no room for it. There it is in the menu above.
const RESUME_LINK_CLASS =
  'hidden h-11 items-center rounded-[10px] border border-line-strong bg-raised px-2.5 ' +
  'font-medium text-gold transition-colors hover:bg-raised-2 hover:text-gold-200 ' +
  'min-[350px]:inline-flex md:h-12 md:px-5';
const CONTROLS_CLASS =
  'absolute right-5 bottom-5 flex items-center gap-1.5 md:right-8 md:bottom-8 md:gap-2 lg:bottom-6';
const REPLAY_BUTTON_CLASS =
  'inline-flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-[10px] border ' +
  'border-line-strong bg-raised font-medium text-ink transition-colors hover:bg-raised-2 ' +
  'sm:px-3 md:h-12 md:text-[17px]';
const PAUSE_BUTTON_CLASS =
  'grid size-11 cursor-pointer place-items-center rounded-[10px] border border-line-strong ' +
  'bg-raised text-ink transition-colors hover:bg-raised-2 md:size-12';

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
        <div className={LINKS_CLASS}>
          <a href="#projects" className={PROJECTS_LINK_CLASS}>
            See my projects
            <ChevronDown size={20} aria-hidden="true" className="max-[400px]:hidden" />
          </a>
          <a href="/resume" className={RESUME_LINK_CLASS}>
            Résumé
          </a>
        </div>
      )}

      {isDone && (
        <div className={CONTROLS_CLASS}>
          <button type="button" onClick={handleReplay} className={REPLAY_BUTTON_CLASS}>
            <RotateCcw size={18} strokeWidth={1.5} aria-hidden="true" className="sm:hidden" />
            <span className="max-sm:sr-only">Replay intro</span>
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
