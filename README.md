# Portfolio chat on AI Connect

A portfolio page with an AI chat that answers questions about my projects. It answers from my public GitHub repos and runs on **the visitor's own** ChatGPT, Claude, Gemini or OpenRouter account. The page holds no AI provider key and pays nothing per answer.

It's built on [TensorPass AI Connect](https://github.com/tensorpass/aiconnect): one `<aiconnect-chat>` web component, plus a small MCP server that gives the model three read-only tools over my projects.

![The portfolio chat](docs/screenshot.jpg)

## How it works

```
visitor's browser                        this server (Node, no framework)
┌──────────────────────────────┐         ┌───────────────────────────────────────┐
│ <aiconnect-chat mcp=/api/mcp>│  MCP    │ /api/mcp  Streamable HTTP, stateless  │
│   model runs on the visitor's│ ──────► │   list_projects                       │
│   own AI account (AI Wallet, │ ◄────── │   search_projects {query, language}   │
│   TensorPass app, OpenRouter)│         │   get_project {id}                    │
└──────────────────────────────┘         │ /mcp/server-card, ai-catalog.json     │
                                         │ /.well-known/tensorpass-site.txt      │
                                         └──────────────┬────────────────────────┘
                                                        │ data/projects.json
                                          scripts/fetch-projects.mjs ◄── GitHub API
```

- **Grounded answers only.** `data/projects.json` is generated from the GitHub API: each repo's description, languages, topics and the opening of its README. Nothing in it is written by hand. The system prompt tells the model to cite only what the tools return, to link the repo, and to say "I don't know" otherwise.
- **Read-only tools.** All three tools carry `readOnlyHint: true`, so a client may run them without asking the visitor first. An unknown project id returns an error that names `list_projects`, so the model can recover by itself.
- **Search a model can use.** `search_projects` ranks projects by how many of the query's words they contain, treats "webhooks" and "webhook" as the same word, and can filter by language. The `language` and `id` arguments are enums built from the data, so the model can't ask for something that doesn't exist.
- **Discoverable.** The page links its MCP Server Card with `<link rel="mcp">`, and `/.well-known/ai-catalog.json` lists the same card, so apps such as the TensorPass app find the tools with no setup.
- **Site key from the environment.** `TENSORPASS_SITE_KEY` is put into the script tag and served at `/.well-known/tensorpass-site.txt`, which lets TensorPass verify the domain.

## Run it

```bash
npm install
npm start            # http://localhost:7107
npm test             # unit tests, plus an end-to-end MCP client against the running server
npm run data         # refresh data/projects.json from GitHub (set GITHUB_TOKEN to avoid rate limits)
```

Then open the page and connect an AI account in the chat. You can use [AI Wallet](https://chromewebstore.google.com/detail/ai-wallet/gkmgamdkmlidbjfmheeghkcjdofdafge), the TensorPass app or an OpenRouter sign-in.

### Deploy

There's a `Dockerfile` and a `fly.toml`. First create a site key for your domain with `npx @tensorpass/aiconnect site-key <domain>`, then deploy:

```bash
fly launch --copy-config --no-deploy
fly secrets set TENSORPASS_SITE_KEY=tpk_...
fly deploy
```

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page and the `<aiconnect-chat>` element |
| `server.mjs` | Serves the page, `/api/mcp`, discovery documents, the site-key file and `/healthz` |
| `projects.mjs` | The three MCP tools and their search logic |
| `scripts/fetch-projects.mjs` | Builds `data/projects.json` from the GitHub API |
| `cors.mjs`, `discovery.mjs` | From the AI Connect web-components example (Apache-2.0) |

## Credits

`cors.mjs`, `cors.test.mjs` and `discovery.mjs` come from the [web-components example](https://github.com/tensorpass/aiconnect/tree/main/examples/web-components) of TensorPass AI Connect, under the Apache License 2.0. See `NOTICE`.

By [Anthony Momanyi](https://www.linkedin.com/in/anthony-momanyi-336735252/), Nairobi.
