import test from 'node:test';
import assert from 'node:assert/strict';
import { PROJECTS, PROJECT_TOOLS, callTool, getProject, searchProjects } from './projects.mjs';

test('every project comes from a public DevAnthonyM repo', () => {
  assert.ok(PROJECTS.length >= 5);
  for (const project of PROJECTS) {
    assert.match(project.url, /^https:\/\/github\.com\/DevAnthonyM\//);
    assert.ok(project.description || project.summary, `${project.name} has text`);
  }
});

test('search ranks the webhook system first for payment words', () => {
  const [first] = searchProjects({ query: 'webhook payment idempotency' });
  assert.equal(first.id, 'webhook-subscription-system');
});

test('search filters by language and lists everything without a query', () => {
  assert.equal(searchProjects().length, PROJECTS.length);
  for (const project of searchProjects({ language: 'C#' })) {
    assert.ok(PROJECTS.find((item) => item.id === project.id).languages.includes('C#'));
  }
});

test('get_project returns details, or an error the model can correct', () => {
  assert.equal(getProject({ id: 'Withdraw-page' }).project.name, 'Withdraw-page');
  const missing = callTool('get_project', { id: 'nope' });
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /list_projects/);
});

test('tools are read-only and unknown tools fail', () => {
  assert.deepEqual(PROJECT_TOOLS.map((tool) => tool.annotations.readOnlyHint), [true, true, true]);
  assert.equal(callTool('delete_everything', {}).isError, true);
});
