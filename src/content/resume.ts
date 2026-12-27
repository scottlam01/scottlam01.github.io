// The words of the resume page. They are the same as in the PDF, so change both together.

import { VOUSHIFY_URL } from './site';

/** Where the PDF is. The name is what people find in their downloads. */
export const RESUME_FILE = '/Scott-Lam-Resume.pdf';

/** The address in the PDF. */
export const RESUME_EMAIL = 'scottlam2001@gmail.com';

/** The parts of the home page, for the links back into the site. */
export const HOME_SECTIONS = [
  { name: 'About', href: '/#about' },
  { name: 'Projects', href: '/#projects' },
  { name: 'Skills', href: '/#skills' },
  { name: 'Contact', href: '/#contact' },
];

/** A school, a job or a project on the resume. */
export interface ResumeEntry {
  title: string;
  /** The degree, the company or the tools. */
  detail: string;
  dates: string;
  place?: string;
  points?: string[];
  /** The live site of a project. */
  url?: string;
  /** The site of the company. */
  detailUrl?: string;
}

/** A part of the resume with its heading. */
export interface ResumeSection {
  heading: string;
  entries: ResumeEntry[];
}

/** Everything but the skills, from top to bottom. */
export const resumeSections: ResumeSection[] = [
  {
    heading: 'Education',
    entries: [
      {
        title: 'California State University, Monterey Bay',
        detail: 'Bachelor of Science in Computer Science, Cum Laude, GPA 3.876',
        dates: 'Aug. 2023 – Aug. 2025',
        place: 'Seaside, CA (Online)',
      },
      {
        title: 'Sierra College',
        detail: 'Associate of Science in Computer Science',
        dates: 'Jan. 2020 – May 2023',
        place: 'Rocklin, CA',
      },
    ],
  },
  {
    heading: 'Experience',
    entries: [
      {
        title: 'Full-Stack Developer Intern',
        detail: 'Voushify',
        detailUrl: VOUSHIFY_URL,
        dates: 'Oct. 2026 – Present',
        place: 'Remote',
        points: [
          'Enabled users to complete tasks from multiple pages by building web interfaces on ' +
            'authenticated backend APIs',
          'Brought task tracking into one searchable workspace by adding filters, pagination, ' +
            'and status-specific actions',
          'Kept users’ work intact during interruptions by saving drafts and adding clear ' +
            'errors with retry options',
          'Kept user submissions in the requested format by adding data validation for responses',
          'Shipped 12 merged pull requests in under 6 weeks, managing Alembic schema changes ' +
            'and GitHub Actions (CI/CD)',
        ],
      },
      {
        title: 'Digital Literacy Instructor',
        detail: 'Community Tech Network (CTN), Volunteer',
        dates: 'Oct. 2024 – Dec. 2024',
        place: 'San Francisco, CA',
        points: [
          'Taught classes of 20 to 30 older adults to schedule events, set notifications, and ' +
            'share calendars by designing and leading virtual Google Calendar workshops',
          'Created slides and a YouTube video for the lessons and led live demonstrations and ' +
            'Q&A sessions',
          'Supported learners outside the workshops by following up and answering their questions',
        ],
      },
    ],
  },
  {
    heading: 'Projects',
    entries: [
      {
        title: 'EagleView',
        detail: 'Python, FastAPI, PostgreSQL, Pandas, React, TypeScript',
        dates: 'Apr. 2026 – Oct. 2026',
        url: 'https://eagleview-career.vercel.app',
        points: [
          'Ranked 396 U.S. metro areas for a chosen occupation by shipping a live full-stack ' +
            'web app with a React and TypeScript dashboard, a FastAPI backend, and a ' +
            'PostgreSQL database',
          'Made 140,518 government wage and employment records searchable alongside ' +
            'cost-of-living data by cleaning them in Pandas and loading them into a PostgreSQL ' +
            'schema with SQLAlchemy',
          'Scored every metro on demand, salary, and cost by writing a Python module that ' +
            'normalizes and weights 8 metrics',
          'Kept every dashboard card on the same data by serving them from one REST API route ' +
            'with parameterized SQL',
        ],
      },
      {
        title: 'Cores',
        detail: 'TypeScript, React, Supabase, PostgreSQL, Vitest',
        dates: 'Apr. 2025 – Dec. 2026',
        url: 'https://cores-green.vercel.app',
        points: [
          'Shipped a live multiplayer card game with 90 playable cards by reworking a 3-person ' +
            'capstone in React, TypeScript, and Supabase, with Google OAuth authentication and ' +
            'real-time matchmaking',
          'Stopped card effects from disappearing between turns, confirmed by tests that save ' +
            'and reload a match, by fixing how database state converts to game state',
          'Raised automated tests from 0 to 60 by testing every card and adding regression ' +
            'tests for code review findings',
          'Kept players out of each other’s matches by writing and testing row-level security ' +
            'on every PostgreSQL table',
        ],
      },
      {
        title: 'Predicting The Next Big Game',
        detail: 'Python, Pandas, scikit-learn, Jupyter',
        dates: 'Jan. 2025 – Mar. 2025',
        points: [
          'Modeled Steam game revenue with a team of 4 by cleaning a 97,000+ game dataset and ' +
            'fitting a linear regression',
          'Helped prepare model data by averaging owner ranges, estimating revenue, and ' +
            'encoding the top 100 tags',
        ],
      },
    ],
  },
];

/** The technical skills, at the end of the resume. */
export const resumeSkills: { group: string; items: string }[] = [
  {
    group: 'Languages',
    items: 'Python, TypeScript, JavaScript, SQL (PostgreSQL), Java, C/C++, HTML/CSS',
  },
  {
    group: 'Frameworks',
    items:
      'React, FastAPI, Node.js, Spring Boot, Tailwind CSS, Vitest, pytest, Playwright, JUnit',
  },
  {
    group: 'Developer Tools',
    items: 'Git, GitHub Actions (CI/CD), Docker, Supabase, Vercel, Render, Jupyter',
  },
  {
    group: 'Libraries',
    items:
      'Pandas, NumPy, scikit-learn, SQLAlchemy, Alembic, Plotly (data visualization), React Query',
  },
];
