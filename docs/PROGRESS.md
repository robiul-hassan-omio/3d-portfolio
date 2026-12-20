# Build journal · December 20, 2026

The local production gate passed after the chase camera, login and music changes. [Gallery](evidence/index.html) · [Performance](PERFORMANCE.md) · [Requirement ledger](TRACEABILITY.md) · [Release checklist](OWNER-TODO.md)

## Admin sign-in update

The owner confirmed their pending signup and requested password-only access. The account was confirmed and assigned the single owner role. Public setup is closed. This supersedes the earlier setup and TOTP instructions below.

## Milestones

Each milestone passed its then-current local checks for lint, strict types, unit tests, SQL fixtures, build and Chrome. Early software rendering missed the FPS target. The [measurement history](PERFORMANCE.md) keeps those results. The final suite covers more flows than the early gates.

| Stage | Delivered | Evidence |
|---|---|---|
| A | Reused existing F-100, manifest, Blender files and part demo | [Vehicle notes](../assets/f100/NOTES.md) |
| M0 | Next project, typed controls, migration and CI | [Baseline](evidence/M0.json) |
| M1 | Title depth, orbit, showroom, floor, paint and intro | [Orbit](evidence/final-orbit.png) |
| M2 | Physics vehicle, desert park, props and chase camera | [Drive](evidence/final-park.png) |
| M3 | Pump stops, steering assistance, timed tour and skills cargo | [Skills](evidence/final-skills.png) |
| M4 | Editor, local draft, versioned content, access checks and analytics | [Editor](evidence/admin.png) |
| M5 | Pip and Spark, controls and dialogue | [Guide](evidence/final-guide.png) |
| M6 | Synthesized music, vehicle sounds and mute | [Audio test](../tests/home.spec.ts) |
| M7 | Mobile arrival, adaptive quality, touch and safe effects | [Phone](evidence/phone.json) |
| M8 | Visitor login UI, gated courses and restricted lesson API | [Course view](evidence/courses.png) |
| M9 | Work, About, Contact, Privacy, garage, CI, deployment settings and release review | [Work](evidence/work.png) · [Audit](evidence/lighthouse.json) |

## Final verification

- Eight Vitest checks and ten Playwright tests passed. The isolated SQL test covered the migration, first-owner claim, publication and table access. ESLint, strict TypeScript and the production build passed.
- Chrome drove the complete automatic itinerary, tested sound state and guide, mobile UI, local editor undo and draft, public pages, the original garage ignition, guest API behavior, scroll and pointer input. The revised hose is visible in the [project capture](evidence/final-project.png). The resource sample includes a separate drive from entry to skills.
- The preserved model passed the name and meshopt checks in scripts/asset.mjs. The 23,110 triangles follow the owner's reuse request. The alternate 20,000 target was superseded.

## Hosted release and remaining scope

- The [recorded drive](evidence/walkthrough.mp4) includes the default soundtrack. Two browser tests measured actual audio output and checked saved mute on the local build and on the live site. One simulated a browser requiring a gesture. The previous GitHub Actions run passed including Lighthouse before this music update.
- The public Vercel deployment is https://3d-portfolio-sand-beta.vercel.app. The direct drive route reached Harvest Gold four times in four fresh live page loads. The camera now reads the interpolated chassis, ignores unmounted colliders and avoids nearby props. Continuous idle vibration is disabled on the site. The garage retains the authored clips.
- Applied the migration to a new Supabase project. Seven tables have RLS. Auth uses exact production redirects, email confirmation and TOTP. Production checks verified the owner signup form, password and email-link options and HTTP 403 on unauthenticated admin and course requests. No owner claim was submitted. Actual email delivery, OAuth, TOTP, uploads, publishing and analytics still need owner testing. Vercel's GitHub connection was denied, so updates currently use the CLI. The public repository omits private comparison images and credentials.
- Example projects, contact details, lesson content, biography and audio or artwork choices need the owner's review. The contact page copies a draft until a real address is configured.
- A real 2 GB phone, GPU allocation measurements, long sessions, speaker tuning and manual accessibility review are still outstanding.
- The [decisions](DECISIONS.md) explain procedural effects, timeline and sprite choices. Controls stay visible after entry. The scene transition fades through black. Cards use scroll thresholds. Model placement follows slots and some timing and art constants remain in source. See [all 266 rows](TRACEABILITY.md) for individual limits.

For a future run, start from [Windows setup](SETUP.md), run `pnpm.cmd gate final` and `pnpm.cmd exec lhci autorun`, then update the handoff measurements after reviewing the captures.
