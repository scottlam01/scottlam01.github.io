import type { ReactNode } from 'react';

interface TileProps {
  className: string;
  children: ReactNode;
}

/** The card every tile in the projects grid sits in. */
const Tile = ({ className, children }: TileProps) => {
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
};

export default Tile;
