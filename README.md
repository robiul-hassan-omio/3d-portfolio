# OMIO / Drive

[Visit the portfolio](https://3d-portfolio-sand-beta.vercel.app) · [Sign in](https://3d-portfolio-sand-beta.vercel.app/login) · [Admin](https://3d-portfolio-sand-beta.vercel.app/admin)

An interactive portfolio for **Robiul Hassan Omio**. Rotate the original gold F-100, choose a finish, scroll the showroom, then enter a drivable desert circuit. Visit the four stops, play the sound sketch or inspect the original truck parts.

Music starts when the showroom finishes loading. If the browser pauses audio, tap, click or press a key to begin. Press M or use the sound control to mute. The site remembers your choice.

[Watch the live walkthrough with music](docs/evidence/walkthrough.mp4) · [Offline gallery](docs/evidence/index.html) · [Showroom](docs/evidence/final.png) · [Driving](docs/evidence/final-park.png) · [Mobile](docs/evidence/arrival.png) · [Local editor](docs/evidence/admin.png) · [Login](docs/evidence/live-login.png) · [Admin login](docs/evidence/owner-form.png)

## Start locally

Open PowerShell in this directory, with Node 24 LTS and pnpm 11.25 installed.

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

Visit http://localhost:3000. For a production performance check use `pnpm.cmd build` followed by `pnpm.cmd start`. Start with [Windows setup](docs/SETUP.md), then [owner checklist](docs/OWNER-TODO.md).

| Destination | Purpose |
|---|---|
| / | Showroom and world |
| /?stats | Renderer statistics |
| /?play | Direct drive |
| /?skills | Drive to the skills pad |
| /work | Interactive demonstrations |
| /garage/index.html | Original part inspector |
| /about, /contact, /privacy | Owner profile, contact and privacy controls |
| /login | Email and social sign-in options |
| /courses | Members' lessons |
| /admin | Owner tools or loopback-only local sandbox |

[Progress](docs/PROGRESS.md) · [Performance and evidence](docs/PERFORMANCE.md) · [Traceability](docs/TRACEABILITY.md) · [Security](docs/SECURITY.md) · [Decisions](docs/DECISIONS.md) · [Credits](docs/ATTRIBUTION.md)
