import type { RefObject } from 'react';
import { ArrowDown } from 'lucide-react';
import { profile } from '../../content/site';

const HEADLINE_WORDS = profile.headline.split(' ');

const CONTAINER_CLASS =
  'hero-text relative mx-auto w-full max-w-[1440px] px-5 pt-20 md:px-8 md:pt-[max(13svh,96px)]';
const HEADLINE_CLASS =
  'hero-headline max-w-[15ch] text-[40px] leading-[1.04] font-medium tracking-[-0.03em] ' +
  'outline-none md:max-w-[12ch] md:text-[clamp(44px,5vw,76px)]';
const INTRO_CLASS =
  'mt-5 max-w-[40ch] leading-[1.6] text-ink-soft md:mt-6 md:max-w-[26ch] md:text-lg ' +
  'md:leading-[1.6]';
const PROJECTS_LINK_CLASS =
  'inline-flex h-11 items-center gap-2 rounded-[10px] bg-gold px-5 font-medium text-on-gold ' +
  'transition-colors hover:bg-gold-300 active:bg-gold-500';

interface HeroTextProps {
  headlineRef: RefObject<HTMLHeadingElement | null>;
  detailsRef: RefObject<HTMLDivElement | null>;
}

/** The headline, the short introduction and the two links. */
const HeroText = ({ headlineRef, detailsRef }: HeroTextProps) => (
  <div data-hero-text className={CONTAINER_CLASS}>
    {/* The words fall one by one, so screen readers get the whole headline from the label.
        It can take focus because focus moves here when the intro ends. */}
    <h1
      ref={headlineRef}
      tabIndex={-1}
      aria-label={profile.headline}
      data-hero-headline
      className={HEADLINE_CLASS}
    >
      {HEADLINE_WORDS.map((word, i) => (
        <span key={i} aria-hidden="true">
          <span data-word className="hero-word inline-block">
            {word}
          </span>{' '}
        </span>
      ))}
    </h1>

    {/* These fade in when the lights come up */}
    <div ref={detailsRef} className="hero-details">
      <p className={INTRO_CLASS}>{profile.intro}</p>
      <div className="mt-6 flex items-center gap-5 md:mt-8">
        <a href="#projects" className={PROJECTS_LINK_CLASS}>
          See projects
          <ArrowDown size={18} strokeWidth={1.5} aria-hidden="true" />
        </a>
        <a href={profile.linkedin} className="text-link inline-flex h-11 items-center">
          LinkedIn
        </a>
      </div>
    </div>
  </div>
);

export default HeroText;
