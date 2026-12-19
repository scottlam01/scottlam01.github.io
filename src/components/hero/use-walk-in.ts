import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import { FOOTSTEPS, REPLAY_AFTER_SECONDS } from "./clips";
import type { StageState } from "./stage-state";

type WalkInOptions = {
  walkInRef: RefObject<HTMLVideoElement | null>;
  idleRef: RefObject<HTMLVideoElement | null>;
  stageRef: RefObject<StageState>;
  playing: boolean;
  onFootstep: () => void;
};

// Play the walk-in once, loop the idle clip, then walk in again after the delay.
// Inputs:
//   walkInRef, idleRef: The two video elements.
//   stageRef: Shared state that tells the 3D scene what to draw.
//   playing: False while motion is paused or the hero is off screen. The replay
//     countdown stops too, so the wait only counts time spent on screen.
//   onFootstep: Called each time a foot lands. Must keep the same identity.
export function useWalkIn({ walkInRef, idleRef, stageRef, playing, onFootstep }: WalkInOptions) {
  const playingRef = useRef(playing);
  const controlsRef = useRef<{ resume: () => void; pause: () => void } | null>(null);

  useEffect(() => {
    const walkIn = walkInRef.current;
    const idle = idleRef.current;
    const stage = stageRef.current;
    if (!walkIn || !idle) return;

    let currentVideo = walkIn;
    let nextFootstep = 0;

    const resume = () => {
      currentVideo.play().catch((error: DOMException) => {
        // A blocked or broken walk-in still leaves the visitor with the idle clip.
        if (error.name !== "AbortError" && currentVideo === walkIn) showIdle();
      });
      fadeOut?.resume();
      if (currentVideo === idle) replayTimer.resume();
    };

    const pause = () => {
      walkIn.pause();
      idle.pause();
      fadeOut?.pause();
      replayTimer.pause();
    };

    const showIdle = () => {
      if (currentVideo === idle) return;
      currentVideo = idle;
      idle.currentTime = 0;
      if (playingRef.current) resume();
    };

    const startWalkIn = () => {
      fadeOut = null;
      idle.pause();
      currentVideo = walkIn;
      nextFootstep = 0;
      walkIn.currentTime = 0;
      if (playingRef.current) resume();
    };

    let fadeOut: gsap.core.Tween | null = null;
    const replayTimer = gsap.delayedCall(REPLAY_AFTER_SECONDS, () => {
      fadeOut = gsap.to(stage, { figureOpacity: 0, duration: 0.6, onComplete: startWalkIn });
    });
    replayTimer.pause();

    // Switch clips only once the new one is playing, so the figure never blinks.
    const handleWalkInPlaying = () => {
      stage.activeClip = "walkIn";
      stage.figureOpacity = 1;
    };
    const handleIdlePlaying = () => {
      const justArrived = stage.activeClip !== "idle";
      stage.activeClip = "idle";
      if (justArrived) replayTimer.restart(true);
    };

    const checkFootsteps = () => {
      const footstep = FOOTSTEPS[nextFootstep];
      if (currentVideo !== walkIn || !footstep || walkIn.currentTime < footstep.time) return;
      nextFootstep += 1;
      stage.footstep = { count: stage.footstep.count + 1, x: footstep.x };
      onFootstep();
    };

    walkIn.addEventListener("playing", handleWalkInPlaying);
    walkIn.addEventListener("ended", showIdle);
    idle.addEventListener("playing", handleIdlePlaying);
    gsap.ticker.add(checkFootsteps);
    controlsRef.current = { resume, pause };
    if (playingRef.current) resume();

    return () => {
      walkIn.removeEventListener("playing", handleWalkInPlaying);
      walkIn.removeEventListener("ended", showIdle);
      idle.removeEventListener("playing", handleIdlePlaying);
      gsap.ticker.remove(checkFootsteps);
      pause();
      fadeOut?.kill();
      replayTimer.kill();
      controlsRef.current = null;
    };
  }, [walkInRef, idleRef, stageRef, onFootstep]);

  useEffect(() => {
    playingRef.current = playing;
    if (playing) controlsRef.current?.resume();
    else controlsRef.current?.pause();
  }, [playing]);
}
