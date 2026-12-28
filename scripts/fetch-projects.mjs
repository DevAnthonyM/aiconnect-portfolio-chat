// Builds data/projects.json from public GitHub data only: each repo's description, languages, topics and the
// opening of its README. Nothing is written by hand, so the chat can only answer with what the repos say.
// Run: node scripts/fetch-projects.mjs   (set GITHUB_TOKEN to lift the anonymous rate limit)

import { writeFile } from 'node:fs/promises';

const OWNER = 'DevAnthonyM';
// The projects the chat knows about, in the order it lists them.
const REPOS = [
  'webhook-subscription-system',
  'Withdraw-page',
  'financial-tracker',
  'delft3d-community-launcher',
  'NoiseCancellation-System',
  'auto-ads-service',
  'school-management-system',
];
const README_CHARS = 1800;

const headers = { accept: 'application/vnd.github+json', 'user-agent': 'aiconnect-portfolio-chat' };
if (process.env.GITHUB_TOKEN) headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function get(path, accept) {
  const response = await fetch(`https://api.github.com${path}`, { headers: accept ? { ...headers, accept } : headers });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return accept ? response.text() : response.json();
}

// Markdown reduced to plain sentences: no badges, images, HTML, code fences or link targets.
export function plainReadme(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/[*_`>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const projects = [];
for (const name of REPOS) {
  const repo = await get(`/repos/${OWNER}/${name}`);
  if (!repo) continue;
  const languages = Object.keys((await get(`/repos/${OWNER}/${name}/languages`)) ?? {});
  const readme = await get(`/repos/${OWNER}/${name}/readme`, 'application/vnd.github.raw');
  projects.push({
    id: name.toLowerCase(),
    name: repo.name,
    url: repo.html_url,
    description: repo.description ?? '',
    languages,
    topics: repo.topics ?? [],
    updated: repo.pushed_at?.slice(0, 10) ?? '',
    summary: readme ? plainReadme(readme).slice(0, README_CHARS) : '',
  });
}

await writeFile(new URL('../data/projects.json', import.meta.url), `${JSON.stringify(projects, null, 2)}\n`);
console.log(`Wrote ${projects.length} projects to data/projects.json`);
