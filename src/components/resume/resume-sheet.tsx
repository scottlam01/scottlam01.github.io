import type { ReactNode } from 'react';
import type { ResumeEntry } from '../../content/resume';
import { RESUME_EMAIL, resumeSections, resumeSkills } from '../../content/resume';
import { profile } from '../../content/site';

/** The words of the resume. They are real text, so they are easy to read on a phone. */
export function ResumeSheet(): ReactNode {
  return (
    <article className="resume-sheet">
      <header className="text-center">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{profile.name}</h1>
        <p className="mt-1 flex flex-wrap justify-center gap-x-6">
          <a
            href={`mailto:${RESUME_EMAIL}`}
            className="text-link inline-flex min-h-11 items-center justify-center max-sm:basis-full"
          >
            {RESUME_EMAIL}
          </a>
          <a href={profile.linkedin} className="text-link inline-flex min-h-11 items-center">
            LinkedIn
          </a>
          <a href={profile.github} className="text-link inline-flex min-h-11 items-center">
            GitHub
          </a>
        </p>
      </header>

      {resumeSections.map(({ heading, entries }) => (
        <section key={heading}>
          <h2>{heading}</h2>
          <div className="grid gap-6">
            {entries.map((entry) => (
              <Entry key={entry.title} entry={entry} />
            ))}
          </div>
        </section>
      ))}

      <section>
        <h2>Technical Skills</h2>
        <dl className="grid gap-2">
          {resumeSkills.map(({ group, items }) => (
            <div key={group}>
              <dt className="inline font-semibold">{group}: </dt>
              <dd className="inline">{items}</dd>
            </div>
          ))}
        </dl>
      </section>
    </article>
  );
}

function Entry({ entry }: { entry: ResumeEntry }): ReactNode {
  const { title, detail, dates, place, points, url, detailUrl } = entry;
  return (
    <div>
      {/* The dates are on the right, or under the title on a phone */}
      <div className="flex flex-col gap-x-6 sm:flex-row sm:justify-between">
        <div>
          <h3 className="text-lg font-semibold">
            {url ? <EntryLink href={url}>{title}</EntryLink> : title}
          </h3>
          <p>{detailUrl ? <EntryLink href={detailUrl}>{detail}</EntryLink> : detail}</p>
        </div>
        <div className="flex flex-wrap gap-x-4 text-ink-soft sm:block sm:shrink-0 sm:text-right">
          <p className="sm:leading-7">{dates}</p>
          {place && <p>{place}</p>}
        </div>
      </div>
      {points && (
        <ul className="mt-2 grid list-disc gap-1.5 pl-5">
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Easy to tap, without more room between the lines. */
function EntryLink({ href, children }: { href: string; children: ReactNode }): ReactNode {
  return (
    <a href={href} className="text-link -my-2.5 inline-flex min-h-11 items-center">
      {children}
    </a>
  );
}
