// Serves the portfolio page, its MCP server at /api/mcp and the discovery documents (/mcp/server-card and
// /.well-known/ai-catalog.json). The MCP server is stateless over Streamable HTTP: one server and transport per
// request. Built on the web-components example of TensorPass AI Connect (Apache-2.0); cors.mjs and discovery.mjs
// come from it.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { PROJECT_TOOLS, callTool } from './projects.mjs';
import { prepareMcp } from './cors.mjs';
import { serveDiscovery } from './discovery.mjs';

const PORT = Number(process.env.PORT ?? 7107);
// Sites that may call /api/mcp from another origin, comma separated, or *. Empty when the page and server share one.
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN ?? '';
// The public TensorPass site key (tpk_...). It is public by design and belongs in the page.
const SITE_KEY = process.env.TENSORPASS_SITE_KEY ?? '';

function portfolioServer() {
  const server = new Server({ name: 'anthony-portfolio', version: '0.1.0' }, { capabilities: { tools: {} } });
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: PROJECT_TOOLS }));
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => callTool(params.name, params.arguments ?? {}));
  return server;
}

async function handleMcp(request, response) {
  if (prepareMcp(request, response, ALLOWED_ORIGIN)) return;
  const server = portfolioServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  response.on('close', () => {
    void transport.close();
    void server.close();
  });
  await server.connect(transport);
  await transport.handleRequest(request, response);
}

let pageCache;
async function handlePage(response) {
  pageCache ??= (await readFile(new URL('./index.html', import.meta.url), 'utf8')).replace(
    'data-site-key=""',
    SITE_KEY ? `data-site-key="${SITE_KEY.replace(/[^A-Za-z0-9_-]/g, '')}"` : '',
  );
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(pageCache);
}

async function handleSiteFile(response) {
  // TensorPass lists a site once its domain states the key here.
  if (!SITE_KEY) return response.writeHead(404).end();
  response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end(`tensorpass-key=${SITE_KEY}\n`);
}

const app = createServer((request, response) => {
  const { pathname } = new URL(request.url ?? '/', 'http://localhost');
  if (serveDiscovery(request, response, pathname, PORT)) return;
  let handled;
  if (pathname === '/api/mcp') handled = handleMcp(request, response);
  else if (pathname === '/.well-known/tensorpass-site.txt') handled = handleSiteFile(response);
  else if (pathname === '/healthz') handled = Promise.resolve(response.writeHead(200).end('ok'));
  else handled = handlePage(response);
  Promise.resolve(handled).catch((error) => {
    console.error(error);
    response.writeHead(500).end();
  });
});

app.listen(PORT, () => console.log(`Portfolio chat on http://localhost:${PORT}`));
