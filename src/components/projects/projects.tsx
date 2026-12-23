'use client';

import { useRef } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { projects } from '../../content/site';
import ContactTile from './contact-tile';
import ProjectTile from './project-tile';
import SkillsTile from './skills-tile';

gsap.registerPlugin(useGSAP, ScrollTrigger);

// How far below its place each tile starts, in pixels
const TILE_START_OFFSET = 40;

// How long a tile takes to settle, in seconds
const TILE_MOVE_SECONDS = 0.7;

// A tile starts moving when its top is 95% of the way down the screen
const TILE_SCROLL_START = 'top 95%';

/** The projects section: a grid of projects, skills and contact links. */
const Projects = () => {
  const gridRef = useRef<HTMLDivElement>(null);

  // Tiles settle into place as they scroll in. Only their position moves, so the
  // content is readable even if this never runs.
  useGSAP(
    () => {
      // Visitors who ask for less motion get the tiles already in place
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const tiles = gsap.utils.toArray<HTMLElement>('[data-tile]', gridRef.current);

        // Give each tile its own trigger, so it moves when it comes into view
        for (const tile of tiles) {
          gsap.from(tile, {
            y: TILE_START_OFFSET,
            duration: TILE_MOVE_SECONDS,
            ease: 'power3.out',
            scrollTrigger: { trigger: tile, start: TILE_SCROLL_START },
          });
        }
      });
    },
    { scope: gridRef },
  );

  return (
    <section
      id="projects"
      className="mx-auto max-w-[1440px] scroll-mt-4 px-5 py-16 md:px-8 md:py-24"
    >
      <h2 className="text-[32px] leading-tight font-medium tracking-[-0.02em] md:text-[44px]">
        Projects
      </h2>
      {/* One column on phones, twelve from medium screens up */}
      <div ref={gridRef} className="mt-8 grid gap-4 md:mt-10 md:grid-cols-12">
        <ProjectTile
          project={projects.eagleView}
          className="md:col-span-8"
          imageClassName="aspect-[2/1]"
        />
        <ProjectTile
          project={projects.cores}
          className="md:col-span-4"
          imageClassName="aspect-[16/9] md:aspect-auto md:min-h-64 md:flex-1"
        />
        {/* This screenshot is a chart, so show all of it instead of cropping */}
        <ProjectTile
          project={projects.nextBigGame}
          className="md:col-span-5"
          imageClassName="aspect-[16/9] [&_img]:object-contain"
        />
        <SkillsTile className="md:col-span-4" />
        <ContactTile className="md:col-span-3" />
      </div>
    </section>
  );
};

export default Projects;
