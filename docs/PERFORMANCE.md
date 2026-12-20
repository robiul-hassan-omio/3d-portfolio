# Browser performance · December 20, 2026

[Capture gallery](evidence/index.html) · [Desktop](evidence/final.json) · [Low tier](evidence/phone.json) · [Resource sizes](evidence/production-requests.json) · [Lighthouse](evidence/lighthouse.json)

## Release samples

[Production measurements](evidence/production.json) span seven readings in the showroom and seven through the first tour stop, spaced 790 ms apart. A separate local pass came in below the target. We did not isolate the cause of the lower readings.

| Budget | Observation | Assessment |
|---|---|---|
| Initial JS ≤150 KB gzip | 137,326 bytes on the home route before 3D | Within budget |
| Truck ≤1.5 MB | 314,008 bytes, meshopt, 23,110 triangles | Within size budget. Original model retained by request |
| Initial 3D assets ≤5 MB | Single GLB, 314,008 bytes. All 24 resource bodies through showroom interaction total 2,355,141 bytes decoded | Within budget |
| Desktop ≥60 FPS | Hosted 68–75 in both scenes. Latest local 75 / 69, earlier 35 / 42 | Variable across runs |
| Desktop ≤150 calls and ≤300k triangles | Hosted peaks 64 calls / 47,484 triangles in the showroom and 47 / 48,508 driving | Passed in these samples |
| Low tier ≤80 calls and ≤100k triangles | 33 / 23,166 in the showroom and 70 / 46,500 at the skills pump | Passed in desktop emulation |
| Low tier ≥30 FPS on a 2 GB phone | 75 in both narrow viewport samples on desktop hardware | Physical test outstanding |
| GPU memory around 300 MB | No reliable total available. Desktop JS heap samples were 16 MB and 34 MB | Unverified |
| Textures ≤1024 px or 512 on low tier | Title maps capped at 1024 or 512. Procedural materials and textureless truck | Owner uploads need separate review. No KTX2 texture assets supplied |

Playwright ran the production build in headless Chrome on Windows at 1360 × 820, using the PC's AMD Radeon graphics. The low-tier test used a 390 × 844 viewport with reduced motion. The renderer samples over approximately 0.7 s. A single frame count can vary with particles, quality, speed, view and reflection. These are snapshots, not worst-case or sustained results.

The test gzips each JavaScript response and totals scripts present at initial navigation separately from all requested JS by the showroom capture. The latter reached 512,131 bytes. The hosted drive measured 721,585 encoded resource bytes by the showroom and 1,545,098 through the skills stop, including the earlier requests. Resource Timing counts subresource bodies, excluding the main document, headers and runtime allocations. HTML, JS and GLB sizes should not be added to those totals a second time.

## Milestone history

Scene columns show **FPS / calls / triangles / JavaScript heap MB**. The two JS columns are gzip bytes. A dash indicates no scene or no measurement. M1–M5 used software rendering and missed the frame-rate target. From M6 the runner used hardware acceleration. The large jump reflects the renderer change. Compare stages only within the same setup.

| Gate | Initial JS | JS through showroom | Showroom | Driving or stop |
|---|---:|---:|---|---|
| [M0](evidence/M0.json) | 134348 | 134348 | — | — |
| [M1](evidence/M1.json) | 135436 | 497520 | 3 / 62 / 46284 / 13 | — |
| [M2](evidence/M2.json) | 135509 | 497795 | 3 / 62 / 46284 / 13 | 1 / 41 / 41612 / 28 |
| [M3](evidence/M3.json) | 135509 | 497792 | 3 / 31 / 23144 / 16 | 1 / 46 / 42526 / 25 |
| [M4](evidence/M4.json) | 136704 | 499062 | 3 / 62 / 46284 / 13 | 1 / 46 / 42526 / 30 |
| [M5](evidence/M5.json) | 136705 | 506366 | 3 / 62 / 46284 / 13 | 1 / 46 / 42526 / 33 |
| [M6](evidence/M6.json) | 136702 | 507408 | 75 / 64 / 46964 / 14 | 75 / 45 / 42486 / 33 |
| [M7](evidence/M7.json) | 136733 | 510828 | 75 / 64 / 47484 / 16 | 75 / 45 / 42486 / 30 |
| [M8](evidence/M8.json) | 136762 | 510862 | 75 / 64 / 47004 / 14 | 75 / 45 / 42486 / 34 |
| [M9](evidence/M9.json) | 136807 | 511021 | 75 / 64 / 47444 / 17 | 69 / 45 / 42486 / 29 |
| [final](evidence/final.json) | 137326 | 512131 | 75 / 64 / 47444 / 16 | 69 / 46 / 42542 / 34 |
| [phone](evidence/phone.json) | — | — | 75 / 32 / 23146 / 18 | 75 / 70 / 46520 / 26 |

## Lighthouse mobile

One local Lighthouse CI run per route from the prior release, before the camera and account changes. Both scored 98 performance, 100 accessibility, 100 best practices and 100 SEO. Home measured 1.2 s first paint of content and About 1.4 s. Both measured 2.4 s largest contentful paint, 50 ms total blocking time and zero layout shift. The mobile home score measures the lightweight entry before the visitor starts 3D. It does not measure gameplay, account flows or deployed networking.

## Repeat the checks

In PowerShell from the project root, with ports 3889 and 3000 free, run the following.

```powershell
pnpm.cmd gate final
pnpm.cmd exec lhci autorun
```

The gate updates stage JSON and screenshots in docs/evidence. Lighthouse writes raw reports to .lighthouseci. The summary here and the separate recorded-drive measurements are snapshots from the handoff. For the remaining device check, run /?stats on a real 2 GB phone, enter 3D, drive the complete tour, return and repeat for ten minutes. Record FPS at the busiest stop, thermal slowdown and crashes. Profile GPU allocations with the target platform's tools. Add a manual keyboard, touch and screen-reader review before publication.
