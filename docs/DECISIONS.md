# Architecture decisions

## Delivery

The existing F-100 is the approved design. Its source, named objects, meshopt compression, studio demo and rest transforms stay intact. scripts/asset.mjs reads the GLB through glTF Transform, verifies the compression extension and named parts and copies the bytes. The running scene combines geometry sharing a material into batches. Axles, suspension and lamps stay separate. The first showroom uses no downloaded image textures. Generating KTX2 files for a textureless GLB would add a decoder without reducing its size. The shot on narrow phones is a locally rendered WebP until the user requests live 3D.

Next App Router keeps visitor pages, server-only access checks and API endpoints together. TypeScript is strict. pnpm pins dependencies. Tailwind, local CSS and a shadcn-style Button variant primitive handle layout and interaction. The browser needs no backend to explore, play audio or drive. An unconfigured admin sandbox is available on loopback only. Content examples reference actual features of this portfolio.

## Scene and motion

Three and React Three Fiber supply the renderer and scene lifecycle. The driving import brings in Rapier only on entry. Its fixed 60 Hz raycast controller uses the stored axle topology and chassis boxes, with a yaw assist for the route and recovery if blocked for 10.5 seconds. Physics updates run outside React. A low-frequency HUD reads state. The guide uses an original two-row SVG sprite sheet. SVG also handles the loader. No .riv source was supplied, so a Rive runtime is unnecessary for this art. Switch sheets through Guide settings.

The name is a depth-tested plane per line with a procedural letter texture and GSAP reveal. This permits local font loading, gradient, stroking and two triangles per line. Transparent planes use depth writes and alpha testing. Reflection uses a second camera and a small filtered target. Mobile uses the cheaper procedural floor and environment. The frame starts with the front-left wheel and eases out to orbit. GSAP owns the short camera ease and reveal, Lenis and ScrollTrigger handle scroll, Motion animates the cards, menu and labels. The design uses the same timeline system for the short authored moves. There is no Theatre editor timeline. No Spline object was needed. The lamp beam, sprite streaks, screen glow and halftone shell are drawn directly in the scene, avoiding a full-screen bloom composer. The Theatre and postprocessing packages are available for future sequences and remain outside the runtime import graph.

Drei PerformanceMonitor and local detect-gpu data help choose the quality level. Limit DPR, geometry, particle count, reflection and effects before cutting world interaction. The dev opt-in stats-gl overlay is available with ?stats. The browser cannot reliably report total GPU allocations. Use the instrumented counts and profile on target devices.

## Backend and quality

Supabase is the only remote backend. One version row owns content rows. Projects, skills, slides, props, models, cards, lessons and media use a discriminated kind. Snapshots let the owner restore drafts without deleting the previous publication. Next route handlers check sessions, role, MFA and Zod data and hold the server key. See SECURITY.md. The admin preview exchanges in-memory values only between same-origin parent and iframe. Inputs derive from the same bounds and defaults as the Zod schema.

Vitest checks configuration, model and route assumptions. PGlite tests SQL transaction behavior without remote writes. Playwright checks real production pages in Chrome. Lighthouse CI audits the entry experience. ESLint and Prettier are local project tools. GitHub Actions runs the gate. Vercel is configured for Next and pnpm. Cloudflare is optional and remains unconfigured.
