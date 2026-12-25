'use client';

import { useRef } from 'react';
import type { ReactNode } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { projects } from '../../content/site';
import { ContactTile } from './contact-tile';
import { ProjectTile } from './project-tile';
import { SkillsTile } from './skills-tile';

gsap.registerPlugin(useGSAP);

// How far below its place each tile starts, in pixels
const TILE_START_OFFSET = 40;

// How long a tile takes to settle, in seconds
const TILE_MOVE_SECONDS = 0.7;

// A tile starts moving as soon as it comes this far into the bottom of the screen
const TILE_MARGIN = '0px 0px -1% 0px';

/** The projects section: a grid of projects, skills and contact links. */
export function Projects(): ReactNode {
  const gridRef = useRef<HTMLDivElement>(null);

  // Tiles settle into place as they scroll in. Only their position moves, so the
  // content is readable even if this never runs.
  useGSAP(
    () => {
      const tiles = gsap.utils.toArray<HTMLElement>('[data-tile]', gridRef.current);

      gsap.set(tiles, { y: TILE_START_OFFSET });

      // Move each tile once, when it comes into view
      const settleTiles = (entries: IntersectionObserverEntry[]) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) {
            observer.unobserve(target);
            gsap.to(target, { y: 0, duration: TILE_MOVE_SECONDS, ease: 'power3.out' });
          }
        }
      };
      const observer = new IntersectionObserver(settleTiles, { rootMargin: TILE_MARGIN });
      for (const tile of tiles) {
        observer.observe(tile);
      }
      return () => {
        observer.disconnect();
      };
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
          className="md:col-span-12 lg:col-span-5"
          imageClassName="aspect-[16/9] lg:aspect-auto lg:min-h-64 lg:flex-1 [&_img]:object-contain"
        />
        <SkillsTile className="md:col-span-12 lg:col-span-7" />
        <ContactTile className="md:col-span-12" />
      </div>
    </section>
  );
}
