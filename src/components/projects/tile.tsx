import type { ReactNode } from 'react';

export interface TileProps {
  className: string;
  children: ReactNode;
}

/** The card every tile in the projects grid sits in. */
export function Tile({ className, children }: TileProps): ReactNode {
  return (
    // The projects grid finds its tiles by data-tile when it moves them into place
    <article
      data-tile
      className={
        `flex flex-col overflow-hidden rounded-2xl border border-line bg-raised ${className}`
      }
    >
      {children}
    </article>
  );
}
