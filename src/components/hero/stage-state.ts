// Values the video player writes and the 3D scene reads on every frame. They live
// outside React state so a change does not re-render the page.
export type StageState = {
  activeClip: "walkIn" | "idle" | null;
  figureOpacity: number;
  // `count` goes up with each step, so the scene can tell a new step from an old one.
  footstep: { count: number; x: number };
};

export function createStageState(): StageState {
  return { activeClip: null, figureOpacity: 1, footstep: { count: 0, x: 0.5 } };
}
