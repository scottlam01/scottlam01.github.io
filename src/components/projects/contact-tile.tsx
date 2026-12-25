import type { ReactNode } from 'react';
import { profile } from '../../content/site';
import { ExternalLink } from '../ui/external-link';
import { Tile } from './tile';

// A soft purple light in the top right corner, fading into the card's own color
const PURPLE_GLOW = 'bg-radial-[circle_at_top_right] from-purple/25 to-transparent to-75%';

// The links sit under the text on phones, and beside it from medium screens up
const LAYOUT_CLASS = 'justify-between gap-10 p-6 md:flex-row md:items-center';

export interface ContactTileProps {
  className: string;
}

/** The invitation to get in touch, with links to LinkedIn and GitHub. */
export function ContactTile({ className }: ContactTileProps): ReactNode {
  return (
    <Tile className={`${LAYOUT_CLASS} ${PURPLE_GLOW} ${className}`}>
      <h3 className="text-2xl leading-snug font-medium">
        Have something worth building? Let’s talk
      </h3>
      <div className="grid gap-1 md:flex md:gap-6">
        <ExternalLink href={profile.linkedin}>LinkedIn</ExternalLink>
        <ExternalLink href={profile.github}>GitHub</ExternalLink>
      </div>
    </Tile>
  );
}
