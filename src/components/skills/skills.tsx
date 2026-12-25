import type { ReactNode } from 'react';
import { skills } from '../../content/site';
import { SkillIcon } from '../ui/skill-icon';

// The last group takes the whole width, with a line above it
const LAST_GROUP_CLASS =
  'sm:last:col-span-full sm:last:border-t sm:last:border-line sm:last:pt-8';

/** The languages and tools I work with, in groups. */
export function Skills(): ReactNode {
  return (
    <section
      id="skills"
      className="skills-over-sky mx-auto max-w-[1440px] scroll-mt-4 px-5 py-16 md:px-8 md:py-24"
    >
      <h2 className="text-[32px] leading-tight font-medium tracking-[-0.02em] md:text-[44px]">
        What I work with
      </h2>
      {/* A list of terms: the group name, then what is in it */}
      <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 md:mt-10 lg:grid-cols-4">
        {skills.map(({ group, items }) => (
          <div key={group} className={LAST_GROUP_CLASS}>
            <dt className="text-sm text-ink-soft">{group}</dt>
            <dd className="mt-3">
              <ul className="flex flex-wrap gap-x-5 gap-y-2.5">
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
    </section>
  );
}
