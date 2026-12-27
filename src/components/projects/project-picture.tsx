import type { ReactNode } from 'react';
import type { Project } from '../../content/site';

export interface ProjectPictureProps {
  project: Project;
  /** Empty when screen readers should skip the picture. */
  alt: string;
  /** How wide it shows, so that the browser picks a file that fits. */
  sizes: string;
  /** True for the one that shows in front of the others. */
  isInFront?: boolean;
}

/** The screenshot of a project. */
export function ProjectPicture({ project, alt, sizes, isInFront }: ProjectPictureProps): ReactNode {
  return (
    <picture data-front={isInFront}>
      <source type="image/avif" srcSet={project.imageSources} sizes={sizes} />
      <img
        src={project.image}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={project.isChart ? 'bg-white object-contain' : 'object-cover object-left-top'}
      />
    </picture>
  );
}
