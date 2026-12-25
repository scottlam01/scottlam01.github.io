import type { ReactNode } from 'react';
import { profile } from '../../content/site';
import { ExternalLink } from '../ui/external-link';

// A soft purple light in the top right corner, fading into the card's own color
const PURPLE_GLOW = 'bg-radial-[circle_at_top_right] from-purple/25 to-transparent to-75%';

// The links sit under the text on phones, and beside it from medium screens up
const CARD_CLASS =
  'flex flex-col justify-between gap-10 rounded-2xl border border-line bg-raised p-6 ' +
  'md:flex-row md:items-center';

/** The invitation to get in touch, with links to LinkedIn and GitHub. */
export function Contact(): ReactNode {
  return (
    <section id="contact" className="mx-auto max-w-[1440px] px-5 pb-16 md:px-8 md:pb-24">
      <div className={`${CARD_CLASS} ${PURPLE_GLOW}`}>
        <h2 className="text-2xl leading-snug font-medium">
          Have something worth building? Let’s talk
        </h2>
        <div className="grid gap-1 md:flex md:gap-6">
          <ExternalLink href={profile.linkedin}>LinkedIn</ExternalLink>
          <ExternalLink href={profile.github}>GitHub</ExternalLink>
        </div>
      </div>
    </section>
  );
}
