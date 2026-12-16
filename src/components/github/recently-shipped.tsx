'use client';

import { Star } from 'lucide-react';
import posthog from 'posthog-js';
import githubRepos from '@/lib/github-repos.json';

// Profile and site repos are always "recent" and say nothing about new work.
const SKIP = new Set(['myselfshravan', 'myselfshravan.github.io']);
const COUNT = 6;

function formatMonth(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** The latest public repos pushed, from the build-time snapshot in github-repos.json. */
export function RecentlyShipped() {
  const repos = githubRepos.repos.filter((r) => !SKIP.has(r.name)).slice(0, COUNT);

  return (
    <div className="mt-12">
      <h3 className="mb-4 font-mono text-lg text-foreground">
        <span className="text-primary">$</span> git log --recent
      </h3>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {repos.map((repo) => (
          <li key={repo.name}>
            <a
              href={`https://github.com/${githubRepos.user}/${repo.name}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => posthog.capture('recent_repo_clicked', { repo: repo.name })}
              className="flex h-full flex-col rounded-lg border border-border/70 bg-card/40 p-4 transition-colors hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-mono text-sm font-semibold text-foreground">
                  {repo.name}
                </span>
                {repo.stars > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-muted-foreground">
                    <Star className="h-3 w-3 fill-current text-yellow-500" />
                    {repo.stars}
                  </span>
                )}
              </div>
              <p className="mt-1.5 line-clamp-2 text-sm text-muted-foreground">
                {repo.description || 'No description yet.'}
              </p>
              <p className="mt-auto pt-3 font-mono text-[11px] text-muted-foreground/70">
                {repo.language ?? 'mixed'} · pushed {formatMonth(repo.pushed_at)}
              </p>
            </a>
          </li>
        ))}
      </ol>
    </div>
  );
}
