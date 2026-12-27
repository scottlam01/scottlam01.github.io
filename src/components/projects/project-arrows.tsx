import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { projects } from '../../content/site';

const BUTTON_CLASS =
  'inline-flex size-11 cursor-pointer items-center justify-center rounded-[10px] border ' +
  'border-line-strong text-gold transition-colors duration-160 hover:bg-raised-2 ' +
  'hover:text-gold-200 aria-disabled:cursor-default aria-disabled:border-line ' +
  'aria-disabled:bg-transparent aria-disabled:text-ink-faint';

export interface ProjectArrowsProps {
  /** The project that shows now. The first one is 0. */
  index: number;
  onChange: (index: number) => void;
  /** They point the way that the projects move. */
  previousIcon: LucideIcon;
  nextIcon: LucideIcon;
}

/** Two buttons to go from project to project, and which one shows. */
export function ProjectArrows({
  index,
  onChange,
  previousIcon: PreviousIcon,
  nextIcon: NextIcon,
}: ProjectArrowsProps): ReactNode {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Previous project"
        aria-disabled={index === 0}
        onClick={() => {
          onChange(index - 1);
        }}
        className={BUTTON_CLASS}
      >
        <PreviousIcon size={20} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label="Next project"
        aria-disabled={index === projects.length - 1}
        onClick={() => {
          onChange(index + 1);
        }}
        className={BUTTON_CLASS}
      >
        <NextIcon size={20} aria-hidden="true" />
      </button>
      <p className="ml-2 text-sm text-ink-soft tabular-nums">
        {index + 1} of {projects.length}
      </p>
      <p aria-live="polite" className="sr-only">
        {projects[index].title}
      </p>
    </div>
  );
}
