'use client';

import React, { useMemo, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { ExternalLink, FileText, Play, ScrollText, Star, Youtube } from 'lucide-react';
import { GitHubLogoIcon } from '@radix-ui/react-icons';
import { trackExternalLink } from '@/lib/click-tracker';
import portfolioData from '@/lib/portfolio-data.json';
import githubRepos from '@/lib/github-repos.json';
import posthog from 'posthog-js';
import { cn } from '@/lib/utils';
import { useSectionTracker } from '@/hooks/use-section-tracker';
import { formatAtlasMetrics, useAtlasStats } from '@/hooks/use-atlas-stats';

interface Project {
  name: string;
  category: string;
  year: number;
  featured?: boolean;
  website_url?: string;
  github_url?: string;
  blog_url?: string;
  demo_url?: string;
  video_url?: string;
  /** Gated capability/acquisition brief under /view/<slug>?key=... */
  brief_url?: string;
  url?: string;
  linkText?: string;
  description?: string;
  tech?: string;
  metrics?: string;
  /** Replace `metrics` with live numbers from this source once they load. */
  live_stats?: string;
}

interface ProjectLink {
  type: string;
  url: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

// Rows shown in the index before "show all".
const INDEX_PREVIEW = 8;

const CATEGORY_FLAGS: Record<string, string> = {
  'AI & agents': '--ai',
  'Hardware hacks': '--hardware',
  'Dev tools': '--dev-tools',
  Products: '--products',
  Automation: '--automation',
};

const starsByRepo = new Map(githubRepos.repos.map((r) => [r.name.toLowerCase(), r.stars]));

function githubStars(project: Project): number {
  const match = project.github_url?.match(/github\.com\/myselfshravan\/([^/#?]+)/i);
  return match ? (starsByRepo.get(match[1].toLowerCase()) ?? 0) : 0;
}

function splitName(name: string): [string, string | null] {
  const i = name.indexOf(' - ');
  return i === -1 ? [name, null] : [name.slice(0, i), name.slice(i + 3)];
}

function projectLinks(project: Project): ProjectLink[] {
  const links: Array<Omit<ProjectLink, 'url'> & { url?: string }> = [
    {
      type: 'website',
      url: project.website_url,
      icon: ExternalLink,
      label: project.linkText && !project.brief_url && !project.blog_url ? project.linkText : 'Live',
    },
    { type: 'brief', url: project.brief_url, icon: ScrollText, label: project.linkText ?? 'Brief' },
    { type: 'blog', url: project.blog_url, icon: FileText, label: 'Story' },
    { type: 'demo', url: project.demo_url, icon: Play, label: 'Demo' },
    { type: 'video', url: project.video_url, icon: Youtube, label: 'Music video' },
    { type: 'github', url: project.github_url, icon: GitHubLogoIcon, label: 'Code' },
    { type: 'url', url: project.url, icon: ExternalLink, label: 'View' },
  ];
  return links.filter((link): link is ProjectLink => Boolean(link.url));
}

function trackProjectLink(project: Project, link: ProjectLink, placement: string) {
  trackExternalLink(link.url, `Project: ${project.name} - ${link.label}`);
  posthog.capture('project_link_clicked', {
    project_name: project.name,
    link_type: link.type,
    link_label: link.label,
    placement,
  });
}

function FeaturedProject({ project, metrics }: { project: Project; metrics?: string }) {
  const [title, subtitle] = splitName(project.name);
  const links = projectLinks(project);
  const stars = githubStars(project);

  return (
    <article className="group relative flex flex-col rounded-lg border border-primary/15 bg-card/60 p-6 transition-colors hover:border-primary/40 sm:p-7">
      <div className="mb-3 flex items-center gap-3 font-mono text-xs text-muted-foreground">
        <span className="text-primary">{CATEGORY_FLAGS[project.category] ?? '--misc'}</span>
        <span>{project.year}</span>
        {stars > 0 && (
          <span className="inline-flex items-center gap-1" title={`${stars} GitHub stars`}>
            <Star className="h-3 w-3 fill-current text-yellow-500" />
            {stars}
          </span>
        )}
      </div>

      <h3 className="font-mono text-2xl font-bold tracking-tight text-foreground">{title}</h3>
      {subtitle && <p className="mt-1 text-base text-primary/90">{subtitle}</p>}

      {project.description && (
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{project.description}</p>
      )}

      {metrics && (
        <p className="mt-5 border-l-2 border-primary pl-3 font-mono text-sm leading-relaxed text-green-400">
          {metrics}
        </p>
      )}

      {project.tech && (
        <p className="mt-4 font-mono text-xs text-muted-foreground/80">{project.tech}</p>
      )}

      {links.length > 0 && (
        <div className="mt-auto flex flex-wrap gap-2 pt-6">
          {links.map((link, i) => {
            const Icon = link.icon;
            return (
              <a
                key={link.type}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackProjectLink(project, link, 'featured')}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  i === 0
                    ? 'border-primary bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'border-primary/25 hover:border-primary/60 hover:bg-primary/5',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {link.label}
              </a>
            );
          })}
        </div>
      )}
    </article>
  );
}

function ProjectRow({ project }: { project: Project }) {
  const [title, subtitle] = splitName(project.name);
  const links = projectLinks(project);
  const stars = githubStars(project);
  const primary = links[0];

  return (
    <li className="group grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-b border-border/60 py-4 md:grid-cols-[3.5rem_minmax(0,1fr)_4rem_auto] md:items-baseline">
      <span className="hidden font-mono text-xs text-muted-foreground md:block">
        {project.year}
      </span>

      <div className="min-w-0">
        <h4 className="font-mono text-sm font-semibold text-foreground">
          {primary ? (
            <a
              href={primary.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackProjectLink(project, primary, 'index_title')}
              className="decoration-primary/60 underline-offset-4 hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {title}
            </a>
          ) : (
            title
          )}
          {subtitle && (
            <span className="ml-2 font-sans text-sm font-normal text-muted-foreground">
              {subtitle}
            </span>
          )}
        </h4>
        {project.description && (
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted-foreground/90 line-clamp-2">
            {project.description}
          </p>
        )}
        <p className="mt-1 font-mono text-[11px] text-muted-foreground/70 md:hidden">
          {project.year} {CATEGORY_FLAGS[project.category]}
          {stars > 0 && ` ★ ${stars}`}
        </p>
      </div>

      <span className="hidden items-center justify-end gap-1 font-mono text-xs text-muted-foreground md:inline-flex">
        {stars > 0 && (
          <>
            <Star className="h-3 w-3 fill-current text-yellow-500" />
            {stars}
          </>
        )}
      </span>

      <div className="row-span-2 flex items-start gap-1 md:row-span-1">
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <a
              key={link.type}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackProjectLink(project, link, 'index_icon')}
              aria-label={`${title}: ${link.label}`}
              title={link.label}
              className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Icon className="h-4 w-4" />
            </a>
          );
        })}
      </div>
    </li>
  );
}

