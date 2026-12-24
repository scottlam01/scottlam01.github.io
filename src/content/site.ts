const PROFILE_IMAGES = "https://raw.githubusercontent.com/scottlam01/scottlam01/HEAD";

export const profile = {
  name: "Scott Lam",
  role: "Full-stack developer",
  focus: "Web apps, data and interactive design",
  summary:
    "I’m a computer science graduate who builds things people actually need. I like solving real problems and making information easier to understand.",
  intro:
    "Full-stack developer and computer science graduate working with React, TypeScript, Python and PostgreSQL.",
  github: "https://github.com/scottlam01",
  linkedin: "https://www.linkedin.com/in/scott-lam-28b99a3b0",
};

export const quickFacts = [
  { label: "Based in", value: "Granite Bay, CA" },
  { label: "Studied", value: "Computer Science at CSUMB" },
  { label: "Interned at", value: "Voushify, Oct 2026" },
  { label: "Interests", value: "Full-stack apps, data, interactive design" },
];

export type Project = {
  title: string;
  summary: string;
  image: string;
  imageAlt: string;
  codeUrl: string;
  liveUrl?: string;
};

export const projects: Record<"eagleView" | "cores" | "nextBigGame", Project> = {
  eagleView: {
    title: "EagleView",
    summary:
      "Compares job demand, salary and cost of living by location, so you can see where your skills may have the most opportunity.",
    image: `${PROFILE_IMAGES}/eagleview.PNG`,
    imageAlt: "EagleView dashboard with a ranked list of metros and a salary and demand chart",
    codeUrl: "https://github.com/scottlam01/EagleView",
    liveUrl: "https://eagleview-career.vercel.app/",
  },
  cores: {
    title: "Cores",
    summary:
      "A real-time multiplayer card game that makes trading card games easier to pick up and play.",
    image: `${PROFILE_IMAGES}/cores.png`,
    imageAlt: "A Cores match showing how to pick and play a card",
    codeUrl: "https://github.com/scottlam01/Cores",
    liveUrl: "https://cores-frontend.vercel.app/",
  },
  nextBigGame: {
    title: "Predicting the Next Big Game",
    summary:
      "A model built on Steam data to find which features go with higher revenue and better ratings.",
    image: `${PROFILE_IMAGES}/predicting_the_next_big_game.png`,
    imageAlt: "Chart from the Steam game revenue analysis",
    codeUrl: "https://github.com/scottlam01/Predicting-the-Next-Big-Game",
  },
};

export const skills = [
  { group: "Languages", items: "TypeScript, Python, Java, C++, SQL" },
  { group: "Frameworks", items: "React, Node.js, FastAPI, Spring Boot" },
  { group: "Data", items: "PostgreSQL, MongoDB, Pandas, scikit-learn" },
  { group: "Cloud", items: "AWS, Docker, Kubernetes, GitHub Actions" },
];
