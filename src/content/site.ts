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
    'I am a full-stack developer who builds web apps from the database to the interface. I also ' +
    'like building data pipelines that turn large amounts of raw data into answers people can ' +
    'use. I plan before I build, and I care about clear structure and readable code.',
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
  /** What the row says when it opens. */
  detail: string;
}

/** The quick facts, from top to bottom. */
export const quickFacts: QuickFact[] = [
  {
    label: 'Based in',
    value: 'Sacramento area, CA',
    detail: 'In Granite Bay, just outside of Sacramento.',
  },
  {
    label: 'Studied',
    value: 'Computer Science at CSUMB',
    detail: 'B.S. in Computer Science, August 2025, cum laude.',
  },
  {
    label: 'Interning at',
    value: 'Voushify, since Oct 2026',
    detail:
      'Full-stack developer intern at an early-stage startup. I am building a migration ' +
      'from a legacy framework to React.',
  },
  {
    label: 'Interests',
    value: 'Full-stack apps, data, interactive design',
    detail:
      'Outside of work: building and playing games, putting together PCs, custom keyboards ' +
      'and powerlifting.',
  },
];

/** A project on the site. */
export interface Project {
  title: string;
  summary: string;
  /** The screenshot for browsers that can't show the smaller AVIF files. */
  image: string;
  /** The AVIF files of the screenshot, each with its width. */
  imageSources: string;
  imageAlt: string;
  codeUrl: string;
  /** Left out when the project has no live site. */
  liveUrl?: string;
  /** True for a chart on white, which shows whole instead of cropped. */
  isChart?: boolean;
}

/** The projects, in the order they come to the front. */
export const projects: Project[] = [
  {
    title: 'EagleView',
    summary:
      'Compares job demand, salary and cost of living by location, so you can see where your ' +
      'skills may have the most opportunity.',
    image: '/projects/eagleview.webp',
    imageSources: '/projects/eagleview-1200.avif 1200w, /projects/eagleview.avif 1920w',
    imageAlt: 'EagleView dashboard with a ranked list of metros and a salary and demand chart',
    codeUrl: 'https://github.com/scottlam01/EagleView',
    liveUrl: 'https://eagleview-career.vercel.app/',
  },
  {
    title: 'Cores',
    summary:
      'A real-time multiplayer card game that makes trading card games easier to pick up and play.',
    image: '/projects/cores.webp',
    imageSources: '/projects/cores-1200.avif 1200w, /projects/cores.avif 1920w',
    imageAlt: 'A Cores match showing how to pick and play a card',
    codeUrl: 'https://github.com/scottlam01/Cores',
    liveUrl: 'https://cores-green.vercel.app/',
  },
  {
    title: 'Predicting the Next Big Game',
    summary:
      'A model built on Steam data to find which features go with higher revenue ' +
      'and better ratings.',
    image: '/projects/next-big-game.webp',
    imageSources: '/projects/next-big-game.avif 855w',
    imageAlt: 'Chart from the Steam game revenue analysis',
    codeUrl: 'https://github.com/scottlam01/Predicting-the-Next-Big-Game',
    isChart: true,
  },
];

/** A group of languages or tools in the skills section. */
export interface SkillGroup {
  group: string;
  items: string;
}

/**
 * The skills, from top to bottom. Every group but the last lists only what a finished project or a
 * job has used. Each skill needs an icon in skill-icons.ts.
 */
export const skills: SkillGroup[] = [
  { group: 'Languages', items: 'TypeScript, JavaScript, Python, Java, C/C++, SQL, HTML/CSS' },
  { group: 'Frontend', items: 'React, Tailwind CSS, Vite, Mantine, Motion, Plotly' },
  { group: 'Backend', items: 'Node.js, FastAPI, Spring Boot, SQLAlchemy, Alembic, WebSockets' },
  {
    group: 'Data',
    items: 'PostgreSQL, MySQL, Supabase, Pandas, NumPy, scikit-learn, Jupyter, Excel',
  },
  { group: 'Testing', items: 'Playwright, Vitest, pytest, JUnit' },
  { group: 'Security', items: 'Google OAuth, JWT, row-level security' },
  { group: 'Cloud and tools', items: 'Git, Docker, GitHub Actions, Vercel, Render, Linux' },
  { group: 'Design', items: 'Figma, design systems' },
  {
    group: 'Learning and building with',
    items:
      'Power BI, Airflow, dbt, Snowflake, XGBoost, MLflow, Rust, three.js, Storybook, k6, ' +
      'CodeQL, Grafana',
  },
];