export function Projects() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useSectionTracker('projects');
  const isInView = useInView(sectionRef, { once: true, margin: '-100px' });
  const atlasStats = useAtlasStats(isInView);
  const [filter, setFilter] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const allProjects = useMemo(
    () =>
      [
        ...portfolioData.projects.personal,
        ...portfolioData.projects.automation,
        ...portfolioData.projects.tools,
      ] as Project[],
    [],
  );
  const featured = allProjects.filter((p) => p.featured);
  const index = useMemo(
    () =>
      allProjects
        .filter((p) => !p.featured)
        .sort((a, b) => b.year - a.year || githubStars(b) - githubStars(a)),
    [allProjects],
  );
  const categories = Object.keys(CATEGORY_FLAGS).filter((c) =>
    index.some((p) => p.category === c),
  );
  const filtered = filter ? index.filter((p) => p.category === filter) : index;
  const visible = showAll || filter ? filtered : filtered.slice(0, INDEX_PREVIEW);
  const hidden = filtered.length - visible.length;

  const selectFilter = (category: string | null) => {
    setFilter(category);
    posthog.capture('projects_filter_changed', { category: category ?? 'all' });
  };

  return (
    <section
      id="projects"
      ref={(el) => {
        (sectionRef as React.MutableRefObject<HTMLElement | null>).current = el;
        (trackRef as React.MutableRefObject<HTMLElement | null>).current = el;
      }}
      className="py-20"
    >
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <header className="mb-12 max-w-3xl">
          <h2 className="mb-4 font-mono text-3xl font-bold sm:text-4xl lg:text-5xl">
            <span className="text-primary">$</span> ls projects/
          </h2>
          <p className="text-lg text-muted-foreground">
            AI agents trading real markets, hardware that was never meant to be hacked, and the dev
            tools I built because nothing else was good enough.{' '}
            <span className="whitespace-nowrap font-mono text-sm text-foreground">
              The {allProjects.length} worth your time, out of 300+.
            </span>
          </p>
        </header>

        <div className="grid gap-6 md:grid-cols-2">
          {featured.map((project) => (
            <FeaturedProject
              key={project.name}
              project={project}
              metrics={
                project.live_stats === 'atlas' && atlasStats
                  ? formatAtlasMetrics(atlasStats)
                  : project.metrics
              }
            />
          ))}
        </div>

        <div className="mt-16">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
            <h3 className="font-mono text-lg text-foreground">
              <span className="text-primary">$</span> ls -l projects/{' '}
              <span className="text-muted-foreground">{filter ? CATEGORY_FLAGS[filter] : ''}</span>
            </h3>
          </div>

          <div role="group" aria-label="Filter projects" className="mb-4 flex flex-wrap gap-2">
            {[null, ...categories].map((category) => {
              const active = filter === category;
              const count = category
                ? index.filter((p) => p.category === category).length
                : index.length;
              return (
                <button
                  key={category ?? 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => selectFilter(category)}
                  className={cn(
                    'rounded-md border px-2.5 py-1 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    active
                      ? 'border-primary bg-primary/15 text-primary'
                      : 'border-border text-muted-foreground hover:border-primary/40 hover:text-foreground',
                  )}
                >
                  {category ?? 'All'} <span className="opacity-60">{count}</span>
                </button>
              );
            })}
          </div>

          <ul className="border-t border-border/60">
            {visible.map((project) => (
              <ProjectRow key={project.name} project={project} />
            ))}
          </ul>

          {hidden > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowAll(true);
                posthog.capture('projects_show_all_clicked', { hidden });
              }}
              className="mt-4 rounded-md font-mono text-sm text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Show {hidden} more
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
