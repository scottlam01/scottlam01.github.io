import type { ReactNode } from 'react';
import { About } from '../components/about/about';
import { Contact } from '../components/contact/contact';
import { PickedSkillsProvider } from '../components/contact/picked-skills';
import { Hero } from '../components/hero/hero';
import { SiteHeader } from '../components/layout/site-header';
import { Projects } from '../components/projects/projects';
import { Skills } from '../components/skills/skills';
import { SkyArea } from '../components/sky/sky-area';

/** The home page, and the only page: the header over the hero, then every section in order. */
export default function Home(): ReactNode {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        {/* The letter at the end starts with the skills that were picked above it */}
        <PickedSkillsProvider>
          <SkyArea>
            <About />
            <Projects />
            {/* One shade lies behind both, so no line shows between them */}
            <div className="dark-sky">
              <Skills />
              <Contact />
            </div>
          </SkyArea>
        </PickedSkillsProvider>
      </main>
    </>
  );
}
