import { profile } from '../../content/site';

/**
 * The name and main links, laid over the top of the hero.
 * globals.css finds it by data-site-header and fades it in when the intro is done.
 */
const SiteHeader = () => {
  return (
    <header
      data-site-header
      className={
        'absolute inset-x-0 top-0 z-10 mx-auto flex h-16 max-w-[1440px] ' +
        'items-center justify-between px-5 md:px-8'
      }
    >
      <span className="font-medium">{profile.name}</span>
      {/* Each link is 44px tall, so it is easy to tap on a phone */}
      <nav aria-label="Main" className="flex gap-5">
        <a href="#projects" className="text-link inline-flex h-11 items-center">
          Projects
        </a>
        <a href={profile.github} className="text-link inline-flex h-11 items-center">
          GitHub
        </a>
      </nav>
    </header>
  );
};

export default SiteHeader;
