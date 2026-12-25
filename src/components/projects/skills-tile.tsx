import type { ReactNode } from 'react';
import { skills } from '../../content/site';
import { SkillIcon } from '../ui/skill-icon';
import { Tile } from './tile';

export interface SkillsTileProps {
  className: string;
}

/** The languages and tools I work with, in groups. The last group takes the whole width. */
export function SkillsTile({ className }: SkillsTileProps): ReactNode {
  return (
    <Tile className={`p-6 ${className}`}>
      <h3 id="skills" className="scroll-mt-20 text-xl font-medium">
        What I work with
      </h3>
      {/* A list of terms: the group name, then what is in it */}
      <dl className="mt-5 grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {skills.map(({ group, items }) => (
          <div key={group} className="sm:last:col-span-full">
            <dt className="text-sm text-ink-soft">{group}</dt>
            <dd className="mt-2">
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {items.split(', ').map((skill) => (
                  <li key={skill} className="flex items-center gap-2">
                    <SkillIcon skill={skill} />
                    {skill}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        ))}
      </dl>
    </Tile>
  );
}
