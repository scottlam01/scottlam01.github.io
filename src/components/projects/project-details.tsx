import type { ReactNode } from 'react';
import type { Project } from '../../content/site';
import { ExternalLink } from '../ui/external-link';

export interface ProjectDetailsProps {
  project: Project;
  isInFront: boolean;
}

/** What a project does, with links to the live site and the code. Only the one in front shows. */
export function ProjectDetails({ project, isInFront }: ProjectDetailsProps): ReactNode {
  return (
    // All of them share one grid cell, so nothing moves when another project comes to the front
    <article inert={!isInFront} data-front={isInFront} className="project-details">
      <h3 className="text-xl font-medium md:text-[28px] md:leading-tight">{project.title}</h3>
      <p className="mt-2 max-w-[46ch] leading-normal text-ink-soft md:mt-3 md:leading-relaxed">
        {project.summary}
      </p>
      <div className="mt-1 flex gap-5 md:mt-3">
        {/* Not every project has a live site */}
        {project.liveUrl && <ExternalLink href={project.liveUrl}>Live site</ExternalLink>}
        <ExternalLink href={project.codeUrl}>Code</ExternalLink>
      </div>
    </article>
  );
}
