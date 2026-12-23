'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from '../../hooks/use-reduced-motion';
import type { Scene } from '../../scene/create-scene';
import Countdown from '../intro/countdown';
import Entrance from '../intro/entrance';
import SkipButton from '../intro/skip-button';
import { useIntro } from '../intro/use-intro';
import HeroStage from './hero-stage';
import HeroText from './hero-text';

// On phones the buttons are stacked, because side by side they would touch the character's feet
const CONTROLS_CLASS =
  'absolute right-5 bottom-5 flex flex-col items-end gap-1 ' +
  'sm:flex-row sm:items-center md:right-8 md:bottom-8 md:gap-2';
const REPLAY_BUTTON_CLASS =
  'h-11 cursor-pointer rounded-[10px] px-1 text-sm text-ink-soft transition-colors ' +
  'hover:text-gold focus-visible:text-gold sm:px-3';
const PAUSE_BUTTON_CLASS =
  'grid size-11 cursor-pointer place-items-center rounded-[10px] bg-raised text-ink ' +
  'transition-colors hover:bg-raised-2';

/** The first screen. The intro plays here, then the character idles next to the headline. */
const Hero = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<Scene | null>(null);
  const { step, countdownNumber, start, skip, replay } = useIntro({
    scene,
    introRef,
    headlineRef,
  });

  // Null until the visitor starts the intro or presses pause or play. Until then, their system
  // setting decides.
  const prefersReducedMotion = useReducedMotion();
  const [isPausedByVisitor, setIsPausedByVisitor] = useState<boolean | null>(null);
  const [isOnScreen, setIsOnScreen] = useState(true);
  const isPaused = isPausedByVisitor ?? prefersReducedMotion;

  // Notice when the hero scrolls out of view
  useEffect(() => {
    if (!sectionRef.current) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => setIsOnScreen(entry.isIntersecting));
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  // Stop the scene's clock when nobody can see it, or when the visitor paused it
  useEffect(() => {
    scene?.setPaused(isPaused || !isOnScreen);
  }, [scene, isPaused, isOnScreen]);

  // Starting or replaying the intro always moves, even if the scene was paused
  const handleStart = () => {
    setIsPausedByVisitor(false);
    start();
  };
  const handleReplay = () => {
    setIsPausedByVisitor(false);
    replay();
  };

  const isEntrance = step === 'entrance' || step === 'starting';
  const isDone = step === 'done';

  return (
    <section
      ref={sectionRef}
      data-hero
      className="hero relative isolate min-h-[max(100svh,640px)] overflow-hidden"
    >
      <HeroStage
        stageRef={sectionRef}
        headlineRef={headlineRef}
        detailsRef={detailsRef}
        onSceneChange={setScene}
      >
        <HeroText headlineRef={headlineRef} detailsRef={detailsRef} />
      </HeroStage>

      {/* Everything beside this element is inert while the intro is on */}
      <div ref={introRef}>
        {isEntrance && (
          <Entrance
            isLit={step === 'starting'}
            shouldRoam={!prefersReducedMotion}
            onStart={handleStart}
          />
        )}
        {step === 'countdown' && <Countdown currentNumber={countdownNumber} />}
        {(step === 'countdown' || step === 'scene') && <SkipButton onSkip={skip} />}
      </div>

      {isDone && (
        <div className={CONTROLS_CLASS}>
          <button type="button" onClick={handleReplay} className={REPLAY_BUTTON_CLASS}>
            Replay intro
          </button>
          <button
            type="button"
            onClick={() => setIsPausedByVisitor(!isPaused)}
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
};

export default Hero;
