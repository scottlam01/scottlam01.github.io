// The two hero clips. Both must share the same framing, and the walk-in must end
// in the pose where the idle clip starts. See "Add your own video" in README.md.
export const CLIPS = {
  walkIn: "/video/walk-in.mp4",
  idle: "/video/idle.mp4",
};

// How long to stay idle on screen before walking in again, in seconds.
export const REPLAY_AFTER_SECONDS = 5 * 60;

// Width divided by height of one frame, without the transparency half.
export const CLIP_ASPECT = 16 / 9;

// Where the floor sits in the frame, from 0 at the bottom to 1 at the top.
export const CLIP_FLOOR = 30 / 720;

// When each foot lands in the walk-in clip. `time` is in seconds, and `x` runs
// from 0 at the left of the frame to 1 at the right.
export const FOOTSTEPS = [
  { time: 0.83, x: 0.956 },
  { time: 1.37, x: 0.854 },
  { time: 1.9, x: 0.751 },
  { time: 2.43, x: 0.648 },
  { time: 2.97, x: 0.545 },
];
