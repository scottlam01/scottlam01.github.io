# Portfolio

My portfolio site, built with Next.js, Tailwind CSS, GSAP and Three.js.

## Run it

```
npm install
npm run dev
```

## Add your own video

Film two clips with a locked camera, the same framing and even green screen light:

1. **Walk-in**: enter from the right edge of the frame and stop in the center.
2. **Idle**: stand in the pose the walk-in ends with, for a few seconds. It loops.

Convert both (this needs ffmpeg):

```
node scripts/prepare-clip.mjs walk-in.mov public/video/walk-in.mp4 --green
node scripts/prepare-clip.mjs idle.mov public/video/idle.mp4 --green
```

Then update the footstep times in `src/components/hero/clips.ts`. The replay delay is there too.

Text and projects are in `src/content/site.ts`.
