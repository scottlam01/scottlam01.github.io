# Changelog

What changed on the site, newest first. The layout follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.11.0] - 2026-12-26

### Added

- Above the projects, a gold and a violet orb circle around me and light me up. They get faster while the projects turn, and my eyes shine gold.

### Changed

- After I land, the street builds up from small squares around me instead of appearing all at once.
- Everything moves with every frame of the screen, without a limit, and runs faster on slow computers.

## [0.10.0] - 2026-12-25

### Added

- A street at night appears behind me when I land in the intro. Signs and windows shine on the wet ground, it rains, and a violet street lamp stands behind me.
- People walk past, two cars drive by, and a cat sits next to the lamp.
- The sidewalk breaks up into the purple and gold sky as you scroll down.

### Changed

- My name is in gold pixel letters that fade out at the bottom.
- The street, the sky and the scrolling follow the refresh rate of fast screens.
- Scrolling down from the first screen is smoother.

### Fixed

- The small text in About me, Quick facts and the projects is lighter, as it was meant to be, so it is easier to read.

## [0.9.1] - 2026-12-25

### Fixed

- A thin line no longer shows in the sky between the projects and "What I work with".
- On phones, the sky now fills the space that a hidden browser bar leaves, and the projects no longer jump when a bar hides or comes back.

## [0.9.0] - 2026-12-25

### Added

- I float on my back above the front project, in a beam of light. Near cards pass in front of me, and far ones behind me. The light from the sky and the beam falls on me.
- A purple and gold sky moves behind the About section, the projects and the skills as you scroll.
- The beam lands on a golden pixel art sea, and stardust climbs around it. Click or tap the water to make rings.
- The GitHub address on the front of the badge and the code on the back open my GitHub page. The card comes closer when the mouse is on them.
- "Tap to Start" on phones and in narrow windows.

### Changed

- The page scrolls smoothly with a mouse wheel, also with one that moves in steps.
- Skills float up one by one behind the About section, in place of the drifting rows.
- The project text, About me and Quick facts turn gently toward the mouse, and are easier to read.
- The project pictures are sharper, and a soft shadow replaces their border.
- The badge moves more smoothly.

## [0.8.0] - 2026-12-25

### Added

- The projects stand on a long spiral staircase of curved cards. The camera is close, the cards at the back lean over and blur, and dust falls past as you climb. You climb it from the first to the last as you scroll, and you can drag it, throw it, click a card or use the arrows.
- A "Skills" link in the menu at the top.

### Changed

- "What I work with" is a section of its own below the projects, with more room for each group. The invitation to get in touch follows it.

## [0.7.0] - 2026-12-24

### Changed

- The hand bursts into gold dust right as it snaps, and he flies in a little sooner.

## [0.6.0] - 2026-12-24

### Added

- Skills and tools drift in rows behind the About section. They light up around the mouse, and the row under it slows down. They stand still for visitors who ask for less motion.
- A "See all skills" link in the About section.
- The quick facts open and tell more when you hover, tap or use the keyboard.

### Changed

- The skills tile lists every tool from my projects and work with its own pixel icon, and a group for what I am learning.
- His eyes in the photo on the badge follow the mouse too.
- A new About me text, and updated quick facts and skills.
- The Cores link opens the newest version of the game.
- The site runs more smoothly on slow computers and phones, and the pictures are much smaller to download.
- A click on "Click to Start" counts even while the page is still loading.

## [0.5.0] - 2026-12-24

### Added

- A "See my projects" link at the bottom of the first screen.
- His eyes follow the mouse in every direction.

### Changed

- On phones my name is centered and the character is bigger.
- The hand turns to gold dust sooner after the snap, so he flies in a little earlier.
- The "Skip intro" button is bigger and easier to see.
- The top of the badge's lanyard fades in.
- My name no longer appears a second time above "Full-stack developer".

## [0.4.1] - 2026-12-24

### Changed

- The code now follows Google's TypeScript style guide. The site looks and works the same.

## [0.4.0] - 2026-12-24

### Added

- A new entrance. He sneaks in under a cardboard box, gets spotted, runs back, slams the box down and bursts out in a star jump. Then he looks left and right in case anyone saw.
- An About section with a short summary and quick facts.
- An ID badge on a lanyard. You can drag it, throw it and flip it.

### Changed

- The snapping hand is a new cartoon glove, drawn at the same pixel size as the character.
- The snap now gives off smooth gold sparks, a ring of light and twinkles.
- My name fills the top of the first screen in a gold gradient.

## [0.3.1] - 2026-12-23

### Fixed

- Phones no longer show a gold box around the headline or the "Skip intro" button.

## [0.3.0] - 2026-12-23

### Changed

- The snap now opens onto a wine red stage curtain, with gold light bursting through the fingers. The curtain tears away as he flies past.
- The hand turns into gold dust that drifts into the spotlight.

## [0.2.0] - 2026-12-23

### Added

- An intro: "Click to Start", a countdown, a finger snap, and a pixel art character who flies past, walks in under a spotlight and stays beside the headline.
- Buttons to skip and replay the intro. It waits for a click, and plays once per browser session.
- A demo GIF and a diagram in the README, issue templates, and this changelog.

### Changed

- The whole page now has dark colors with gold links, and new fonts.
- The code is organized by section of the page, and everything drawn on canvas is in `src/scene`.

### Removed

- The placeholder video hero, and the Three.js packages it needed.

## [0.1.0] - 2026-12-20

### Added

- First version of the site: a hero with a placeholder video, the projects, a skills list and links.
- Publishing to GitHub Pages on each push to `main`.
