# F-100 | Correction report

Compare all passes (private review) · Final board (private review) · Hood and roof (private review) · Exhaust timing (private review) · [3D demo](demo/index.html) · [Web video](previews/web-startup.mp4) · [Integration guide](TRUCK_SPEC.md)

The final truck has **23,110 visible triangles**. Estimated silhouette overlap with the supplied stills rose from 0.929 to **0.947** at three-quarter view and from 0.916 to **0.950** in the elevated side view. Both exceed the 0.90 target. The largest improvement came from lowering the bed edge and reshaping the rear flares. The measurements describe only the outer shape. They cannot establish an exact paint or lighting match.

## Camera and outline measurements

The renders use 1024 × 768 pixels and the same camera fit throughout. The nearly parallel bed rails and wheel alignment support an orthographic approximation. The stills do not identify a unique focal length. Azimuth runs from Blender −X toward −Y. Pixel coordinates start at top left.

| Camera | Azimuth | Elevation | Frame width | Ground origin in pixels |
| --- | ---: | ---: | ---: | --- |
| Three-quarter | 45.70° | 26.45° | 8.200 m | 536.5, 406.5 |
| Elevated side | 90.00° | 26.60° | 8.205 m | 537.7, 421.3 |

The side reference spans approximately x = 236–849, or 613 px. Elevation leaves dimensions along the length unchanged. Dividing the visible vertical tire diameter of about 76–78 px by cos(26.6°) gives 85–87 px, consistent with its horizontal span. The tire tops are partly hidden. Allow a few pixels of uncertainty in the marked boundaries.

| Feature | Side measurement | Share of total length |
| --- | --- | ---: |
| Axle spacing | x = 351–723 | 60.7% |
| Tire diameter | about 84–88 px | 13.7–14.4% |
| Nose to windshield base | x = 236–415 | 29.2% |
| Cab | x = 415–588 | 28.2% |
| Bed and rear | x = 588–849 | 42.6% |

The final asset measures 5.017 × 1.941 × 1.892 m in length, width and height. The retained 2.980 m wheelbase is 59.4% of that length. The 0.708 m tires are 14.1%. The bed and bumper account for some of the discrepancy in overall length.

## Comparison log

Each board includes the reference, the render, a 50% overlay and edge differences. The reference masks use hand-traced outlines. The render masks combine the projected vehicle triangles at pixel centers. IoU divides intersecting pixels by the union and excludes smoke, shadows, background, lighting and reflections. Orange marks the reference and cyan marks the render. Subdued interior edges help compare details and are excluded from the score. Three decimal places distinguish nearby measurements, and small changes fall within tracing uncertainty.

| Board | ¾ IoU | Side IoU | Triangles | Visible difference |
| --- | ---: | ---: | ---: | --- |
| 00 · Camera baseline (private review) | 0.929 | 0.916 | 21,590 | The original model has a tall bed wall, a sharp shoulder over the lamp and a pronounced center line. |
| 01 · Soft surfaces (private review) | 0.929 | 0.918 | 20,492 | The main surfaces are rounder. A narrow hood line and a hard crease at the lamp corner remain. |
| 02 · Hood and crest (private review) | 0.931 | 0.926 | 20,990 | The twin rises replace the single fine ridge. The arch is still shallow and the grille sits high. |
| 03 · Front fenders and arch lips (private review) | 0.930 | 0.926 | 21,686 | The front arch has a thicker lip. The lamp recess still meets the outside corner at an angle. |
| 04 · Grille, lights and corners (private review) | 0.929 | 0.932 | 21,926 | The corner above the lamp now rolls into the fender. The bumper ends and grille surround still project farther than the reference. |
| 05 · Cab and glazing (private review) | 0.930 | 0.930 | 21,686 | The cab is shorter and its glazing is darker. The roof crown sits slightly high and the rear rail is still high. |
| 06 · Bed and rear flares (private review) | 0.946 | 0.947 | 22,150 | The bed edge is closer to the reference. The interior humps show more clearly, and the tail projects a little farther. |
| 07 · Paint and trim (private review) | 0.947 | 0.950 | 22,150 | The trim is softer. The door remains slightly brighter and the hood highlight falls farther forward. |
| 08 · Wheels (private review) | 0.947 | 0.950 | 23,110 | The tire outline stays close. The deeper hubs reflect darker blue bands than the reference wheels. |
| 09 · Exhaust (private review) | 0.947 | 0.950 | 23,110 | The exhaust clears the tail between 2.4 and 2.6 seconds. The cluster stays denser and individual puffs follow different paths. |
| 10 · Studio and floor (private review) | 0.947 | 0.950 | 23,110 | The roof highlight is broader. The front bumper ends, rear bed edge and light patches on the floor still differ. |

Raw pixel counts, outlines and cameras (private review) · Earlier exhaust pass (private review) · Earlier exhaust timing (private review)

