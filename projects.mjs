// The portfolio's projects and the three MCP tools the chat uses to read them. Every fact comes from
// data/projects.json, which scripts/fetch-projects.mjs builds from the public GitHub repos, so the model can only
// cite what a repo says, with its link.

import { readFileSync } from 'node:fs';

export const PROJECTS = JSON.parse(readFileSync(new URL('./data/projects.json', import.meta.url), 'utf8'));

export const LANGUAGES = [...new Set(PROJECTS.flatMap((project) => project.languages))].sort();

export const LIST_PROJECTS = 'list_projects';
export const SEARCH_PROJECTS = 'search_projects';
export const GET_PROJECT = 'get_project';

const readOnly = { readOnlyHint: true };

export const PROJECT_TOOLS = [
  {
    name: LIST_PROJECTS,
    description: "List every project in the portfolio with its one-line description, languages and GitHub link.",
    inputSchema: { type: 'object', properties: {} },
    annotations: readOnly,
  },
  {
    name: SEARCH_PROJECTS,
    // A model asked "anything with payments?" sends words, not an id, so the search reads every text field.
    description:
      'Find projects by words (such as "webhooks", "budget", "audio") and, optionally, by language. Searches names, descriptions, topics and README text.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Words to look for. Leave it out to match every project.' },
        language: { type: 'string', enum: LANGUAGES, description: 'Only projects that use this language.' },
      },
    },
    annotations: readOnly,
  },
  {
    name: GET_PROJECT,
    description: "Read one project's details: description, languages, topics, last update and the opening of its README.",
    inputSchema: {
      type: 'object',
      properties: { id: { type: 'string', enum: PROJECTS.map((project) => project.id), description: 'The project id.' } },
      required: ['id'],
    },
    annotations: readOnly,
  },
];

const brief = ({ id, name, url, description, languages }) => ({ id, name, url, description, languages });

function words(text) {
  return String(text ?? '')
    .toLowerCase()
    .split(/[^a-z0-9#+.]+/)
    .filter((word) => word.length > 1)
    // "webhooks" and "webhook" count as one word.
    .map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word));
}

// Projects ranked by how many of the query's words they contain. No query lists them all.
export function searchProjects(args = {}) {
  const language = typeof args.language === 'string' ? args.language.toLowerCase() : null;
  const pool = PROJECTS.filter(
    (project) => !language || project.languages.some((item) => item.toLowerCase() === language),
  );
  const wanted = words(args.query);
  if (wanted.length === 0) return pool.map(brief);
  return pool
    .map((project) => {
      const haystack = new Set(
        words([project.name, project.description, project.topics.join(' '), project.languages.join(' '), project.summary].join(' ')),
      );
      return { project, score: wanted.filter((word) => haystack.has(word)).length };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ project }) => brief(project));
}

export function getProject(args = {}) {
  const id = typeof args.id === 'string' ? args.id.toLowerCase() : '';
  const project = PROJECTS.find((item) => item.id === id || item.name.toLowerCase() === id);
  if (!project) {
    return { error: `No project ${JSON.stringify(args.id)}. Call ${LIST_PROJECTS} for the ids.` };
  }
  return { project };
}

// The answer to one tool call, as MCP content.
export function callTool(name, args) {
  const text = (value) => ({ content: [{ type: 'text', text: JSON.stringify(value) }] });
  const failure = (message) => ({ isError: true, content: [{ type: 'text', text: message }] });
  if (name === LIST_PROJECTS) return text(PROJECTS.map(brief));
  if (name === SEARCH_PROJECTS) return text(searchProjects(args));
  if (name === GET_PROJECT) {
    const found = getProject(args);
    return 'error' in found ? failure(found.error) : text(found.project);
  }
  return failure(`Unknown tool ${name}`);
}
