You are building an entire project in ONE continuous autonomous run: first a 3D truck in Blender, then a full 3D portfolio website. Do not stop between steps and do not ask for approval. It does not matter how long it takes. Your first action is to read, in this order: docs/BRIEF.md (the owner's full brief, the source of truth for every feature), every image/video under docs/reference/ (truck, lighting, zones, guide-character), and reference/folio-2019-master/ (architecture reference only). Your second action is to save the section "PROJECT RULES" below, verbatim, as AGENTS.md in the project root (overwrite any existing one), so the rules survive if your context resets. If you run low on context, save state in docs/PROGRESS.md (done, in progress, next, decisions) and continue from it.

=====================================================
PROJECT RULES (save verbatim as AGENTS.md)
=====================================================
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
=====================================================
END OF PROJECT RULES
=====================================================

PART A: THE TRUCK (do this first; do not start Part B until every QA item below is PASS or its gap is documented)

ROLE
You are a senior low-poly hard-surface vehicle artist and technical artist: Blender 4.2 LTS (bpy), glTF/GLB, and lightweight models for three.js / React Three Fiber that run on 2 GB RAM devices.

GOAL
Recreate the low-poly Ford F-100 pickup (mid-1950s style) from docs/reference/truck/ as a faithful match: silhouette, proportions, soft toy-like shading, palette, details, idle shake and smoke. Model everything from scratch with bpy. Do NOT download, import or trace any existing 3D model.

HARD RULES
1. View every image and video in docs/reference/truck/ first. Extract frames from the video (ffmpeg or Python). We only have a side view (slightly top-down, not truly orthographic, so correct for the tilt) and a 3/4 view. Front, rear and underside are NOT provided: infer them from the visible views and period-correct F-100 knowledge, mark them "inferred" in NOTES.md, and do not stop.
2. Never claim a match you have not verified by viewing your renders against the references.
3. Do not ask questions. Decide, record decisions in NOTES.md, and keep working until the QA checklist passes.
4. Everything is built by ONE reproducible script, build_f100.py, run with `blender -b -P build_f100.py`. Find blender.exe (PATH, then C:\Program Files\Blender Foundation\; otherwise winget install BlenderFoundation.Blender). If Blender cannot run here, keep the script, use a simple placeholder truck so Part B can continue, and log exact steps in docs/OWNER-TODO.md.
5. Work in ./output (keep every iteration's renders in ./output/iterations/). Copy final files into assets/ when done.

PHASE 0: ANALYSIS (write NOTES.md BEFORE modeling)
- Identify the F-100 generation/year and explain how you decided.
- From the side view, measure in pixels and record as ratios to wheel diameter: wheelbase, overall length, height, hood length, cab length, bed length, ground clearance. Repeat from the 3/4 view where possible.
- Sample dominant colors with Python and list a hex code for every material (body, chrome, glass, tire, hubcap, lights, bed).
- List every visible detail (grille bar, crest, bumpers, handles, rails, badges, exhaust).
- Write the style rules: a SOFT, pillowy, chunky toy-like style, not crisp sheet metal.

PHASE 1: BLOCKOUT AND SILHOUETTE
- Units: 1 Blender unit = 1 m, Z up, truck FRONT faces -Y, origin at ground level centered between the axles. Real-world size about 4.9 x 1.8 x 1.7 m, adjusted to match the reference.
- Block out the major masses. Render with cameras matched to the side and 3/4 references (same angle, framing, focal length). Crop, overlay on the reference and compute silhouette IoU. Iterate until side IoU >= 0.92 and 3/4 IoU >= 0.90.

PHASE 2: SHAPE AND DETAIL (a previous attempt failed here: be careful)
- Hood, fenders and cab swell outward and blend into each other. Use light subdivision/bevels with smooth normals, thick rounded roof edges, no sharp creases or panel seams.
- Hood: two soft longitudinal bulges flowing from the fenders plus a small chrome crest at the front. No thin crease line.
- Front and rear fenders: big, bulbous, thick-lipped wheel arches; rear fenders are rounded flares that bulge out past the bed walls. The front fender wraps over the headlight in one soft surface, with no pinched corner or notch.
- Front end: small, low grille with one thin horizontal chrome bar, small softly glowing headlights at the grille ends with no hard thick rim. Thin soft-silver bumper.
- Cab: short and round, large rounded side windows with a thin chrome frame, near-black windshield glass with a subtle gradient.
- Bed: thin soft-silver rails, smooth rounded wheel-well humps.
- Wheels: deep dished chrome hubcaps, chunky dark tires.
- Interior and underbody: keep minimal (a dark seat silhouette, frame and axles only). Spend polygons on the silhouette.

PHASE 3: MATERIALS AND LOOK
- Max 10 glTF-safe Principled BSDF materials from the sampled palette. Body: warm amber-mustard (less green/olive than a typical yellow), satin (roughness about 0.45 to 0.55, light clearcoat), no hard white specular hot spots. Chrome: thin, soft gray-silver, metallic, roughness about 0.2 to 0.25. Glass is a separate material. Headlights and taillights are separate EMISSIVE materials so code can toggle them.
- No image textures unless needed (one atlas, 1024 px max).
- Preview render: EEVEE, soft studio lighting, blue-indigo gradient backdrop like the Dribbble shot.

PHASE 4: GAME-READY STRUCTURE
- Truck_Root (empty) containing separate, exactly named objects: Body_Shell, Hood, Door_L, Door_R, Tailgate (origins at hinges), Bed, Bumper_Front, Bumper_Rear, Grille, Mirror_L/R, Glass_Windshield, Glass_Side_L/R, Glass_Rear, Headlight_L/R, Taillight_L/R, Exhaust, Interior, Chassis_Underbody, Wheel_FL/FR/RL/RR (origin exactly at the axle center, spin axis local X), SteerPivot_FL/FR.
- Empties: Anchor_Exhaust, Anchor_Headlight_L/R (pointing forward), Anchor_Taillight_L/R, Anchor_Cabin, Anchor_Ground.
- Hidden collision proxies, each under 50 vertices, custom property collider=true: COL_Body, COL_Cabin, COL_Bed, COL_Wheel_FL/FR/RL/RR, COL_Full (one convex hull).
- Apply scale/rotation (scale 1, no negative scale), merge by distance, normals outward, no n-gons.
- BUDGET: visible truck 10,000 to 15,000 triangles (hard cap 20,000 with a written justification). Report triangles per part.

PHASE 5: ANIMATION (baked Actions exported as glTF clips)
- Idle_Shake: loopable, 10.4 s at 30 fps, a subtle, irregular, high-frequency vibration of the body group ONLY (about +-0.15 degrees rotation and +-3 mm position). Chassis and wheels stay still.
- Engine_Start: about 1.5 s stronger shake that settles into idle, headlights fade on.
- Hood_Open, Door_L_Open, Door_R_Open, Tailgate_Open as separate short clips.
- Wheel spin and steering are driven by code: verify the pivots with a test script.
- Smoke is not modeled. It is a three.js instanced effect at Anchor_Exhaust. Specify it in the manifest: dark charcoal low-poly chunks (12 to 20 faces, 3 to 4 size variants), dense and clustered close to the truck, spawned low at the rear, drifting back and up, slowly rotating, shrinking and fading over 1.5 to 2 s, starting about 2 s after engine start.

PHASE 6: EXPORT, MANIFEST, DEMO
- output/f100.blend (organized collections, named materials) and output/f100.glb (+Y up, modifiers applied, animations as separate clips, no cameras/lights), optimized with @gltf-transform (meshopt or Draco) to under 1.5 MB. Put key metadata in glTF extras.
- f100.manifest.json + TRUCK_SPEC.md: units, axes, forward direction, every part (id, displayName, selectable, actions, hinge/axis/limits, movable), materials, anchors, colliders, clips, states (OFF -> CRANKING -> IDLE, IDLE -> OFF), smoke parameters, headlight behavior, audio hooks.
- demo/index.html (three.js): hover highlight with tooltip, click to select with a side panel, per-part actions from the manifest (headlights toggle, body color palette, open/close doors/hood/tailgate, wheel spin), Start/Stop Engine, Toggle Colliders, and the smoke effect, with a blue-indigo gradient background and glossy blurred floor.
- Re-import the GLB in a headless Blender check and confirm object names, animation names, material count and triangle count.

PHASE 7: VERIFICATION LOOP (after EVERY phase and at the end)
- Render the same angles as each reference at 1920x1080. Save output/compare/<view>_ref_vs_mine.png (side by side), an overlay and a silhouette diff. List every visible difference (proportion, shape, color, missing detail), fix them, repeat. At least 5 full loops.

QA CHECKLIST (report PASS/FAIL with evidence)
[ ] Side IoU >= 0.92 and 3/4 IoU >= 0.90
[ ] Soft, pillowy shapes: no sharp creases, pinched fender corner or panel seams
[ ] Palette matches the sampled hexes, satin paint, soft chrome
[ ] Every part named and separate; wheel pivots at axle centers
[ ] Triangle and material counts within budget; .glb under 1.5 MB
[ ] Animations present and loop cleanly; GLB re-imports correctly
[ ] Manifest and demo work

When every item passes (or its remaining gap is documented), copy the final files into assets/f100/ (f100.glb, f100.manifest.json, TRUCK_SPEC.md) and assets/source/ (f100.blend, build_f100.py) and continue to Part B.

PART B: THE WEBSITE
Build EVERYTHING in docs/BRIEF.md, following every rule in AGENTS.md.

1. PLAN: create docs/TRACEABILITY.md with one row per individual requirement in the brief and in this prompt (ID, requirement, files, how verified, status), plus docs/DECISIONS.md, docs/ASSUMPTIONS.md, docs/OWNER-TODO.md and docs/PROGRESS.md. Nothing in the brief may be missing.

2. BUILD IN THIS ORDER, committing and verifying at each milestone:

M0 FOUNDATION: scaffold, lint, tests, CI, typed SiteConfig, Supabase migrations with RLS, beginner Windows docs/SETUP.md.

M1 SHOWROOM: 3-triangle nuclear-logo loader as the global loading indicator; 2D nuclear-explosion intro that goes to black like a movie; camera starting at the front-left wheel, then moving to the side-corner angle; rotating truck; black reflective floor; two flashing studio lights; headlight flare and screen-shine effect when the camera looks into a light (use docs/reference/lighting as the look reference: bloom + anamorphic streak + cheap fake volumetric cone driven by the dot product of camera direction and headlight direction, not real volumetrics); Spider-Verse-style comic FX around the truck outline (halftone, outline shader, stepped 2D lightning/impact frames, mixed 2D and 3D) with a photosensitive-safe mode; shiny glass; exhaust smoke; scroll-driven cards that fly around the truck (grow, pass the center, shrink, vanish) instead of zooming; 3D skill names (JS, CSS, HTML...) along the road blended with the floor; faint bottom-center hint ("drag or click"); drag to orbit (left drag, not click); click/right-click/middle-click on the truck goes to the next phase; music starts at "Enter" after loading.
HERO NAME (required): show the owner's name, ROBIUL HASSAN OMIO, as a huge, stylish display title in the main showroom scene.
- It must be a real 3D object in the scene, placed behind the truck, so depth testing makes the truck correctly cover the letters wherever the truck, the rotating camera or the orbit angle makes them overlap. The text always passes BEHIND the truck body and never in front of it.
- Keep the text group on the far side of the truck relative to the camera: ease it around with the camera azimuth (smoothed, with a slight parallax lag) so it stays behind, and keep depthTest and depthWrite correct. Set renderOrder so transparent glass and the reflective floor blend correctly, and let the glossy floor reflect the text too. Seeing the text through the truck's windows is fine.
- Prefer SDF text (troika via drei Text) for performance. Use extruded Text3D only if it fits the triangle budget.
- Style: wide bold display typeface from a locally bundled open-license font, subtle metallic or gradient fill with a thin outline, glow that reacts to the studio light flashes, compatible with the comic/halftone FX, letter-by-letter reveal after the intro blackout (GSAP), gentle idle float. Scroll cards must not clash with it (cards pass in front or around it and fade).
- Responsive: on narrow screens stack it as ROBIUL HASSAN / OMIO and size it to stay big and readable. Include a real visually hidden <h1> for accessibility and SEO.
- Admin-tweakable: text content, font, size, color/gradient, outline, glow strength, distance behind the truck, height, opacity, parallax, visibility, reveal animation. Low-tier devices get a simplified version (no glow pass).
- Verify with Playwright screenshots at several truck rotations and camera angles that show the truck covering the text.

M2 WORLD: cinematic transition (the showroom effects fade away, the truck turns to face its start direction, the floor transitions into the world, UI and navbar transition too); drivable world; realistic suspension, body roll opposite to turning, weight transfer and momentum, drift with tire skid marks, nitro (Shift), honk (H), jump (Space), mute (M), tire-slap on landing, crash effects scaled by impact strength, invisible boundaries and respawn, a third-person camera that eases and widens with speed and steering, a smooth movie-style camera turn when W/A/S/D starts, a key-controls overlay like the reference, ignition (starting the car on arrow key) with a cartoonish-but-realistic start sound; a back button to return to the showroom; playable props with real physics (bowling-ball-and-pins style, ramp, football, blocks, trees, a funny whistle) that the admin can replace by importing their own models.

M3 ZONES: round (not big) project areas; cute low-poly fuel-pump zones that pop up from the ground with a ring; a "press Space" prompt; the hose connects to the truck; cinematic ground-level side camera; a billboard that appears and shows CMS-driven projects (no long billboard road); no jumping inside zones; a special auto-tour button that drives the truck through every project and skill with short timed pauses to read headlines; a skills navbar action that sends the truck to a floating-UI zone where low-poly 3D logos (JS, React, Next, Python...) drop from above into the truck bed; futuristic spawn-from-ground pillars/boards/containers that the admin can import and edit. Use docs/reference/zones/start-pad.png only as an idea reference and make the layout clearly different from Bruno's.

M4 ADMIN AND PERSISTENCE: /admin with the full security in AGENTS.md; schema-generated tweak panels for EVERY parameter (colors of truck, floor, environment, headlights; lights and angles; camera framing and sliding; physics damping, tire grip, suspension springs; effects; audio; hero name; props); live preview; draft/publish/versioning/reset-to-default saved in Supabase and shown exactly to visitors after publishing; content CRUD (projects, skills, cards with photos/text, props, models) with Storage uploads and validation; debug/third-person camera inspector; optional floating labeled truck-parts overlay (hidden by default, sci-fi blinking text via Motion); analytics dashboard with modern charts (visits over time, pie breakdowns by country/device/browser, top pages, funnel, live visitors, Web Vitals, FPS tier distribution, errors); user management and audit log; typical admin-panel features of good products (search, bulk edit, import/export config, undo/redo, activity feed).

M5 GUIDE CHARACTER: use docs/reference/guide-character/cat.png only as a style reference (tiny black pixel-art cat with pointed ears and white slit eyes). Draw an ORIGINAL pixel-art sprite sheet in a similar spirit with a distinct design (do not trace or copy it): idle, blink, walk, sleep, talk. Swappable via config. Dialogue with typewriter blips (original synthesized sound), tour guide and controls help, a start button that begins the auto tour, and the 3-click alternate character with moods that change with the conversation (original art). The owner will drop in final art later.

M6 AUDIO: layered engine by RPM and load, impact tiers by collision strength (the strongest is crash plus glass break, still smooth and pleasant), brakes, tire squeal and drift, gravel/rock rumble, tire slap on landing, honk, wind, cartoonish-realistic ignition, ambient and calm music that starts at "Enter" (soft and comforting, fewer beats), synthesized fallbacks, mute persisted, spatial where useful.

M7 MOBILE AND PERFORMANCE: touch joystick and buttons, mobile-first UI and animations, quality tiers, 2 GB RAM budget, asset streaming, render pausing, disposal, instancing, KTX2/Draco/meshopt pipeline. Measure against every budget in AGENTS.md and show the numbers.

M8 VISITOR AUTH AND COURSES: Google/GitHub/Facebook/email login that only gates courses and related UI, with the security in AGENTS.md.

M9 HARDENING AND DEPLOY: Playwright end-to-end tests, Lighthouse CI, security review, Vercel config. Also build the home, about, contact and other pages a professional portfolio needs, each with its own signature animation, all consistent with the 3D experience.

3. GATES: at each milestone run lint, typecheck, unit tests, Playwright with screenshots and build, and measure FPS, draw calls, triangles, memory and bundle size against the budgets. Fix failures before moving on. Update docs/PROGRESS.md and the status column in docs/TRACEABILITY.md.

4. BLOCKERS: anything only the owner can supply (Supabase project, OAuth credentials, API keys, final audio, final artwork) must not stop you. Use env placeholders and clearly labeled stand-ins, build so swapping in the real asset is a one-line config change, and write exact beginner steps in docs/OWNER-TODO.md.

5. DONE means every row in docs/TRACEABILITY.md is done and verified, or explicitly marked with the reason it could not be done. Do not declare completion before that. Finish with a final report: what was built, measured performance vs budgets, what the owner must do (docs/OWNER-TODO.md), and known gaps.