Pass 09 shows the idle at four seconds. The board was refreshed after a timing adjustment with the final studio lighting. Pass 10 uses frame zero for a clear silhouette. The final render also includes the reduced bevel on the two grille inserts. The [close view](previews/hood-and-roof.png) shows the rounded fender corner above the lamp, separate grille and softened twin hood rises. The original has a finer center line. The front lip and the darker windshield remain visible differences.

## Materials

The following values are per-channel medians over 11 × 11 px areas in the three-quarter still and corresponding final Cycles image. Lighting, reflections and the small shifts in shape influence these samples. The warm reflection on the reference hood extends farther back than the highlight on this model.

| Area | Pixel center | Supplied sRGB | Final sRGB |
| --- | --- | --- | --- |
| Door | 557, 360 | #6E5711 | #755C04 |
| Hood | 426, 344 | #B99F52 | #A38113 |
| Front fender | 474, 388 | #AD8B1E | #987A21 |

| Material | Base sRGB | Roughness | Metallic |
| --- | --- | ---: | ---: |
| Harvest Gold | #C19D25 | 0.485 | 0.055 |
| Polished nickel | #B6BBC4 | 0.247 | 1 |
| Rubber | #141828 | 0.69 | 0 |
| Recess | #131323 | 0.48 | 0.28 |
| Midnight glass | #090D20 | 0.39 | 0 |
| Sealed beam | #FAEBD4 | 0.29 | 0.04 |
| Ruby | #A21C13 | 0.26 | 0.32 |
| Soot, procedural only | #343846 | 0.95 | 0 |

The paint coat weight is 0.073 and its roughness is 0.449. Glass uses a specular IOR level of 0.033. The web demo adjusts the paint to #C29714 and the trim to #BCC3CF for its ACES lighting. Its procedural environment, filtered reflection pass, soft shadows and lamp glow approximate Cycles. The web bed receives less indirect light and the trim has sharper highlights. The GLB contains seven materials and no image textures. Blender adds the exhaust and studio floor.

## Motion and interpretation

The supplied Aidin Shahi video runs about 10.37 s at 30 fps. The truck is already lit. The selected 1.5 s startup is simulated. Idle motion is repeatable, irregular and based on the requested range. The plain tailgate, small red lamps and opaque windows follow the agreed interpretation. The unseen rear glass, pipe and bumper profiles are estimates. No passenger compartment or opening animation is included.

Smoke starts at the low rear-right socket two seconds after starting. It becomes visible beyond the tail between 2.4 and 2.6 s in the comparison. The larger chunks form a more compact plume at three seconds. Each fades in 1.50–1.93 s. Blender winds down the emission to complete the loop. The browser emits continuously while idling. Individual particle paths vary. The clip has sound, and the demo provides audio hooks for the future sound files. The exported preview is silent.

## Delivery checks

| File | Size in bytes |
| --- | ---: |
| [f100.glb](f100.glb) | 314,008 |
| [f100.blend](../source/f100.blend) | 710,409 |
| [f100.manifest.json](f100.manifest.json) | 92,495 |
| [build_f100.py](../source/build_f100.py) | 62,285 |
| [Web preview](previews/web-startup.mp4) | 1,387,454 |

- Updated the existing builder and demo. The preceding manifest and this export share every part, anchor, collider and animation name. The interaction records are unchanged. All 73 visible meshes have a unique selection group across 77 part records and 28 assemblies.
- Headless Blender 5.3.0 rebuilt the GLB and manifest byte for byte in a second directory. Reopened the blend and checked all 53 actions for fake users. The 73 vehicle meshes passed manifold, positive volume, zero-area and n-gon checks. Closed parts overlap at mating surfaces, leaving some hidden faces.
- Peak idle displacement measured 2.952 mm and rotation 0.105°. The front-left axle stayed fixed. Idle translations at both loop ends coincided. The startup finished at the first idle position, lamps reached 2.85 at frame 350 and the wheel action rotated the axle.
- The glTF validator reported zero warnings and errors. Its one informational message concerns unsupported meshopt validation. Chrome decoded the compressed asset with MeshoptDecoder and counted 23,110 triangles. All eight proxies are hidden from the visible scene, with 8–32 vertices per proxy.
- Chrome ran the demo from local files and loaded it over HTTP. Tested startup, idle, shutdown, smoke clearance, lights, spin, collider display and part selection. Clicked the hood, left door, left headlight and front-left wheel. Checked hover, focus, clearing, orbit drag and phone-width hood selection.
- The web video samples the actual three.js scene at 30 fps over 312 frames, 800 × 600, with controls hidden.

## Views

[Front](previews/front.png) · [Side](previews/side.png) · [Back](previews/back.png) · [Top](previews/top.png) · [Three-quarter](previews/three-quarter.png) · [Elevated side](previews/side-elevated.png) · [Rear quarter](previews/rear-quarter.png) · [Clay](previews/clay.png) · [Startup off](previews/crank-off.png) · [Startup on](previews/crank-on.png) · [Idle](previews/idle.png) · [Web idle](previews/web-demo.png) · [Selection](previews/selection.png) · [Collider overlay](previews/web-colliders.png)
