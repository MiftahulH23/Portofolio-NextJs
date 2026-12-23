# Miftahul Huda — Portfolio

Personal portfolio built with Next.js 16, Tailwind CSS v4, Motion, React Three Fiber, cmdk and Resend.
Production: https://miftahulhuda.vercel.app

The site has two ways in:

- **`/`: Bengkel Mesin.** A small island village at dusk that visitors explore by bicycle or on foot. W/↑ rides, S/↓ brakes, A/D steers, Shift sprints, F gets off or on, Space rings the bell, Enter talks to somebody or starts a game, and touch screens get on-screen buttons. Six areas open the profile, skills, experience, projects, education and contact cards, and eight two-sided boards show information from the content files. Nine residents tell about the portfolio in a few sentences each (`src/content/talks.ts`), among rice fields, oil palms, a mosque, food stalls, cargo trains, scooters and cars. There is a race against three riders (Dusk Race), a mail round (Post Run) and a puzzle (Data Flow); together they light six lanterns on the lake.
- **`/ringkas`: the compact version.** The same information as a dark bento page with a contact form, case studies and a ⌘K palette. It is meant for recruiters, search engines and devices without WebGL.

### How the island is built

- `src/world/workshop/`: pure TypeScript with no React or three. It covers the terrain and roads, the ride, the layout, the residents, the traffic, and the rules of the games, and it is unit-tested in Node. `src/world/` holds what it builds on: bike physics, collision and a small store.
- `src/components/workshop/`: React Three Fiber renderers that draw that state each frame, and the panels over them. The island drops to a light version by itself when the frame rate falls. `src/components/hud/` and `src/components/world/` hold smaller shared parts such as the touch controls, the card contents and the sounds.
- `public/models/`: models designed in Claude 3D Builds. Their sources are in `design/3d-builds/`, and `scripts/models/` converts and checks them. A model that fails to load is replaced by a plain shape.
- The 3D code and the models load only after "Start riding"; with a mouse the code is fetched while the visitor reads.

## Run locally

    npm install
    cp .env.example .env.local   # then fill in the values
    npm run dev

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:3000 |
| `npm run lint` | ESLint |
| `npm run test` | Unit & component tests (Vitest) |
| `npm run test:e2e` | Builds and runs Playwright smoke tests (contact form in dry-run mode) |
| `npm run build` | Production build |
| `node scripts/island-picture.mjs` | Re-renders `public/world/island.jpg` from the running dev server |
| `node scripts/share-picture.mjs` | Re-renders the picture shown when the site is shared |

The teleport hook `window.__workshop.tp(x, z, heading)` exists in development, and in production builds made with `NEXT_PUBLIC_E2E=1`, which the e2e config sets. It is never present in a normal production build.

## Environment

See `.env.example`. `RESEND_API_KEY` and `CONTACT_TO_EMAIL` are required for the contact form. Set the same variables in Vercel → Project Settings → Environment Variables (Production + Preview).

## Editing content

All text lives in `src/content/`:
- `en.ts`: English content (projects, experience, services…)
- `id.ts`: Indonesian overrides
- `ui.ts`: interface strings for both languages

Optional fields (`cvUrl`, `certifications`, a project's `caseStudy` fields and `gallery`) render only when filled in, so leave them empty rather than writing placeholders. Put the CV at `public/cv/Miftahul-Huda-CV.pdf` and set `personal.cvUrl` to `/cv/Miftahul-Huda-CV.pdf`. Put screenshots in `public/projects/<slug>/`. `npm run test` checks that every referenced file exists.

## Deploy

Pushing to `main` deploys production on Vercel. Other branches get preview deployments.
