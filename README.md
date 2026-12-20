# shravanrevanna.me

**My portfolio doesn't describe my AI agents. It is one.**

[![CI](https://github.com/myselfshravan/myselfshravan.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/myselfshravan/myselfshravan.github.io/actions/workflows/ci.yml)
[![Deploy](https://github.com/myselfshravan/myselfshravan.github.io/actions/workflows/nextjs.yml/badge.svg)](https://github.com/myselfshravan/myselfshravan.github.io/actions/workflows/nextjs.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Live: shravanrevanna.me](https://img.shields.io/badge/live-shravanrevanna.me-brightgreen.svg)](https://shravanrevanna.me)

I build AI agents that take action, so my portfolio is one. Type `ai` into the terminal on [shravanrevanna.me](https://shravanrevanna.me) and my AI clone answers from everything on the site, then acts on the page: it scrolls to the right section, opens the project, pulls up my resume, copies my email. The model asks and the code decides, so it can only ever open links that are already on the site.

## Try it

Open [shravanrevanna.me](https://shravanrevanna.me) and click **`$ ask my AI clone anything`** under the hero terminal to land straight in AI mode. Or click the terminal's red dot to activate it (the green dot goes fullscreen) and type:

| Type | What happens |
| --- | --- |
| `ai` | AI mode. Suggested questions decode into the empty prompt: Enter sends the one showing, Tab or → lets you edit it. Start with `show me his best projects`. |
| `ask what is he building right now?` | One question to the AI, straight from the shell. |
| `atlas` | Flies you into Atlas: every project I've ever shipped, as a 3D universe. |
| `give me something to watch` | In AI mode, opens one of three music videos made from my own projects. |
| `help` | Every command. Anything that reads like a sentence goes to the AI anyway. |

## What a visitor sees

An example session. The AI's words vary; the `↪` line is the code reporting what it actually did.

```text
shravan_revanna@portfolio:~$ ai
🤖 AI mode on. I'm Shravan's AI clone, and I can act on this page too.
No idea what to ask? Watch the prompt line and hit Enter on one you like.
Type "clear" to reset the chat and "exit" to go back to the terminal.

🤖 ai> show me his best projects
🤖 Scrolled you to his projects. Three to start with:
- sudo-trade: six AI agents argue bull vs bear before every trade. A ₹10L paper portfolio became ₹23.66L in 10 days.
- DroneMind: a stock DJI Mini 3 that sees, plans and flies itself.
- Atlas: every project he has ever built, mapped as a 3D universe.
↪ scrolled to projects
```

## How it works

```mermaid
flowchart TD
  data["portfolio-data.json + github-repos.json"] --> build["next build: static export"]
  build --> pages["GitHub Pages"]
  pages --> browser["Visitor's browser"]
  browser -->|chat + 4 tool schemas| groq["Groq: gpt-oss-20b, fails over to gpt-oss-120b"]
  groq -->|streamed text + tool calls| browser
  browser --> guard{"executeTerminalTool: on the allowlist?"}
  guard -->|yes| page["scroll, open link, open resume, copy email"]
  guard -->|no| blocked["refused, and the terminal says so"]
  browser -->|live stats| atlas["Atlas"]
  browser -->|events| worker["Cloudflare Worker: s.shravanrevanna.me"]
  worker --> posthog["PostHog"]
  browser -->|visits + access keys| firestore["Firestore"]
  browser -->|outbound link clicks| vercel["Vercel function: api/track-external.js"]
  vercel --> firestore
```

- **One JSON file runs the site.** [`src/lib/portfolio-data.json`](src/lib/portfolio-data.json) drives every section, the SEO tags and the AI's knowledge: the system prompt is assembled from it, so the clone never drifts from the page.
- **The model asks, the code decides.** The AI gets four tools: `scroll_to_section`, `open_link`, `open_resume`, `copy_email`. [`executeTerminalTool`](src/lib/llm/terminal-tools.ts) checks every call. Sections come from a fixed list, and `open_link` only opens URLs that already appear in the JSON or the site's own report pages. Anything else prints `⚠ blocked unknown link`.
- **No dead air.** Replies stream from Groq's `openai/gpt-oss-20b`. On a 429, a 5xx or a network error before any text arrives, it fails over to `openai/gpt-oss-120b`, which has its own rate limit. When the model answers with only a tool call, a second turn makes it say what it did. It remembers the last 3 exchanges.
- **Always current.** Every deploy refreshes GitHub stars and the "recently shipped" feed, and keeps the committed snapshot if the GitHub API fails. Atlas numbers load live, with the build-time copy as fallback.
- **No app server.** The site is static files on GitHub Pages, and the terminal calls Groq straight from the browser. The only backend pieces serve analytics: a ~75-line Cloudflare Worker on the site's own subdomain, which dodges ad blockers and passes each visitor's IP on so PostHog can geolocate, and one Vercel function that logs outbound link clicks.
- **Small things, done properly.** Suggested questions decode in with a scramble effect that respects reduced motion. The Firebase visit log skips headless browsers, crawlers and local dev, and personal links (`?s=<hash>`) credit each visit to whoever shared the link. Keyed briefs at `/view/<slug>` open only with their own key and are `noindex`. Zero axe WCAG 2 A/AA violations on desktop and mobile.

Stack: Next.js 15 (App Router, static export), React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Framer Motion and GSAP, with Groq for the AI and Firebase plus PostHog for analytics.

## Quickstart

Requires Node 24 ([`.nvmrc`](.nvmrc)).

```bash
npm ci
cp .env.example .env.local   # then fill in your own values
npm run dev                  # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with Turbopack on http://localhost:3000 |
| `npm test` | Jest unit tests, with coverage |
| `npm run lint` | `next lint` |
| `npm run build` | Static export to `out/` |
| `npm run preview` | Serves `out/` locally (`npx serve out`) |
| `npm run sync:github` | Refreshes `src/lib/github-repos.json` from the GitHub API. `npm run sync:github -- <user>` syncs another account; `GITHUB_TOKEN` is used when set. |

| Variable | Powers |
| --- | --- |
| `NEXT_PUBLIC_GROQ_API_KEY` | The terminal AI |
| `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`, `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Firestore: the visit log, personal-link credits and the keys for the briefs |
| `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` | PostHog analytics, sent through the worker |

- `npm run build` needs `NEXT_PUBLIC_GROQ_API_KEY` set to something: the hero creates its Groq client while it renders, and the SDK throws without a key. CI uses a placeholder.
- `npm run dev` without the Firebase config throws on purpose. Production builds log the error and carry on.
- Every `NEXT_PUBLIC_*` value ships inside the browser bundle, so treat each one as public. Give the Groq key a spend limit.

## Make it yours

Fork it, then replace me in these files:

| File | What to change |
| --- | --- |
| [`src/lib/portfolio-data.json`](src/lib/portfolio-data.json) | Everything: bio, projects, work, links, SEO. The AI learns from it too. |
| [`src/lib/llm/index.ts`](src/lib/llm/index.ts) | The AI's persona and the "hard facts" in its system prompt |
| [`src/components/sections/hero.tsx`](src/components/sections/hero.tsx) | The terminal prompt and the "currently building" line |
| [`CNAME`](CNAME) | Your domain, or delete it to serve from `<user>.github.io` |
| [`src/lib/visitor-filter.ts`](src/lib/visitor-filter.ts) and [its test](src/lib/__tests__/visitor-filter.test.ts) | `PRODUCTION_HOSTS`: the hosts whose visits get logged |
| [`instrumentation-client.ts`](instrumentation-client.ts), [`wrangler.jsonc`](wrangler.jsonc), [`posthog-proxy-worker.js`](posthog-proxy-worker.js) | PostHog's `api_host` and the proxy's route |
| [`src/lib/click-tracker.ts`](src/lib/click-tracker.ts) | `VERCEL_API_BASE`, where outbound link clicks are sent |
| [`scripts/sync-github.mjs`](scripts/sync-github.mjs), [`src/lib/github-config.ts`](src/lib/github-config.ts), [`src/components/sections/projects.tsx`](src/components/sections/projects.tsx), [`src/components/github/recently-shipped.tsx`](src/components/github/recently-shipped.tsx) | Your GitHub user: the snapshot, the stats cards, the star badges and the repos hidden from the feed |
| [`src/app/layout.tsx`](src/app/layout.tsx) | The Twitter `creator` handle |
| [`src/hooks/use-atlas-stats.ts`](src/hooks/use-atlas-stats.ts) | The Atlas data URL |
| [`public/`](public) | The resume PDF (named in `personal.resumeFile`), images, `og_image.png` and `manifest.json` |
| [`src/content/gated/`](src/content/gated) and [`src/lib/gated-reports.ts`](src/lib/gated-reports.ts) | The keyed briefs. Delete mine. |

Then `git grep -n -e shravanrevanna -e myselfshravan -e Shravan` finds what's left.

## Project layout

```text
src/app/                   layout (SEO from the JSON), page, view/[slug] briefs, robots, sitemap
src/components/sections/   hero (terminal + AI), projects, writing, github, skills, work, contact
src/components/ui/         shadcn/ui primitives
src/hooks/                 use-llm-chat, use-atlas-stats, use-section-tracker, use-blog-highlight
src/lib/llm/               groq-provider, chat-service, terminal-tools, system prompt (index.ts)
src/lib/                   portfolio-data.json, github-repos.json, analytics, firebase, visitor-filter
src/content/gated/         the keyed briefs' HTML
scripts/sync-github.mjs    GitHub snapshot, refreshed on every deploy
posthog-proxy-worker.js    analytics proxy (Cloudflare Worker, see wrangler.jsonc)
api/track-external.js      outbound link clicks (Vercel function)
instrumentation-client.ts  PostHog setup
public/                    resume, images, og_image.png
blog/                      submodule: Markdown backup of the blog (the build doesn't need it)
old_portfolio/             the previous static site, kept for reference
```

## Deploy and CI

- [`nextjs.yml`](.github/workflows/nextjs.yml) deploys every push to `main`: install, test, refresh the GitHub snapshot, build with the repo's secrets, publish `out/` to GitHub Pages.
- [`ci.yml`](.github/workflows/ci.yml) checks every push and pull request with no secrets: install, test, build with placeholder keys, and confirm the export contains `out/index.html`.
- The PostHog proxy is a separate Cloudflare Worker, deployed with Wrangler from `wrangler.jsonc`.
- Outbound link clicks go to a Vercel function, [`api/track-external.js`](api/track-external.js), at the URL in `src/lib/click-tracker.ts`. It writes to Firestore as a service account, so its Vercel env needs `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` and `FIREBASE_PRIVATE_KEY`.

## License

The code is MIT: see [LICENSE](LICENSE). The content is © Shravan Revanna, all rights reserved: the text, photos, resume, the project data in `src/lib/portfolio-data.json`, the briefs in `src/content/gated/` and their assets in `public/content/`, and the `blog/` submodule. Fork the code, then swap in your own content.

## Contact

**Shravan Revanna**

- Website: [shravanrevanna.me](https://shravanrevanna.me)
- Email: [shravanrevanna@gmail.com](mailto:shravanrevanna@gmail.com)
- LinkedIn: [@shravanrevanna](https://linkedin.com/in/shravanrevanna)
- GitHub: [@myselfshravan](https://github.com/myselfshravan)
