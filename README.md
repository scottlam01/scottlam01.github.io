# Scott Lam's portfolio

The projects I've built, all on one page, with a pixel art me to welcome you in.

**[See it live at scottlam01.github.io](https://scottlam01.github.io)**

[![The intro: a countdown, a finger snap that opens a wine red curtain, then a pixel art me flies across. A cardboard box with my name on it sneaks in under a spotlight, gets spotted, runs back and slams down. I burst out of it in a star jump. The page then scrolls to my ID badge and the projects.](docs/images/demo.gif)](https://scottlam01.github.io)

## What's inside

- The intro runs on canvas. The code moves the pixel art and draws the curtain, dust, light and shadows, without a game engine or a 3D library.
- An ID badge hangs next to the summary. You can drag it, throw it and flip it.
- The projects stand on a spiral staircase of curved cards that turns as you scroll. A small WebGL shader draws it, and it only draws while something moves.
- You can skip the intro once it starts, play it again, or pause the character. It plays once per browser session.
- Nothing plays until you click. The site also works by keyboard and fits phone screens.
- There's no server. GitHub Actions builds the site and publishes it to GitHub Pages.

Built with Next.js, React, TypeScript, Tailwind CSS and GSAP.

## Projects on the site

| Project | What it does | Links |
| --- | --- | --- |
| EagleView | Compares job demand, salary and cost of living by location | [Live](https://eagleview-career.vercel.app/), [code](https://github.com/scottlam01/EagleView) |
| Cores | A real-time multiplayer card game | [Live](https://cores-green.vercel.app/), [code](https://github.com/scottlam01/Cores) |
| Predicting the Next Big Game | Finds which game features go with higher revenue and better ratings on Steam | [Code](https://github.com/scottlam01/Predicting-the-Next-Big-Game) |

## How it fits together

[![Architecture diagram of scottlam01/scottlam01.github.io](https://gitdiagram.com/scottlam01/scottlam01.github.io/diagram.png)](https://gitdiagram.com/scottlam01/scottlam01.github.io?utm_source=readme&utm_medium=picture)

`src/scene/create-scene.ts` runs the clock and draws the layers in order. Components use the scene only through that file.

```
public/sprites/     the drawings
docs/images/        pictures for this page
scripts/            picks the next version number
src/
  app/              the page, fonts and colors
  content/          words and links
  components/
    layout/         the header
    hero/           the first screen
    intro/          Click to Start, countdown and skip button
    about/          the summary, ID badge and quick facts
    projects/       the projects section
    skills/         what I work with
    contact/        the invitation to get in touch
    ui/             small shared parts
  badge/            draws and swings the ID badge, without React
  spiral/           draws and turns the staircase of projects, without React
  scene/            draws the intro on canvas, without React
    layers/         one file for each thing it draws
```

## Run it

The published site is built with Node.js 24, so use the same version.

```
npm install
npm run dev
```

Then open http://localhost:3000. `npm run lint` checks the code, and `npm run build` makes the finished site in `out/`. Each push to `main` publishes it.

<details>
<summary>Where to change things</summary>

| What | Where |
| --- | --- |
| Name, role, summary, quick facts, projects, skills and links | `src/content/site.ts` |
| Section headings and button words | The component that shows them, in `src/components/` |
| Page colors | The list at the top of `src/app/globals.css` |
| Colors drawn in the intro | `src/scene/colors.ts`, and the layer that draws them |
| Fonts | `src/app/layout.tsx` |
| When each part of the intro happens, after the countdown | `src/scene/timeline.ts`, counted in frames at 12 a second |
| The box, the jump and the glance, step by step | `src/scene/entrance-steps.ts` |
| Shape of the project staircase | `src/spiral/shape.ts` |
| Background behind the projects | `.projects-scenery` in `src/app/globals.css` |
| Countdown speed | `src/components/intro/use-intro.ts` |

The drawings are in `public/sprites/`. Each file is one row of equal frames with a see-through background. Frames count from 0.

| File | Frames | Frame size | What they show |
| --- | --- | --- | --- |
| `hand/snap.webp` | 11 | 104 x 104 | The hand snapping its fingers: ready 0-3, swing 4, snap 5, settle 6-10 |
| `hand/snap-front.webp` | 11 | 104 x 104 | The parts of the hand in front of the sparks, as a flat shape. Only frames 5-10 have one |
| `character/fly.webp` | 3 | 128 x 128 | Flying, facing left |
| `character/box-walk.webp` | 44 | 96 x 72 | Under the box: walk 0-7, stop and hop 8-16, turn 17-19, run back 20-27, slam 28-37, shake 38-43 |
| `character/box-fly.webp` | 7 | 128 x 128 | The box flying away |
| `character/jump.webp` | 15 | 128 x 104 | Burst 0-1, starfish 2-5, fall 6-7, land 8-10, dust 11-14 |
| `character/mouth.webp` | 4 | 128 x 104 | The mouth during the jump: shut, small, half open, wide open |
| `character/idle.webp` | 45 | 44 x 72 | 9 idle frames for each kind of eyes: normal, open, right, left, shut |

To change a drawing, replace the file and keep the same layout. If the frame size or count changes, update `src/scene/constants.ts` and the layer that draws it.

</details>

## Feedback

This is my personal site, so I'm not taking code contributions. If you like what you see, [start a discussion](https://github.com/scottlam01/scottlam01.github.io/discussions). Changes are listed in the [changelog](CHANGELOG.md).
