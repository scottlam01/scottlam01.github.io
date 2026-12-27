import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { ResumePanel } from '../../components/resume/resume-panel';
import { ResumeSheet } from '../../components/resume/resume-sheet';
import { QuietSky } from '../../components/sky/quiet-sky';
import { HOME_SECTIONS } from '../../content/resume';
import { profile } from '../../content/site';

const title = `Résumé of ${profile.name}`;

/** The title and description for browser tabs, search results and shared links. */
export const metadata: Metadata = {
  title,
  description: profile.intro,
  openGraph: {
    type: 'website',
    url: '/resume',
    title,
    description: profile.intro,
    images: '/opengraph-image.jpg',
  },
};

/** The resume, to read here or to download as a PDF. */
export default function Resume(): ReactNode {
  return (
    <main className="resume-page">
      <QuietSky />
      <ResumePanel />
      <ResumeSheet />
      <nav aria-label="More on the site" className="resume-more">
        {HOME_SECTIONS.map(({ name, href }) => (
          <a key={name} href={href} className="text-link inline-flex min-h-11 items-center">
            {name}
          </a>
        ))}
      </nav>
    </main>
  );
}
