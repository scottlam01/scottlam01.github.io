import type { ReactNode } from 'react';

/**
 * The main links, laid over the top of the hero.
 * globals.css finds it by data-site-header and fades it in when the intro is done.
 */
export function SiteHeader(): ReactNode {
  return (
    <header
      data-site-header
      className={
        'absolute inset-x-0 top-0 z-10 flex h-16 items-center justify-end px-5 md:px-8'
      }
    >
      {/* Each link is at least 44px in both directions, so it is easy to tap on a phone */}
      <nav aria-label="Main" className="flex gap-4">
        <a href="#about" className="text-link inline-flex h-11 min-w-11 items-center justify-center">
          About
        </a>
        <a href="#projects" className="text-link inline-flex h-11 min-w-11 items-center justify-center">
          Projects
        </a>
        <a href="#skills" className="text-link inline-flex h-11 min-w-11 items-center justify-center">
          Skills
        </a>
        <a href="#contact" className="text-link inline-flex h-11 min-w-11 items-center justify-center">
          Contact
        </a>
      </nav>
    </header>
  );
}
