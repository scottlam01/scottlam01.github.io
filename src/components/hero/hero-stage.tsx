'use client';

import { useEffect, useRef } from 'react';
import type { ReactNode, RefObject } from 'react';
import { createScene } from '../../scene/create-scene';
import type { Scene } from '../../scene/create-scene';

const CANVAS_CLASS = 'pointer-events-none invisible absolute';
const PIXEL_CANVAS_CLASS = `${CANVAS_CLASS} [image-rendering:pixelated]`;

interface HeroStageProps {
  /** The element that the scene fills. */
  stageRef: RefObject<HTMLElement | null>;
  headlineRef: RefObject<HTMLElement | null>;
  detailsRef: RefObject<HTMLElement | null>;
  /** Gets the scene once it exists, and null when it is gone. */
  onSceneChange: (scene: Scene | null) => void;
  /** The text that stands between the wall and the spotlight. */
  children: ReactNode;
}

/** The canvases of the hero, stacked around the text so that the light falls on the words. */
const HeroStage = ({
  stageRef,
  headlineRef,
  detailsRef,
  onSceneChange,
  children,
}: HeroStageProps) => {
  const wallRef = useRef<HTMLCanvasElement>(null);
  const burstRef = useRef<HTMLCanvasElement>(null);
  const lightRef = useRef<HTMLCanvasElement>(null);
  const characterRef = useRef<HTMLCanvasElement>(null);
  const handRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<HTMLCanvasElement>(null);

  // Create the scene when the canvases are on the page, and clean it up when they go
  useEffect(() => {
    const stage = stageRef.current;
    const headline = headlineRef.current;
    const details = detailsRef.current;
    const wall = wallRef.current;
    const burst = burstRef.current;
    const light = lightRef.current;
    const character = characterRef.current;
    const hand = handRef.current;
    const particles = particlesRef.current;
    if (!stage || !headline || !details) {
      return;
    }
    if (!wall || !burst || !light || !character || !hand || !particles) {
      return;
    }

    const scene = createScene({
      canvases: { wall, burst, light, character, hand, particles },
      stage,
      headlineWords: Array.from(headline.querySelectorAll<HTMLElement>('[data-word]')),
      details,
    });
    onSceneChange(scene);

    return () => {
      onSceneChange(null);
      scene.destroy();
    };
  }, [stageRef, headlineRef, detailsRef, onSceneChange]);

  return (
    <>
      <canvas ref={wallRef} aria-hidden="true" className={CANVAS_CLASS} />
      <canvas ref={burstRef} aria-hidden="true" className={PIXEL_CANVAS_CLASS} />
      {children}
      {/* Light adds to what is under it, so it brightens the words it passes over */}
      <canvas ref={lightRef} aria-hidden="true" className={`${CANVAS_CLASS} mix-blend-screen`} />
      <canvas ref={characterRef} aria-hidden="true" className={PIXEL_CANVAS_CLASS} />
      <canvas ref={handRef} aria-hidden="true" className={PIXEL_CANVAS_CLASS} />
      <canvas ref={particlesRef} aria-hidden="true" className={CANVAS_CLASS} />
    </>
  );
};

export default HeroStage;
