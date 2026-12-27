import gsap from 'gsap';
import { getHeightAtPageEnd } from './page-end';

// The skills set off when their place in the letter is this far down the window, as a part of its
// height, and the last one is there at the second number
const SET_OFF_HEIGHT = 1.2;
const ARRIVAL_HEIGHT = 0.62;

// On tall windows the page ends before that, so they are there this much earlier than its end
const END_ROOM = 0.02;

// Each skill waits for this part of a flight after the one before it. Many skills wait less.
const GAP = 0.12;
const MOST_GAPS = 0.8;

// More skills than this don't fly. The rest are in the letter right away.
const MOST_SKILLS = 12;

// They follow the scroll softly, and take at least this many seconds for the whole way
const FOLLOW_SPEED = 10;
const SHORTEST_FLIGHT = 0.7;
const NEAR = 0.002;

// Skills that already scrolled out of the window start this many CSS pixels outside of it
const OUTSIDE = 48;

// The way bends to the side by this part of its height
const BEND = 0.22;

interface FlyingSkill {
  name: string;
  /** Its place in the letter. */
  landing: HTMLElement;
  copy: HTMLElement;
  /** How far it is, from 0 on its button to 1 in the letter. */
  place: number;
}

/** The flight of the picked skills into the letter. */
export interface SkillFlight {
  /** Call it after the skills in the letter changed. */
  update(): void;
  destroy(): void;
}

/**
 * Lets a copy of each picked skill fly from its button to its place in the letter. The scroll
 * carries them, one after the other, so they also fly back.
 *
 * @param layer Covers the window and holds the copies.
 */
export function createSkillFlight(layer: HTMLElement): SkillFlight {
  const listening = new AbortController();
  let skills: FlyingSkill[] = [];
  // The places of the skills that don't fly
  let resting: HTMLElement[] = [];
  let isRunning = false;

  // How far the scroll wants this skill to be
  function getGoal(index: number): number {
    const { top } = skills[0].landing.getBoundingClientRect();
    const height = top / window.innerHeight;
    const arrival = Math.max(ARRIVAL_HEIGHT, getHeightAtPageEnd(top) + END_ROOM);
    const way = 1 - (height - arrival) / (SET_OFF_HEIGHT - ARRIVAL_HEIGHT);
    const waits = Math.min(MOST_GAPS, GAP * (skills.length - 1));
    const wait = skills.length > 1 ? (waits * index) / (skills.length - 1) : 0;
    return gsap.utils.clamp(0, 1, way * (1 + waits) - wait);
  }

  function update() {
    // Keep the ones that are still picked, and add the new ones
    const form = layer.parentElement;
    const landings = Array.from(
      form?.querySelectorAll<HTMLElement>('[data-landing-skill]') ?? [],
    );
    const next = landings
      .slice(0, MOST_SKILLS)
      .map((landing) => {
        const name = landing.dataset.landingSkill ?? '';
        return skills.find((skill) => skill.landing === landing) ?? createSkill(name, landing);
      });
    for (const { copy } of skills.filter((skill) => !next.includes(skill))) {
      copy.remove();
    }
    skills = next;
    resting = landings.slice(MOST_SKILLS);
    start();
  }

  function createSkill(name: string, landing: HTMLElement): FlyingSkill {
    const copy = document.createElement('div');
    copy.append(landing.children[0].cloneNode(true));
    // While the letter is on its way, nobody sees the form, so the skill is just there. It also
    // stays there when it moves up from the skills that don't fly.
    const isThere = !landing.offsetParent || resting.includes(landing);
    const place = isThere ? 1 : 0;
    landing.dataset.away = String(place < 1);
    return { name, landing, copy, place };
  }

  function start() {
    if (!isRunning && skills.some(({ place }, index) => getGoal(index) !== place)) {
      isRunning = true;
      gsap.ticker.add(tick);
    }
  }

  function stop() {
    isRunning = false;
    gsap.ticker.remove(tick);
  }

  function tick(_time: number, deltaTimeMs: number) {
    const seconds = deltaTimeMs / 1000;
    const fastest = seconds / SHORTEST_FLIGHT;
    const follow = 1 - Math.exp(-FOLLOW_SPEED * seconds);

    // Measure everything first, so the browser only lays out the page once
    const steps = skills.map((skill, index) => {
      const goal = getGoal(index);
      const way = goal - skill.place;
      const step = gsap.utils.clamp(-fastest, fastest, way * follow);
      return {
        skill,
        place: Math.abs(way) < NEAR ? goal : skill.place + step,
        from: document.querySelector(`[data-skill="${CSS.escape(skill.name)}"]`),
        to: skill.landing.getBoundingClientRect(),
      };
    });
    const starts = steps.map(({ from }) => from?.getBoundingClientRect());
    steps.forEach(({ skill, place, to }, index) => {
      skill.place = place;
      move(skill, starts[index] ?? to, to);
    });
    if (skills.every(({ place }, index) => place === getGoal(index))) {
      stop();
    }
  }

  function move({ place, landing, copy }: FlyingSkill, from: DOMRect, to: DOMRect) {
    landing.dataset.away = String(place < 1);
    if (place === 0 || place === 1) {
      copy.remove();
      return;
    }
    const startY = gsap.utils.clamp(-OUTSIDE, window.innerHeight + OUTSIDE, from.top);
    const eased = place * place * (3 - 2 * place);
    const bend = Math.sin(eased * Math.PI) * (to.top - startY) * BEND;
    const x = from.left + (to.left - from.left) * eased + bend;
    const y = startY + (to.top - startY) * eased;
    copy.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    if (!copy.isConnected) {
      layer.append(copy);
    }
  }

  window.addEventListener('scroll', start, { signal: listening.signal, passive: true });
  window.addEventListener('resize', start, { signal: listening.signal });
  update();

  return {
    update,
    destroy() {
      listening.abort();
      stop();
      for (const { copy, landing } of skills) {
        copy.remove();
        delete landing.dataset.away;
      }
    },
  };
}
