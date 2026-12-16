#!/usr/bin/env node
// Snapshot the public, non-fork repos of a GitHub user into src/lib/github-repos.json.
// The Projects section reads stars and last-push dates from it, and the GitHub
// section lists the most recently shipped repos.
//
// Usage: node scripts/sync-github.mjs [user]
// Uses GITHUB_TOKEN when set (CI), otherwise the unauthenticated API (60 req/h).
// On any failure it keeps the committed snapshot and exits 0, so a GitHub
// outage never breaks a deploy.
import { readFile, writeFile } from 'node:fs/promises';

const user = process.argv[2] ?? 'myselfshravan';
const outPath = new URL('../src/lib/github-repos.json', import.meta.url);

async function fetchRepos() {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-sync' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const repos = [];
  for (let page = 1; page <= 5; page++) {
    const res = await fetch(
      `https://api.github.com/users/${user}/repos?per_page=100&type=owner&sort=pushed&page=${page}`,
      { headers },
    );
    if (!res.ok) throw new Error(`GitHub API ${res.status} ${res.statusText}`);
    const batch = await res.json();
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos;
}

try {
  const repos = (await fetchRepos())
    .filter((r) => !r.fork && !r.private && !r.archived)
    .map((r) => ({
      name: r.name,
      description: r.description ?? '',
      stars: r.stargazers_count,
      language: r.language ?? null,
      homepage: r.homepage || null,
      pushed_at: r.pushed_at,
      topics: r.topics ?? [],
    }))
    .sort((a, b) => b.pushed_at.localeCompare(a.pushed_at));

  const snapshot = {
    user,
    synced_at: new Date().toISOString(),
    total_public_repos: repos.length,
    total_stars: repos.reduce((n, r) => n + r.stars, 0),
    repos,
  };
  await writeFile(outPath, JSON.stringify(snapshot, null, 2) + '\n');
  console.log(`github-repos.json: ${repos.length} repos, ${snapshot.total_stars} stars`);
} catch (err) {
  const kept = await readFile(outPath, 'utf8').then(
    () => 'keeping the committed snapshot',
    () => 'and no snapshot exists yet',
  );
  console.warn(`sync-github failed (${err.message}); ${kept}`);
}
