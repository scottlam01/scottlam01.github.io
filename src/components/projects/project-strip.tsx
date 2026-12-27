'use client';

import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { projects } from '../../content/site';
import { ProjectArrows } from './project-arrows';
import { ProjectWords } from './project-details';
import { ProjectPicture } from './project-picture';

const IMAGE_SIZES = '(min-width: 600px) 520px, 88vw';

export interface ProjectStripProps {
  /** Hears how far the cards are, from 0 at the first one to 1 at the last. */
  onProgress: (progress: number) => void;
}

/** The projects on phones and tablets: cards in a row, to swipe or to turn with the arrows. */
export function ProjectStrip({ onProgress }: ProjectStripProps): ReactNode {
  const cardsRef = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  // Where an arrow sent the cards, until they arrive. A second quick click goes on from there.
  const goalRef = useRef<number | null>(null);
  const lastProject = projects.length - 1;

  const handleScroll = () => {
    if (!cardsRef.current) {
      return;
    }
    const { scrollLeft, scrollWidth, clientWidth } = cardsRef.current;
    const way = scrollLeft / Math.max(1, scrollWidth - clientWidth);
    const progress = Math.min(1, Math.max(0, way));
    onProgress(progress);
    setIndex(Math.round(progress * lastProject));
    if (goalRef.current !== null && Math.abs(progress * lastProject - goalRef.current) < 0.02) {
      goalRef.current = null;
    }
  };

  const forgetGoal = () => {
    goalRef.current = null;
  };

  const handleArrow = (next: number) => {
    goTo((goalRef.current ?? index) + next - index);
  };

  const goTo = (goal: number) => {
    const cards = cardsRef.current;
    if (cards && goal >= 0 && goal <= lastProject) {
      goalRef.current = goal;
      const way = cards.scrollWidth - cards.clientWidth;
      cards.scrollTo({ left: (way * goal) / lastProject, behavior: 'smooth' });
    }
  };

  return (
    <div className="project-strip">
      <ul
        ref={cardsRef}
        onScroll={handleScroll}
        onTouchStart={forgetGoal}
        onWheel={forgetGoal}
        aria-label="Projects"
        className="project-cards"
      >
        {projects.map((project) => (
          <li key={project.title} className="project-card">
            <ProjectPicture project={project} alt={project.imageAlt} sizes={IMAGE_SIZES} />
            <article className="p-4 pt-3">
              <ProjectWords project={project} />
            </article>
          </li>
        ))}
      </ul>
      <div className="mt-4 px-5">
        <ProjectArrows
          index={index}
          onChange={handleArrow}
          previousIcon={ChevronLeft}
          nextIcon={ChevronRight}
        />
      </div>
    </div>
  );
}
