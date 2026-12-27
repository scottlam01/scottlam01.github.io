import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { RefObject } from 'react';
import gsap from 'gsap';
import type { Scene } from '../../scene/create-scene';
import { scrollPage } from '../../scroll/smooth-scroll';
import { hasClickedEntrance, isIntroDone, markIntroSeen, setIntroState } from './intro-visit';

// "Click to Start" lights up fully for a moment before the countdown, in seconds
const LIT_DURATION = 0.26;
const COUNTDOWN_START = 3;
const COUNTDOWN_NUMBER_DURATION = 0.9;

// How much faster the intro plays while the visitor holds it. Any faster, and the numbers of the
// countdown would flash more than three times a second.
const FAST_SPEED = 2.5;

/**
 * The steps of the intro:
 *
 * - entrance: waiting for the click
 * - starting: the words are lit and the scene is loading
 * - countdown: 3, 2, 1
 * - scene: from the hand to the walk
 * - done: the lights are up
 */
export type IntroStep = 'entrance' | 'starting' | 'countdown' | 'scene' | 'done';

/** What the intro needs from the hero. */
export interface UseIntroOptions {
  /** The canvas scene, or null until it exists. */
  scene: Scene | null;
  /** The element that holds everything of the intro that can take focus. */
  introRef: RefObject<HTMLElement | null>;
  /** Where focus goes when the intro ends. */
  headlineRef: RefObject<HTMLElement | null>;
}

// The attribute only matters until the intro starts, so there are no changes to listen for
function subscribeToNothing() {
  return () => {};
}

// Makes everything on the page inert except the given element. Returns a function that undoes it.
function makePageInert(exceptElement: HTMLElement): () => void {
  // Go up from the element to the body, and collect what sits beside it at each level
  const inertElements: HTMLElement[] = [];
  let current: HTMLElement = exceptElement;
  while (current !== document.body && current.parentElement) {
    for (const sibling of current.parentElement.children) {
      if (sibling instanceof HTMLElement && sibling !== current && !sibling.inert) {
        sibling.inert = true;
        inertElements.push(sibling);
      }
    }
    current = current.parentElement;
  }

  return () => {
    for (const element of inertElements) {
      element.inert = false;
    }
  };
}

/** Where the intro is, and what the visitor can do with it. */
export interface Intro {
  step: IntroStep;
  countdownNumber: number;
  /** Starts the countdown after a click on the entrance. */
  start: () => void;
  /** Jumps to the finished page. */
  skip: () => void;
  /** Plays the intro faster, or at its own speed again. */
  setFast: (isFast: boolean) => void;
  /** Goes back to the countdown from the finished page. */
  replay: () => void;
}

