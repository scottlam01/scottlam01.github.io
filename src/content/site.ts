const PROFILE_IMAGES = 'https://raw.githubusercontent.com/scottlam01/scottlam01/HEAD';

/** The words and links that describe the owner of the site. */
export interface Profile {
  name: string;
  role: string;
  /** The line under the role on the first screen. */
  focus: string;
  /** The text of the About section. */
  summary: string;
  /** The description for search results. */
  intro: string;
  github: string;
  linkedin: string;
}

/** Who the site is about, and where to find him. */
export const profile: Profile = {
  name: 'Scott Lam',
  role: 'Full-stack developer',
  focus: 'Web apps, data and interactive design',
  summary:
    'I’m a computer science graduate who builds things people actually need. ' +
    'I like solving real problems and making information easier to understand.',
  intro:
    'Full-stack developer and computer science graduate working with React, TypeScript, ' +
    'Python and PostgreSQL.',
  github: 'https://github.com/scottlam01',
  linkedin: 'https://www.linkedin.com/in/scott-lam-28b99a3b0',
};

/** A line in the quick facts of the About section. */
export interface QuickFact {
  label: string;
  value: string;
}

/** The quick facts, from top to bottom. */
export const quickFacts: QuickFact[] = [
  { label: 'Based in', value: 'Granite Bay, CA' },
  { label: 'Studied', value: 'Computer Science at CSUMB' },
  { label: 'Interned at', value: 'Voushify, Oct 2026' },
  { label: 'Interests', value: 'Full-stack apps, data, interactive design' },
];

/** A project on the site. */
export interface Project {
  title: string;
  summary: string;
  image: string;
  imageAlt: string;
  codeUrl: string;
  /** Left out when the project has no live site. */
  liveUrl?: string;
}

/** The projects in the grid, by name. */
export const projects: Record<'eagleView' | 'cores' | 'nextBigGame', Project> = {
  eagleView: {
    title: 'EagleView',
    summary:
      'Compares job demand, salary and cost of living by location, so you can see where your ' +
      'skills may have the most opportunity.',
    image: `${PROFILE_IMAGES}/eagleview.PNG`,
    imageAlt: 'EagleView dashboard with a ranked list of metros and a salary and demand chart',
    codeUrl: 'https://github.com/scottlam01/EagleView',
    liveUrl: 'https://eagleview-career.vercel.app/',
  },
  cores: {
    title: 'Cores',
    summary:
      'A real-time multiplayer card game that makes trading card games easier to pick up and play.',
    image: `${PROFILE_IMAGES}/cores.png`,
    imageAlt: 'A Cores match showing how to pick and play a card',
    codeUrl: 'https://github.com/scottlam01/Cores',
    liveUrl: 'https://cores-frontend.vercel.app/',
  },
  nextBigGame: {
    title: 'Predicting the Next Big Game',
    summary:
      'A model built on Steam data to find which features go with higher revenue ' +
      'and better ratings.',
    image: `${PROFILE_IMAGES}/predicting_the_next_big_game.png`,
    imageAlt: 'Chart from the Steam game revenue analysis',
    codeUrl: 'https://github.com/scottlam01/Predicting-the-Next-Big-Game',
  },
};

/** A group of languages or tools in the skills tile. */
export interface SkillGroup {
  group: string;
  items: string;
}

/** The skills, from top to bottom. */
export const skills: SkillGroup[] = [
  { group: 'Languages', items: 'TypeScript, Python, Java, C++, SQL' },
  { group: 'Frameworks', items: 'React, Node.js, FastAPI, Spring Boot' },
  { group: 'Data', items: 'PostgreSQL, MongoDB, Pandas, scikit-learn' },
  { group: 'Cloud', items: 'AWS, Docker, Kubernetes, GitHub Actions' },
];
