import type { ReactNode } from 'react';
import type { Project } from '../../content/site';
import { ExternalLink } from '../ui/external-link';
import { Tile } from './tile';

// About how wide a screenshot is on the page, so that the browser can pick a file
const IMAGE_SIZES = '(min-width: 768px) 912px, calc(100vw - 40px)';

export interface ProjectTileProps {
  project: Project;
  className: string;
  imageClassName: string;
}

/** One project: its screenshot, what it does, and links to the live site and the code. */
export function ProjectTile({ project, className, imageClassName }: ProjectTileProps): ReactNode {
  return (
    <Tile className={className}>
      {/* The screenshot fills this box, and imageClassName sets the box's shape */}
      <div className={`relative overflow-hidden bg-black ${imageClassName}`}>
        <picture>
          <source type="image/avif" srcSet={project.imageSources} sizes={IMAGE_SIZES} />
          <img
            src={project.image}
            alt={project.imageAlt}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover object-top"
          />
        </picture>
      </div>
      <div className="px-6 pt-6 pb-4.5">
        <h3 className="text-xl font-medium">{project.title}</h3>
        <p className="mt-2 max-w-[56ch] leading-relaxed text-ink-soft">{project.summary}</p>
        <div className="mt-2.5 flex gap-5">
          {/* Not every project has a live site */}
          {project.liveUrl && <ExternalLink href={project.liveUrl}>Live site</ExternalLink>}
          <ExternalLink href={project.codeUrl}>Code</ExternalLink>
        </div>
      </div>
    </Tile>
  );
}
