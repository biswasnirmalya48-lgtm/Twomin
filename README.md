# TwoMin

**Live app:** https://portfolio-builder-kappa-seven.vercel.app

TwoMin helps you make a real portfolio page in about two minutes. Answer a few questions, upload a resume, or paste your GitHub link. Pick a look, edit the text, and publish a page with your own shareable link.

## What you can do

- **Build fast** — start from a short form, a resume PDF, or a GitHub profile.
- **AI draft** — turn your details into a clean portfolio draft. You can edit every part.
- **Five templates** — Editorial, Grid, Minimal, Brutalist, and Poster.
- **Make it yours** — choose a font, accent colour, and which sections to show.
- **Sections** — About, Skills, Projects, Experience, and Contact.
- **Publish** — get a public link like `/p/your-name` and a QR code for it.

## Tech stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Server:** Hono on Cloudflare Workers (also has a Vercel entry)
- **Database:** Cloudflare D1 (SQLite)
- **Sign-in:** Freebuff Auth
- **Files and AI:** `pdfjs-dist` and ApyHub for resume PDF text, any OpenAI-compatible AI API for drafting, `qrcode` for share links
- **Hosting:** Vercel (live link above) or Cloudflare Workers

## Run locally

```bash
npm install
npm run dev          # frontend on Vite
npm run dev:worker   # worker API with Wrangler
```

Copy `.env.example` to `.dev.vars` for the worker and fill in the values you need. The AI drafter and server-side resume PDF reader are optional. Without them, the app still works with manual input.

## Build

```bash
npm run build
```

This builds the client into `dist/client` and the worker into `dist/worker.js`.

## Deploy

- **Cloudflare Workers:** set the D1 binding `DB`, add secrets, then run `npx wrangler deploy`.
- **Vercel:** import the repo and deploy. The Vercel config builds the Vite frontend into `dist/client` and serves it with a single-page app rewrite. The Vercel deploy serves the frontend only. For sign-in, saving, and publishing, deploy the worker and D1 database on Cloudflare and add the worker environment variables.

## Project layout

```text
src/
  pages/             Landing, Build, Editor, Public portfolio, Dashboard
  templates/         Five portfolio templates
  components/        App shell and design picker
  lib/               API client, router, session, PDF helpers
shared/portfolio.ts  Shared types, validation, and scoring
worker/              Hono API, AI draft, PDF text, D1 access
wrangler.toml        Cloudflare Worker and D1 config
vercel.json          Vercel routes
```

## License

MIT License. Copyright (c) 2026 Nirmalya Biswas. See [LICENSE](LICENSE) for the full text.
