"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { ArrowDown, Pause, Play } from "lucide-react";
import { profile } from "@/content/site";
import { CLIPS } from "./clips";
import { createStageState } from "./stage-state";
import { useWalkIn } from "./use-walk-in";

// The 3D scene needs a browser, so leave it out of the prerendered HTML.
const Stage = dynamic(() => import("./stage"), { ssr: false });

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const walkInRef = useRef<HTMLVideoElement>(null);
  const idleRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef(createStageState());

  const prefersLessMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
  // Null until the visitor presses the button, so their system setting decides first.
  const [pausedByVisitor, setPausedByVisitor] = useState<boolean | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  const paused = pausedByVisitor ?? prefersLessMotion;
  const playing = onScreen && !paused;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  // Each landing foot sends a small hop through the headline, starting on his side.
  const hopHeadline = useCallback(() => {
    const words = headlineRef.current?.querySelectorAll("[data-word]");
    if (!words) return;
    const stagger = { each: 0.018, from: "end" } as const;
    gsap
      .timeline()
      .to(words, { y: -5, duration: 0.12, ease: "power2.out", stagger })
      .to(words, { y: 0, duration: 0.3, ease: "power2.in", stagger }, 0.12);
  }, []);

  useWalkIn({ walkInRef, idleRef, stageRef, playing, onFootstep: hopHeadline });

  return (
    <section
      ref={sectionRef}
      className="relative isolate h-[calc(100svh-64px)] min-h-[640px] overflow-hidden"
    >
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <Stage
          walkInRef={walkInRef}
          idleRef={idleRef}
          stageRef={stageRef}
          playing={playing}
          paused={paused}
        />
        {/* Sources for the 3D scene. They stay rendered because Safari stops hidden videos. */}
        <div className="pointer-events-none absolute top-0 left-0 size-px overflow-hidden opacity-0">
          <video ref={walkInRef} src={CLIPS.walkIn} muted playsInline preload="auto" tabIndex={-1} />
          <video ref={idleRef} src={CLIPS.idle} muted playsInline loop preload="auto" tabIndex={-1} />
        </div>
      </div>

      <div className="mx-auto h-full max-w-[1440px] px-5 pt-8 md:px-8 md:pt-[13svh]">
        <h1
          ref={headlineRef}
          className="max-w-[15ch] text-[40px] leading-[1.04] font-medium tracking-[-0.03em] md:max-w-[12ch] md:text-[clamp(44px,5vw,76px)]"
        >
          {profile.headline.split(" ").map((word, index) => (
            <span key={index}>
              <span data-word className="inline-block">
                {word}
              </span>{" "}
            </span>
          ))}
        </h1>
        <p className="mt-5 max-w-[40ch] leading-relaxed text-ink-soft md:mt-6 md:text-lg">
          {profile.intro}
        </p>
        <div className="mt-6 flex items-center gap-5 md:mt-8">
          <a
            href="#projects"
            className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-ink px-5 font-medium text-paper transition-colors hover:bg-ink-soft"
          >
            See projects
            <ArrowDown size={18} strokeWidth={1.5} aria-hidden="true" />
          </a>
          <a href={profile.linkedin} className="text-link inline-flex h-11 items-center">
            LinkedIn
          </a>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPausedByVisitor(!paused)}
        aria-label={paused ? "Play animation" : "Pause animation"}
        className="absolute right-5 bottom-5 grid size-11 cursor-pointer place-items-center rounded-[10px] bg-raised text-ink transition-colors hover:bg-white md:right-8 md:bottom-8"
      >
        {paused ? <Play size={18} strokeWidth={1.5} /> : <Pause size={18} strokeWidth={1.5} />}
      </button>
    </section>
  );
}
