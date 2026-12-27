'use client';

import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { skills } from '../../content/site';
import { usePickedSkills } from '../contact/picked-skills';
import { IdleCharacter } from '../ui/idle-character';
import { SkillIcon } from '../ui/skill-icon';

const HEADING_CLASS =
  'text-[32px] leading-tight font-medium tracking-[-0.02em] outline-none md:text-[44px]';

// The last group takes the whole width, with a line above it
const LAST_GROUP_CLASS =
  'sm:last:col-span-full sm:last:border-t sm:last:border-line sm:last:pt-8';

const SKILL_CLASS =
  'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[10px] border px-3 ' +
  'transition-colors duration-160 border-line-strong bg-raised/80 hover:border-gold ' +
  'aria-pressed:border-gold aria-pressed:bg-gold-900 aria-pressed:text-gold-200';

// The bar stays at the bottom of the screen until the skills have scrolled by. Its room is always
// there, so that nothing moves when it shows up.
const BAR_CLASS =
  'sticky bottom-4 z-10 mx-auto mt-10 flex w-fit items-center gap-1 rounded-[14px] border ' +
  'border-gold-700 bg-raised p-2 pl-4 transition duration-200 data-[empty=true]:invisible ' +
  'data-[empty=true]:translate-y-2 data-[empty=true]:opacity-0 sm:gap-3 sm:pl-5';

/** The languages and tools I work with, in groups. Visitors can pick some for a letter to me. */
export function Skills(): ReactNode {
  const { picked, toggle, clear } = usePickedSkills();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const count = `${picked.length} picked`;

  // The bar is about to disappear, so move the focus to the start of the section
  const handleClear = () => {
    headingRef.current?.focus({ preventScroll: true });
    clear();
  };

  return (
    <section
      id="skills"
      className="mx-auto max-w-[1440px] px-5 pt-40 pb-16 md:px-8 md:pb-24"
    >
      {/* He stands on the right end of the glass, and flies to the letter from here */}
      <div className="glass relative">
        <IdleCharacter isTakeOff className="absolute right-4 bottom-full md:right-8" />
        <h2
          ref={headingRef}
          tabIndex={-1}
          className={HEADING_CLASS}
        >
          What I work with
        </h2>
        <p className="mt-3 max-w-[46ch] text-lg leading-normal text-ink-bright">
          Looking for some of these? Pick them, and your message to me starts itself.
        </p>

        {/* Only shows for people who use the keyboard, because there are many buttons ahead */}
        <a href="#contact" className="skip-link mt-1">
          Skip to the message
        </a>

        {/* A list of terms: the group name, then what is in it */}
        <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 md:mt-10 xl:grid-cols-4">
          {skills.map(({ group, items }) => (
            <div key={group} className={LAST_GROUP_CLASS}>
              <dt className="text-sm text-ink-bright">{group}</dt>
              <dd className="mt-3">
                <ul className="flex flex-wrap gap-2">
                  {items.split(', ').map((skill) => {
                    const isPicked = picked.includes(skill);
                    return (
                      <li key={skill}>
                        <button
                          type="button"
                          aria-pressed={isPicked}
                          data-skill={skill}
                          onClick={() => {
                            toggle(skill);
                          }}
                          className={SKILL_CLASS}
                        >
                          {/* The check is as wide as the icon, so the button keeps its size */}
                          {isPicked ? (
                            <Check size={16} strokeWidth={3} aria-hidden="true" />
                          ) : (
                            <SkillIcon skill={skill} />
                          )}
                          {skill}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <div data-empty={picked.length === 0} className={BAR_CLASS}>
        <p role="status" className="whitespace-nowrap">
          {count}
        </p>
        <button
          type="button"
          onClick={handleClear}
          className="text-link min-h-11 cursor-pointer px-2"
        >
          Clear
        </button>
        <a href="#contact" className="gold-button">
          Write to me
        </a>
      </div>
    </section>
  );
}
