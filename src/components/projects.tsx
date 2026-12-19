"use client";

import Image from "next/image";
import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowUpRight } from "lucide-react";
import { profile, projects, skills, type Project } from "@/content/site";

gsap.registerPlugin(useGSAP, ScrollTrigger);

export function Projects() {
  const gridRef = useRef<HTMLDivElement>(null);

  // Tiles settle into place as they scroll in. Only their position moves, so the
  // content is readable even if this never runs.
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.utils.toArray<HTMLElement>("[data-tile]", gridRef.current).forEach((tile) => {
          gsap.from(tile, {
            y: 40,
            duration: 0.7,
            ease: "power3.out",
            scrollTrigger: { trigger: tile, start: "top 95%" },
          });
        });
      });
    },
    { scope: gridRef },
  );

  return (
    <section
      id="projects"
      className="mx-auto max-w-[1440px] scroll-mt-4 px-5 py-16 md:px-8 md:py-24"
    >
      <h2 className="text-[32px] leading-tight font-medium tracking-[-0.02em] md:text-[44px]">
        Projects
      </h2>
      <div ref={gridRef} className="mt-8 grid gap-4 md:mt-10 md:grid-cols-12">
        <ProjectTile
          project={projects.eagleView}
          className="md:col-span-8"
          imageClassName="aspect-[2/1]"
        />
        <ProjectTile
          project={projects.cores}
          className="md:col-span-4"
          imageClassName="aspect-[16/9] md:aspect-auto md:min-h-64 md:flex-1"
        />
        <ProjectTile
          project={projects.nextBigGame}
          className="md:col-span-5"
          imageClassName="aspect-[16/9] [&_img]:object-contain"
        />
        <Tile className="bg-raised p-6 md:col-span-4">
          <h3 className="text-xl font-medium">What I work with</h3>
          <dl className="mt-5 grid gap-4">
            {skills.map(({ group, items }) => (
              <div key={group}>
                <dt className="text-sm text-ink-soft">{group}</dt>
                <dd className="mt-1">{items}</dd>
              </div>
            ))}
          </dl>
        </Tile>
        <Tile className="justify-between gap-10 bg-ink p-6 text-paper md:col-span-3">
          <h3 className="text-2xl leading-snug font-medium">
            Have something worth building? Let’s talk
          </h3>
          <div className="grid gap-1">
            <ExternalLink href={profile.linkedin}>LinkedIn</ExternalLink>
            <ExternalLink href={profile.github}>GitHub</ExternalLink>
          </div>
        </Tile>
      </div>
    </section>
  );
}

function Tile({ className, children }: { className: string; children: ReactNode }) {
  return (
    <article data-tile className={`flex flex-col overflow-hidden rounded-2xl ${className}`}>
      {children}
    </article>
  );
}

type ProjectTileProps = { project: Project; className: string; imageClassName: string };

function ProjectTile({ project, className, imageClassName }: ProjectTileProps) {
  return (
    <Tile className={`bg-raised ${className}`}>
      <div className={`relative overflow-hidden bg-white ${imageClassName}`}>
        <Image src={project.image} alt={project.imageAlt} fill className="object-cover object-top" />
      </div>
      <div className="p-6">
        <h3 className="text-xl font-medium">{project.title}</h3>
        <p className="mt-2 max-w-[56ch] leading-relaxed text-ink-soft">{project.summary}</p>
        <div className="mt-4 flex gap-5">
          {project.liveUrl && <ExternalLink href={project.liveUrl}>Live site</ExternalLink>}
          <ExternalLink href={project.codeUrl}>Code</ExternalLink>
        </div>
      </div>
    </Tile>
  );
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="text-link inline-flex min-h-8 w-fit items-center gap-1">
      {children}
      <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" />
    </a>
  );
}
