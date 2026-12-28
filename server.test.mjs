// Starts server.mjs and talks to it the way the chat does: an MCP client over Streamable HTTP.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const PORT = 7199;
const BASE = `http://localhost:${PORT}`;

test('the page, discovery documents and MCP tools work end to end', async (t) => {
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('.', import.meta.url),
    env: { ...process.env, PORT: String(PORT), TENSORPASS_SITE_KEY: 'tpk_test123' },
  });
  t.after(() => child.kill());
  await once(child.stdout, 'data');

  const page = await (await fetch(BASE)).text();
  assert.match(page, /data-site-key="tpk_test123"/);
  assert.match(page, /<aiconnect-chat/);

  assert.equal(await (await fetch(`${BASE}/.well-known/tensorpass-site.txt`)).text(), 'tensorpass-key=tpk_test123\n');
  const card = await (await fetch(`${BASE}/mcp/server-card`)).json();
  assert.equal(card.remotes[0].url, `${BASE}/api/mcp`);

  const client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/api/mcp`)));
  t.after(() => client.close());

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), ['get_project', 'list_projects', 'search_projects']);

  const result = await client.callTool({ name: 'search_projects', arguments: { query: 'webhooks' } });
  assert.equal(JSON.parse(result.content[0].text)[0].id, 'webhook-subscription-system');
});
