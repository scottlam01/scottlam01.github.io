import type { ReactNode } from 'react';
import type { Project } from '../../content/site';
import { ExternalLink } from '../ui/external-link';
import { SkillIcon } from '../ui/skill-icon';

export interface ProjectDetailsProps {
  project: Project;
  isInFront: boolean;
}

/** What a project does, with links to the live site and the code. Only the one in front shows. */
export function ProjectDetails({ project, isInFront }: ProjectDetailsProps): ReactNode {
  return (
    // All of them share one grid cell, so nothing moves when another project comes to the front
    <article inert={!isInFront} data-front={isInFront} className="project-details">
      <ProjectWords project={project} />
    </article>
  );
}

/** The title, the summary, the skills and the links of a project. */
export function ProjectWords({ project }: { project: Project }): ReactNode {
  return (
    <>
      <h3 className="text-xl font-medium md:text-[28px] md:leading-tight">{project.title}</h3>
      <p className="mt-2 max-w-[46ch] leading-normal text-ink-soft md:mt-3 md:leading-relaxed">
        {project.summary}
      </p>
      <ul
        aria-label="Built with"
        className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm md:mt-4 md:gap-y-2 lg:text-base"
      >
        {project.skills.map((skill) => (
          <li key={skill} className="flex items-center gap-1.5">
            <SkillIcon skill={skill} />
            {skill}
          </li>
        ))}
      </ul>
      <div className="mt-1 flex gap-5 md:mt-3">
        {/* Not every project has a live site */}
        {project.liveUrl && <ExternalLink href={project.liveUrl}>Live site</ExternalLink>}
        <ExternalLink href={project.codeUrl}>{project.codeLabel ?? 'Code'}</ExternalLink>
      </div>
    </>
  );
}
