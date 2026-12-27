import type { ReactNode } from 'react';
import { ArrowLeft, Download } from 'lucide-react';
import { HOME_SECTIONS, RESUME_FILE } from '../../content/resume';
import { profile } from '../../content/site';
import { IdleCharacter } from '../ui/idle-character';

const ICON_SIZE = 18;

const HOME_LINK_CLASS = 'text-link inline-flex min-h-11 w-fit items-center gap-2 whitespace-nowrap';

/**
 * The way from the resume into the site, and the PDF. It stays in view while the resume scrolls.
 * Its links load the home page anew, because the intro and the scenes there start with the page.
 */
export function ResumePanel(): ReactNode {
  return (
    <aside className="resume-panel">
      <div className="wide-only text-center">
        {/* His drawing has more room on the right, so this puts him in the middle */}
        <IdleCharacter className="mx-auto mb-0! w-fit translate-x-1" />
        <p className="mt-3 font-pixel text-5xl leading-none text-gold">{profile.name}</p>
        <p className="mt-1">{profile.role}</p>
      </div>
      <a href={RESUME_FILE} download className="gold-button gap-2 max-[360px]:px-3!">
        <Download size={ICON_SIZE} aria-hidden="true" />
        Download PDF
      </a>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className={HOME_LINK_CLASS}>
        <ArrowLeft size={ICON_SIZE} aria-hidden="true" />
        Back to home
      </a>
      <nav aria-label="Main" className="wide-only border-t border-white/20 pt-2">
        {HOME_SECTIONS.map(({ name, href }) => (
          <a key={name} href={href} className="text-link flex min-h-11 w-fit items-center">
            {name}
          </a>
        ))}
      </nav>
    </aside>
  );
}