/** Keeps track of which step the intro is on, and lets the visitor start, skip and replay it. */
export function useIntro({ scene, introRef, headlineRef }: UseIntroOptions): Intro {
  const wasDoneAtLoad = useSyncExternalStore(subscribeToNothing, isIntroDone, () => false);

  // Null until the visitor starts the intro. Until then, the page decides what to show.
  const [startedStep, setStartedStep] = useState<IntroStep | null>(null);
  const [countdownNumber, setCountdownNumber] = useState(COUNTDOWN_START);
  const countdownRef = useRef<gsap.core.Timeline | null>(null);
  const speedRef = useRef(1);
  const shouldMoveFocusRef = useRef(false);

  let step: IntroStep = 'entrance';
  if (startedStep) {
    step = startedStep;
  } else if (wasDoneAtLoad) {
    step = 'done';
  }

  // Ends the intro, both when the lights come up and when the visitor skips it
  const finish = useCallback(() => {
    // The skip button is about to disappear, so remember to move focus if it is there
    shouldMoveFocusRef.current = introRef.current?.contains(document.activeElement) ?? false;
    countdownRef.current?.kill();
    countdownRef.current = null;
    markIntroSeen();
    setStartedStep('done');
  }, [introRef]);

  const skip = useCallback(() => {
    scene?.showFinished();
    finish();
  }, [scene, finish]);

  // Plays 3, 2, 1 and then the scene. `delay` is how many seconds to wait before the 3.
  const playCountdown = useCallback(
    (delay: number) => {
      if (!scene) {
        return;
      }
      // Only one countdown may run at a time
      countdownRef.current?.kill();

      // Show one number after the other, then hand over to the scene
      const countdown = gsap.timeline({ paused: true });
      for (let i = 0; i < COUNTDOWN_START; i++) {
        const showNumber = () => {
          setCountdownNumber(COUNTDOWN_START - i);
          setStartedStep('countdown');
        };
        countdown.call(showNumber, undefined, delay + i * COUNTDOWN_NUMBER_DURATION);
      }
      const playScene = () => {
        setStartedStep('scene');
        scene.playIntro(finish);
      };
      const countdownDuration = COUNTDOWN_START * COUNTDOWN_NUMBER_DURATION;
      countdown.call(playScene, undefined, delay + countdownDuration);
      countdown.timeScale(speedRef.current);
      countdownRef.current = countdown;

      // Start once the pictures and fonts are ready. If the visitor skipped before that, this
      // is no longer the current countdown, so leave the page alone.
      scene.load().then(
        () => {
          if (countdownRef.current === countdown) {
            countdown.play();
          }
        },
        (error: unknown) => {
          // Without its pictures the intro can't play, so go straight to the page
          console.error('The intro could not load.', error);
          if (countdownRef.current === countdown) {
            finish();
          }
        },
      );
    },
    [scene, finish],
  );

  const start = useCallback(() => {
    // The second click of a double click must not start it again
    if (countdownRef.current) {
      return;
    }
    scrollPage(0, 'instant');
    setStartedStep('starting');
    playCountdown(LIT_DURATION);
  }, [playCountdown]);

  const setFast = useCallback(
    (isFast: boolean) => {
      speedRef.current = isFast ? FAST_SPEED : 1;
      countdownRef.current?.timeScale(speedRef.current);
      scene?.setSpeed(speedRef.current);
    },
    [scene],
  );

  const replay = useCallback(() => {
    scrollPage(0, 'instant');
    scene?.hide();
    setCountdownNumber(COUNTDOWN_START);
    setStartedStep('countdown');
    playCountdown(0);
  }, [scene, playCountdown]);

  // A click that came before the scene was there counts too
  useEffect(() => {
    if (scene && hasClickedEntrance() && !isIntroDone()) {
      start();
    }
  }, [scene, start]);

  // Load early, so that the countdown can start right after the click
  useEffect(() => {
    scene?.load().catch(() => {
      // Safe to ignore here: starting the intro reports the same problem and shows the page
    });
  }, [scene]);

  // Show the finished scene to visitors who don't get the intro
  useEffect(() => {
    if (step === 'done' && scene?.isHidden()) {
      scene.showFinished();
    }
  }, [scene, step]);

  // Keep the page's styles in step. A layout effect runs before the paint, so nothing flashes.
  const isDone = step === 'done';
  const isEntrance = step === 'entrance';
  useLayoutEffect(() => {
    if (isDone) {
      setIntroState('done');
    } else if (!isEntrance) {
      setIntroState('playing');
    }
  }, [isDone, isEntrance]);

  // Nothing behind the intro can be clicked, focused or read until it is done
  useLayoutEffect(() => {
    if (isDone || !introRef.current) {
      return;
    }
    return makePageInert(introRef.current);
  }, [isDone, introRef]);

  // Then move focus from the skip button to the start of the page, without scrolling
  useLayoutEffect(() => {
    if (isDone && shouldMoveFocusRef.current) {
      shouldMoveFocusRef.current = false;
      headlineRef.current?.focus({ preventScroll: true });
    }
  }, [isDone, headlineRef]);

  // Once the visitor has started the intro, Escape skips it
  const isRunning = !isDone && !isEntrance;
  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        skip();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isRunning, skip]);

  // Stop the countdown when the page goes away
  useEffect(() => {
    return () => {
      countdownRef.current?.kill();
    };
  }, []);

  return { step, countdownNumber, start, skip, setFast, replay };
}
