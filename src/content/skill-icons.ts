/** The pixel drawings of the skills: one row of square icons. */
export const SKILL_ICONS_URL = '/sprites/skill-icons.webp';

/** How many pixels wide and tall every icon is. */
export const ICON_SIZE = 16;

// Which skill each icon belongs to, from left to right. None of them is a real logo.
const ICON_ORDER = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Java',
  'C/C++',
  'SQL',
  'HTML/CSS',
  'React',
  'Tailwind CSS',
  'Vite',
  'Mantine',
  'Motion',
  'Plotly',
  'Node.js',
  'FastAPI',
  'Spring Boot',
  'SQLAlchemy',
  'Alembic',
  'PostgreSQL',
  'Supabase',
  'Pandas',
  'NumPy',
  'scikit-learn',
  'Jupyter',
  'Playwright',
  'Vitest',
  'pytest',
  'JUnit',
  'Google OAuth',
  'row-level security',
  'Git',
  'Docker',
  'GitHub Actions',
  'Vercel',
  'Render',
  'Figma',
  'design systems',
  'Excel',
  'Power BI',
  'Airflow',
  'dbt',
  'Snowflake',
  'MySQL',
  'XGBoost',
  'MLflow',
  'Rust',
  'WebSockets',
  'JWT',
  'three.js',
  'Storybook',
  'k6',
  'CodeQL',
  'Grafana',
  'Linux',
];

/** The place of a skill's icon in the row, counted from 0. */
export function getIconIndex(skill: string): number {
  const index = ICON_ORDER.indexOf(skill);
  if (index === -1) {
    throw new Error(`There is no icon for the skill "${skill}".`);
  }
  return index;
}
