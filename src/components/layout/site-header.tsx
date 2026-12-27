'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { profile } from '../../content/site';

const LINKS = [
  { name: 'About', href: '#about' },
  { name: 'Projects', href: '#projects' },
  { name: 'Skills', href: '#skills' },
  { name: 'Résumé', href: '/resume' },
  { name: 'Contact', href: '#contact' },
];

// A section is the current one when its top is above this part of the window's height
const READING_HEIGHT = 0.4;

// Near the top of the page the menu always shows, counted in CSS pixels
const TOP_ROOM = 80;

// The page has to move up by this many CSS pixels before the menu comes back
const WAY_UP = 12;

// After a click on a link, the page counts as arrived when it rests this many milliseconds
const REST_TIME = 200;

// It gets this many milliseconds to start moving after the click
const START_TIME = 600;

// The links in the menu that carry the page to a section, but not the one to the top
const SECTION_LINK = '.site-header a[href^="#"]:not([href="#top"])';

// These keys take the page away from where a link carries it
const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'End', 'Home', 'PageDown', 'PageUp', ' ']);

const NAME_CLASS =
  'mr-auto hidden h-11 items-center font-semibold text-gold hover:text-gold-200 sm:flex lg:text-lg';
const NAV_CLASS =
  'flex gap-2 text-sm min-[400px]:gap-3 sm:gap-4 sm:text-base lg:text-lg lg:font-medium';

/**
 * The main menu. It goes away while the page moves down, comes back when it moves up, and shows
 * which section the visitor is in. globals.css finds it by data-site-header, and shows it when the
 * intro is done.
 */
export function SiteHeader(): ReactNode {
  const [isAway, setIsAway] = useState(false);
  const [current, setCurrent] = useState('');

  useEffect(() => {
    const listening = new AbortController();
    const { signal } = listening;
    // The highest place since the page last moved down
    let turn = window.scrollY;
    // A link from another page counts as moving down, because it goes right to a heading
    let last = window.location.hash.length > 1 ? 0 : window.scrollY;
    // While a link carries the page somewhere, the menu stays away, or it would cover the heading
    let isTraveling = false;
    let restTimer = 0;

    // The link's way ends when the page rests, or earlier when the visitor scrolls
    const arrive = () => {
      if (isTraveling) {
        isTraveling = false;
        clearTimeout(restTimer);
        update();
      }
    };

    const update = () => {
      // Phones let the page swing past its ends
      const end = document.documentElement.scrollHeight - window.innerHeight;
      const place = Math.min(Math.max(window.scrollY, 0), end);
      const isDown = place > last;
      last = place;

      if (isTraveling) {
        turn = place;
        clearTimeout(restTimer);
        restTimer = window.setTimeout(arrive, REST_TIME);
      } else if (place < TOP_ROOM) {
        turn = place;
        setIsAway(false);
      } else if (isDown) {
        turn = place;
        setIsAway(true);
      } else if (turn - place > WAY_UP) {
        setIsAway(false);
      }

      const reading = window.innerHeight * READING_HEIGHT;
      const section = LINKS.findLast(({ href }) => {
        const element = href.startsWith('#') ? document.querySelector(href) : null;
        return element !== null && element.getBoundingClientRect().top <= reading;
      });
      setCurrent(section?.href ?? '');
    };

    const travel = (event: MouseEvent) => {
      const { target, ctrlKey, metaKey, shiftKey, altKey } = event;
      const isLink = target instanceof Element && target.closest(SECTION_LINK) !== null;
      // With one of these keys the link opens somewhere else
      if (!isLink || ctrlKey || metaKey || shiftKey || altKey) {
        return;
      }
      isTraveling = true;
      setIsAway(true);
      // The page may already be there, and then it never moves
      clearTimeout(restTimer);
      restTimer = window.setTimeout(arrive, START_TIME);
    };

    update();
    window.addEventListener('click', travel, { signal });
    window.addEventListener('scroll', update, { signal, passive: true });
    window.addEventListener('resize', update, { signal });
    window.addEventListener('wheel', arrive, { signal, passive: true });
    window.addEventListener('touchmove', arrive, { signal, passive: true });
    window.addEventListener(
      'keydown',
      ({ key }) => {
        if (SCROLL_KEYS.has(key)) {
          arrive();
        }
      },
      { signal },
    );
    window.addEventListener(
      'pointerdown',
      ({ target }) => {
        // Only the scrollbar belongs to the page itself
        if (target === document.documentElement) {
          arrive();
        }
      },
      { signal },
    );
    return () => {
      listening.abort();
      clearTimeout(restTimer);
    };
  }, []);

  return (
    <header data-site-header data-away={isAway} className="site-header">
      {/* Only shows for people who use the keyboard */}
      <a href="#about" className="skip-link">
        Skip to content
      </a>
      {/* On the first screen his name is already there, in big letters */}
      {current && (
        <a href="#top" className={NAME_CLASS}>
          {profile.name}
        </a>
      )}
      {/* Each link is at least 44px in both directions, so it is easy to tap on a phone */}
      <nav aria-label="Main" className={NAV_CLASS}>
        {LINKS.map(({ name, href }) => (
          <a
            key={name}
            href={href}
            aria-current={href === current ? 'true' : undefined}
            className="text-link menu-link"
          >
            {name}
          </a>
        ))}
      </nav>
    </header>
  );
}
