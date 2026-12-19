import { Hero } from "@/components/hero/hero";
import { Projects } from "@/components/projects";
import { profile } from "@/content/site";

export default function Home() {
  return (
    <>
      <header className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-5 md:px-8">
        <span className="font-medium">{profile.name}</span>
        <nav className="flex gap-5">
          <a href="#projects" className="text-link inline-flex h-11 items-center">
            Projects
          </a>
          <a href={profile.github} className="text-link inline-flex h-11 items-center">
            GitHub
          </a>
        </nav>
      </header>
      <main>
        <Hero />
        <Projects />
      </main>
    </>
  );
}
