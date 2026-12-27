'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { projects } from '../../content/site';
import type { Spiral } from '../../spiral/create-spiral';
import { createSpiral } from '../../spiral/create-spiral';
import { useSkyLinks } from '../sky/sky-area';
import { TiltPanel } from '../ui/tilt-panel';
import { FloatingCharacter } from './floating-character';
import { ProjectDetails } from './project-details';

// A little wider than the front card is on the page. The browser picks a file with this, and the
// spiral needs some spare detail to keep the words sharp.
const IMAGE_SIZES = '(min-width: 768px) 640px, 80vw';

// globals.css makes the section taller for each project. React's own types don't know about CSS
// variables, so this needs the cast.
const TRACK_STYLE = { '--project-count': projects.length } as CSSProperties;

const ARROW_BUTTON_CLASS =
  'inline-flex size-11 cursor-pointer items-center justify-center rounded-[10px] border ' +
  'border-line-strong text-gold transition-colors duration-160 hover:bg-raised-2 ' +
  'hover:text-gold-200 aria-disabled:cursor-default aria-disabled:border-line ' +
  'aria-disabled:bg-transparent aria-disabled:text-ink-faint';

/**
 * The projects as a spiral staircase of cards, from the first to the last. The section stays on the
 * screen while the visitor scrolls from one project to the next. globals.css lays it out.
 */
export function Projects(): ReactNode {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frontBoxRef = useRef<HTMLDivElement>(null);
  const { stageRef, characterRef, progressRef } = useSkyLinks();
  const spiralRef = useRef<Spiral | null>(null);
  const [frontIndex, setFrontIndex] = useState(0);
  const [hasSpiral, setHasSpiral] = useState(false);

  // Start the spiral when its elements are on the page, and clean it up when they go
  useEffect(() => {
    const track = sectionRef.current;
    const canvas = canvasRef.current;
    const frontBox = frontBoxRef.current;
    const character = characterRef.current;
    if (!track || !canvas || !frontBox || !character) {
      return;
    }
    const spiral = createSpiral({
      canvas,
      track,
      frontBox,
      middle: character,
      images: Array.from(frontBox.querySelectorAll('img')),
      // The sky climbs along
      onProgress: (progress) => {
        progressRef.current = progress;
      },
      onProjectChange: setFrontIndex,
      // The same page as the first link under the words
      onOpen: (index) => {
        const { liveUrl, codeUrl } = projects[index];
        window.location.assign(liveUrl ?? codeUrl);
      },
      onVisibleChange: setHasSpiral,
    });
    spiralRef.current = spiral;
    return () => {
      spiralRef.current = null;
      spiral.destroy();
    };
  }, [characterRef, progressRef]);

  const goTo = (index: number) => {
    if (index >= 0 && index < projects.length) {
      spiralRef.current?.goTo(index);
    }
  };

  return (
    <section id="projects" ref={sectionRef} className="projects-track" style={TRACK_STYLE}>
      <div ref={stageRef} className="projects-stage">
        <h2 className="projects-heading">Projects</h2>

        <div className="projects-view">
          <canvas ref={canvasRef} aria-hidden="true" className="projects-canvas" />
          <div className="projects-place">
            <FloatingCharacter ref={characterRef} />
            {/* The front card stands exactly here. The pictures show until the spiral covers them,
                and give the spiral its cards. */}
            <div ref={frontBoxRef} className="projects-front" data-covered={hasSpiral}>
              {projects.map((project, index) => (
                <picture key={project.title} data-front={index === frontIndex}>
                  <source type="image/avif" srcSet={project.imageSources} sizes={IMAGE_SIZES} />
                  <img
                    src={project.image}
                    alt={index === frontIndex ? project.imageAlt : ''}
                    loading="lazy"
                    decoding="async"
                    className={
                      project.isChart ? 'bg-white object-contain' : 'object-cover object-left-top'
                    }
                  />
                </picture>
              ))}
            </div>
          </div>
        </div>

        <div className="projects-text">
          <TiltPanel>
            <div className="grid">
              {projects.map((project, index) => (
                <ProjectDetails
                  key={project.title}
                  project={project}
                  isInFront={index === frontIndex}
                />
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2 md:mt-6">
              {/* They point the way the page scrolls, because scrolling turns the spiral too */}
              <button
                type="button"
                aria-label="Previous project"
                aria-disabled={frontIndex === 0}
                onClick={() => {
                  goTo(frontIndex - 1);
                }}
                className={ARROW_BUTTON_CLASS}
              >
                <ChevronUp size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next project"
                aria-disabled={frontIndex === projects.length - 1}
                onClick={() => {
                  goTo(frontIndex + 1);
                }}
                className={ARROW_BUTTON_CLASS}
              >
                <ChevronDown size={20} aria-hidden="true" />
              </button>
              <p className="ml-2 text-sm text-ink-soft tabular-nums">
                {frontIndex + 1} of {projects.length}
              </p>
              <p aria-live="polite" className="sr-only">
                {projects[frontIndex].title}
              </p>
            </div>
          </TiltPanel>
        </div>
      </div>
    </section>
  );
}
