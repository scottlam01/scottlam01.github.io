import type { ReactNode } from 'react';
import { About } from '../components/about/about';
import { Hero } from '../components/hero/hero';
import { SiteHeader } from '../components/layout/site-header';
import { Projects } from '../components/projects/projects';

/** The home page, and the only page: the header over the hero, then About and the projects. */
export default function Home(): ReactNode {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <About />
        <Projects />
      </main>
    </>
  );
}
