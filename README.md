# Scott Lam's portfolio

The projects I've built and my résumé, with a pixel art me to welcome you in.

**[See it live at scottlam01.github.io](https://scottlam01.github.io)**

[![A tour of the site: a finger snap opens a wine red curtain and a pixel art me flies across. A cardboard box with my name on it sneaks in under a spotlight, runs back and slams down. I burst out of it in a star jump, and a street at night builds up around me. The page then scrolls to my ID badge, turns through three projects while I float above them, picks a few skills and ends at a message that starts with them.](docs/images/demo.webp)](https://scottlam01.github.io)

## What's inside

- The intro runs on canvas. The code moves the pixel art and draws the curtain, dust, light and shadows, without a game engine or a 3D library.
- An ID badge hangs next to the summary. You can drag it, throw it, flip it, and open my GitHub from it.
- When I land, a street at night lights up behind me. The shops, the people, the cars and the cat are pixel art, and WebGL adds the lamp light, the rain and the reflections on the wet ground.
- A purple and gold sky moves behind the page as you scroll, and I float in a beam of light above a pixel art sea. Two more small WebGL painters draw the sky and the projects.
- The projects stand on a spiral staircase of curved cards that turns as you scroll. It only draws while something moves.
- You can skip the intro at any time, play it again, or pause the character. It plays once per browser session.
- Nothing plays until you click. The site also works by keyboard and fits phone screens.
- GitHub Actions builds the site and publishes it to GitHub Pages. The only thing that needs a server is the message form: a small Supabase function saves each message and alerts me.

Built with Next.js, React, TypeScript, Tailwind CSS, GSAP and Lenis.

## Projects on the site

| Project | What it does | Links |
| --- | --- | --- |
| EagleView | Compares job demand, salary and cost of living by location | [Live](https://eagleview-career.vercel.app/), [code](https://github.com/scottlam01/EagleView) |
| Cores | A real-time multiplayer card game | [Live](https://cores-green.vercel.app/), [code](https://github.com/scottlam01/Cores) |
| Predicting the Next Big Game | Finds which game features go with higher revenue and better ratings on Steam | [Write-up](https://github.com/scottlam01/Predicting-the-Next-Big-Game) |

## How it fits together

[![Architecture diagram of scottlam01/scottlam01.github.io](https://gitdiagram.com/scottlam01/scottlam01.github.io/diagram.png)](https://gitdiagram.com/scottlam01/scottlam01.github.io?utm_source=readme&utm_medium=picture)

`src/scene/create-scene.ts` runs the clock and draws the layers in order. Components use the scene only through that file.

```
public/sprites/     the drawings
public/sky/         the clouds of the sky
public/street/      the shops, towers, people and cars of the street
docs/images/        pictures for this page
scripts/            picks the next version number
supabase/           the function that takes the messages, and its table
src/
  app/              the page, fonts and colors
  content/          words and links
  components/
    layout/         the header, and smooth scrolling for the page
    hero/           the first screen
    intro/          Click to Start, countdown and skip button
    about/          the summary, ID badge and quick facts
    projects/       the projects section
    sky/            the part of the page that has the sky behind it
    skills/         what I work with
    contact/        the message to me, and the skills picked for it
    resume/         the résumé page and its side panel
    ui/             small shared parts
  badge/            draws and swings the ID badge, without React
  spiral/           draws and turns the staircase of projects, without React
  sky/              draws the moving sky, the beam and the light on the character, without React
    endings/        what the beam lands on: the sea and the stardust
  street/           draws the street at night behind the character, without React
  contact/          starts a message from the picked skills, and sends it
  flight/           flies me from the skills to the message, without React
  scroll/           makes the mouse wheel smooth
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
| The résumé | `src/content/resume.ts` for the page, and `public/Scott-Lam-Resume.pdf`. Change both together. |
| Section headings and button words | The component that shows them, in `src/components/` |
| Page colors | The list at the top of `src/app/globals.css` |
| Colors drawn in the intro | `src/scene/colors.ts`, and the layer that draws them |
| Fonts | `src/app/layout.tsx` |
| When each part of the intro happens, after the countdown | `src/scene/timeline.ts`, counted in frames at 12 a second |
| The box, the jump and the glance, step by step | `src/scene/entrance-steps.ts` |
| Shape of the project staircase | `src/spiral/shape.ts` |
| Clouds, stars and beam of the sky | `src/sky/`, and the pictures in `public/sky/` |
| The street, its people and its cars | `src/street/`, and the pictures in `public/street/` |
| The sea and the stardust | `src/sky/endings/` |
| Countdown speed | `src/components/intro/use-intro.ts` |

The drawings are in `public/sprites/`. Each file is one row of equal frames with a see-through background, unless the table says otherwise. Frames count from 0.

| File | Frames | Frame size | What they show |
| --- | --- | --- | --- |
| `hand/snap.webp` | 11 | 104 x 104 | The hand snapping its fingers: ready 0-3, swing 4, snap 5, settle 6-10 |
| `hand/snap-front.webp` | 11 | 104 x 104 | The parts of the hand in front of the sparks, as a flat shape. Only frames 5-10 have one |
| `character/fly.webp` | 6 | 128 x 128 | Flying, facing left, with the hair in the wind |
| `character/land.webp` | 21 | 128 x 128 | From flying to standing, 7 drawings with 3 kinds of hair each: straightening up 0-11, turning 12-14, landing 15-20 |
| `character/box-walk.webp` | 44 | 96 x 72 | Under the box: walk 0-7, stop and hop 8-16, turn 17-19, run back 20-27, slam 28-37, shake 38-43 |
| `character/box-fly.webp` | 7 | 128 x 128 | The box flying away |
| `character/jump.webp` | 15 | 128 x 104 | Burst 0-1, starfish 2-5, fall 6-7, land 8-10, dust 11-14 |
| `character/mouth.webp` | 4 | 128 x 104 | The mouth during the jump: shut, small, half open, wide open |
| `character/idle.webp` | 45 | 44 x 72 | 9 idle frames for each kind of eyes: normal, open, right, left, shut |
| `character/float.webp` | 36 | 84 x 54 | Floating on his back above the projects. This one has 6 rows of 6 frames |

To change a drawing, replace the file and keep the same layout. If the frame size or count changes, update `src/scene/constants.ts` and the layer that draws it, or `src/sky/character-frames.ts` for `float.webp`.

</details>

## Feedback

This is my personal site, so I'm not taking code contributions. If you like what you see, [start a discussion](https://github.com/scottlam01/scottlam01.github.io/discussions). Changes are listed in the [changelog](CHANGELOG.md).
