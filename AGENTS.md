## Mission
A world-class 3D portfolio for the owner, ROBIUL HASSAN OMIO. Phase A is a cinematic showroom: a rotating vintage Ford F-100 on a black reflective floor with a huge stylish name behind it. Phase B is a drivable low-poly world in the spirit of Bruno Simon's folio-2019 (but clearly original). Source of truth for features: docs/BRIEF.md.

## Owner context
The owner is a beginner on Windows. Explain in plain language, give exact PowerShell commands, and keep docs/SETUP.md and docs/OWNER-TODO.md current (install, env vars, Supabase setup, run, test, deploy).

## Stack (decided; justify each in docs/DECISIONS.md; do not swap without a written reason)
- Next.js App Router, React, TypeScript (strict), Tailwind, shadcn/ui, pnpm
- 3D: three.js, @react-three/fiber, drei, @react-three/rapier (raycast vehicle), @react-three/postprocessing, Theatre.js (lazy, for authored cinematic camera moves), gltf-transform in the asset pipeline (Draco or meshopt, KTX2 textures)
- Motion: GSAP + ScrollTrigger (scroll timelines), Lenis (smooth scroll), Motion/Framer Motion (UI), Rive (2D guide character), Lottie or SVG for the loader (whichever is lighter). Spline only if a specific piece justifies it.
- Backend: Supabase only (Postgres, Auth with Google/GitHub/Facebook + email and TOTP MFA, Storage, Row Level Security). No separate Bun/Elysia/Drizzle server: Next.js route handlers and server actions cover server logic. SQL migrations in /supabase/migrations, generated types.
- Quality and deploy: ESLint, Prettier, Vitest, Playwright, Lighthouse CI, GitHub Actions, Vercel (Cloudflare for DNS/CDN optional).
- Every library must earn its bytes. Lazy-load anything not needed for first paint.

## Architecture
- Config-driven: every tweakable value (colors, lights, camera, physics, damping, tire grip, suspension, effects, audio, hero name, props) lives in one Zod-typed SiteConfig with code defaults. Published config is stored in Supabase (versioned, draft/publish, reset-to-default per field, group and all). The admin UI is generated from the schema (label, min, max, step, group). Visitors load the published config from a cached endpoint and fall back to defaults if offline.
- Content (projects, skills, cards, billboard slides, props, models, media) lives in Supabase tables and Storage with admin CRUD.
- Showroom and World are lazy-loaded modules; fully dispose geometry, materials, textures and listeners on exit.
- No per-frame React re-renders: use refs, useFrame and transient stores. Physics and game state are separate from UI state.

## Performance (hard budgets; report measured numbers at every milestone)
- Must run smoothly on a 2 GB RAM phone. 60 fps on a mid desktop GPU; at least 30 fps on low-tier mobile.
- First-load JS at most 150 KB gzipped before 3D; 3D chunks load after first paint; world assets stream after "enter".
- Truck .glb at most 1.5 MB; first-load 3D assets at most 5 MB; textures at most 1024 px (512 on low tier), KTX2.
- Draw calls at most 150 desktop, 80 low tier; triangles at most 300k desktop, 100k low tier; GPU memory about 300 MB or less.
- Auto quality tiers (detect-gpu + drei PerformanceMonitor): dynamic DPR, effects off, smaller reflection, fewer particles. The admin can force a tier.
- Stop or throttle rendering when the tab is hidden, the canvas is covered by full-screen UI, or it is offscreen.
- Instancing for repeated props, pooled particles (smoke, sparks), ring-buffer skid marks, no per-frame allocations, reuse materials, at most one cheap or baked shadow plus a fake contact shadow.
- Reflective floor: low-res blurred reflection (0.25 to 0.5 scale) with a fake gradient + env-map fallback on low tier.
- Physics: fixed timestep, sleeping bodies, simple collider proxies only (COL_* from the manifest), continuous collision detection for the truck, invisible boundary walls plus a respawn volume so the truck never leaves the world.
- Dev overlay with FPS, draw calls, triangles, memory (stats-gl).

## Security
- /admin: Supabase Auth with email + password, mandatory TOTP MFA, role-based access stored server-side (never trusted from the client), Row Level Security on every table, service-role key server-only, no open admin signup (first admin via a one-time bootstrap token from an env var), rate limiting, audit log, CSP and security headers, Zod validation on every mutation, upload validation (type, size, triangle count), secrets only in .env.local (gitignored) with .env.example.
- Visitors: optional login (Google/GitHub/Facebook/email) that only gates courses and gated UI.
- Privacy: analytics without personal data (hashed visitor id), consent banner.

## Legal and originality
- folio-2019 is an architectural reference only: study how it handles physics, zones, controls and areas, then re-implement in TypeScript/R3F. Do not copy code verbatim, models, sounds or branding. Read its LICENSE and record it in docs/ATTRIBUTION.md. The result must look and feel original (different layout, props, palette, UI).
- No copyrighted characters, sounds or music (Omori, Spider-Verse, the Blender showcase reel, the BMW headlight photo). Build swappable placeholder systems (original pixel-art black cat, royalty-free/CC0 audio, synthesized fallback sounds) and record every license in docs/ATTRIBUTION.md. Style inspiration is fine (comic halftone, outline shader, stepped 2D impact frames). Fonts must be open-license (OFL) and bundled locally.
- The truck is a recreation of a Dribbble reference by Aidin Shahi. Credit him in docs/ATTRIBUTION.md and flag in docs/OWNER-TODO.md that the owner must confirm permission before publishing.

## UX rules
- Clean on arrival: loader, then intro, then showroom. No HUD clutter. A faint hint at bottom center ("drag or click"); UI hidden by default (navbar excepted) and slides up with scroll and interaction.
- Audio starts only after the first user gesture ("Enter"). M mutes; persist the setting.
- Controls: W/A/S/D or arrows, Shift boost/nitro, H horn, M mute, R reset, Space jump (disabled inside zones), touch joystick and buttons on mobile.
- Respect prefers-reduced-motion. Strobe and lightning effects need a photosensitive-safe mode and a toggle (nothing flashing above 3 Hz in safe mode).
- Fully responsive; mobile gets its own UI design, not a shrunken desktop one.

## Workflow
- Work autonomously from start to finish. Do not stop between milestones to ask for approval.
- Before coding: a short plan. At every milestone: run lint, typecheck, tests and build, take Playwright screenshots, measure performance vs the budgets, and fix anything failing before moving on.
- Never claim something works without evidence. Record known gaps honestly in docs/PROGRESS.md.
- Small commits with clear messages.
- If something is ambiguous, choose the best option, log it in docs/ASSUMPTIONS.md and keep going. Only stop for things that truly need the owner (accounts, API keys, secrets, files only they have). Log those in docs/OWNER-TODO.md and keep building around them.
