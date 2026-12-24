import type { ReactNode } from 'react';
import { skills } from '../../content/site';
import { Tile } from './tile';

export interface SkillsTileProps {
  className: string;
}

/** The languages and tools I work with, in groups. */
export function SkillsTile({ className }: SkillsTileProps): ReactNode {
  return (
    <Tile className={`p-6 ${className}`}>
      <h3 className="text-xl font-medium">What I work with</h3>
      {/* A list of terms: the group name, then what is in it */}
      <dl className="mt-5 grid gap-4">
        {skills.map(({ group, items }) => (
          <div key={group}>
            <dt className="text-sm text-ink-soft">{group}</dt>
            <dd className="mt-1">{items}</dd>
          </div>
        ))}
      </dl>
    </Tile>
  );
}
