# Changelog

What changed on the site, newest first. The layout follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- An intro: "Click to Start", a countdown, a finger snap, and a pixel art character who flies past, walks in under a spotlight and stays beside the headline.
- Buttons to skip and replay the intro. It plays once per browser session, and not at all for people who ask their device for less motion.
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
