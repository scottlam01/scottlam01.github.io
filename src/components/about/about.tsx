import type { ReactNode } from 'react';
import { profile, quickFacts } from '../../content/site';
import { ExternalLink } from '../ui/external-link';
import { IdBadge } from './id-badge';

// The badge can be dragged over the text, so on large screens its box covers the whole section
const BADGE_CLASS =
  'relative z-10 h-[520px] -mx-5 md:-mx-8 md:h-[680px] lg:col-span-full lg:row-start-1';
const HEADING_CLASS =
  'text-[32px] leading-tight font-medium tracking-[-0.02em] md:text-[44px]';

/** The section about Scott: a summary, the ID badge and the quick facts. */
export function About(): ReactNode {
  return (
    // One column on phones and upright tablets, three from large screens up
    <section
      id="about"
      className={
        'mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)] overflow-x-clip px-5 pt-16 ' +
        'md:px-8 lg:grid-cols-[minmax(0,1fr)_360px_minmax(0,1fr)] lg:gap-x-10 lg:pt-0'
      }
    >
      <div className="lg:col-start-1 lg:row-start-1 lg:pt-44">
        <h2 className={HEADING_CLASS}>About me</h2>
        <p className="mt-5 max-w-[42ch] text-lg leading-[1.6] text-ink-soft">{profile.summary}</p>
        <div className="mt-6 flex gap-6">
          <ExternalLink href={profile.github}>GitHub</ExternalLink>
          <ExternalLink href={profile.linkedin}>LinkedIn</ExternalLink>
        </div>
      </div>

      <IdBadge className={BADGE_CLASS} />

      <div className="lg:col-start-3 lg:row-start-1 lg:pt-44">
        <h2 className={HEADING_CLASS}>Quick facts</h2>
        <dl className="mt-3">
          {quickFacts.map(({ label, value }) => (
            <div key={label} className="border-b border-line py-4">
              <dt className="text-sm text-ink-soft">{label}</dt>
              <dd className="mt-1 text-lg">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
