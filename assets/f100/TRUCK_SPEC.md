# F-100 | Integration guide

Open **demo/index.html** in a WebGL 2 browser. The truck starts parked with the engine off. Press **E** once and wait three seconds to see it crank, settle, light up and begin smoking. Press **E** again to stop. **L** controls headlights, **C** shows collision wireframes, **W** spins the wheels and **R** resets the view. Drag to orbit. Scroll or pinch to zoom. Click a part for controls.

[Studio image](previews/three-quarter.png) · Compare the supplied stills (private review) · [Web playback](previews/web-startup.mp4) · [Build report](REPORT.md)

## Scale and hierarchy

All values below use glTF coordinates in metres. **−X points forward, +Y points up, +Z points to the driver's left.** Blender uses −X forward and +Z up. Convert Blender (x, y, z) to (x, z, −y). Dimensions are 5.017 m long × 1.941 m wide × 1.892 m tall. The 2.980 m wheelbase straddles the origin. Bounds in XYZ order run from (−2.526, 0, −0.970441) to (2.491, 1.892, 0.970441).

Use `ANCHOR_origin_ground` to place or steer the whole truck. It sits on the ground halfway between the axles. The `Suspension` node carries the sprung body. The four wheel pivots are its siblings, so the tires stay planted at idle.

| Group | What to find |
| --- | --- |
| Cab and nose | `body`, `hood`, `hood_badge`, `hood_rib`, `nose`, `door_L/R`, `door_handle_L/R` |
| Glass | Curved `windshield`, `window_L/R`, `vent_divider_L/R`, trims and rear `backlight`. Glass is opaque. |
| Cargo | `bed` is the floor. `bed_front`, two sides, aprons, rails, wheel liners and `tailgate` complete the box. |
| Lighting and trim | `grille`, bezel, surround, bar, inserts, `headlight_L/R`, `taillight_L/R`, `front_bumper`, `rear_bumper`, running boards and sill trim |
| Running gear | `frame`, `exhaust_pipe`, `exhaust_throat`, four fenders and four `wheel_*` pivots with separate tire and hubcap meshes |

Suffixes FL, FR, RL and RR mean front left, front right, rear left and rear right. L/R in the table abbreviates two individual names. The manifest lists each exact name and rest pivot relative to the root. A movable part may inherit motion. Hood, door and tailgate meshes have separate origins, with no opening animations or modeled passenger compartment. Parent associated trim before adding opening mechanics.

## Part selection

[Selection preview](previews/selection.png) · [Hood and roof detail](previews/hood-and-roof.png)

Hover for a part name. Click or tap to select, then use **Focus** to frame it. The hood, cab and exhaust offer engine control. Each headlight can toggle the pair, and a wheel controls the spin preview for all four. Click the same part, click the background, press **Escape** or choose **×** to clear. **R** restores the default view. Dragging more than 5 CSS pixels or pinching changes the camera without selecting. Listen for `truck-selection` on `window`. The event detail is the target name or null.

The version 3 manifest describes 77 parts in 28 selectable assemblies. For example, `hood_badge`, `hood_rib` and `hood` all resolve to `hood`. The two soft rises are part of `hood`. The retained `hood_rib` is the short foot of the crest. The cab includes the rolled lip over the windshield. The 73 visible meshes each belong to exactly one group. Four wheel pivots are empty nodes and use the tire and hubcap as hit surfaces.

| Field | How to use it |
| --- | --- |
| `selection` | Read the scene, pointer tolerance, clearing rules, highlight styles and action catalog. |
| `parts[].interactions` | Deduplicate by `target`. Raycast against `hitMeshes` in the vehicle scene. Use the nearest hit, display `label`, follow `hover` and `click`, and resolve each action ID through `selection.actionCatalog`. |
| `hinge`, `axis`, `limits` | Null means no independent joint. Otherwise use the owner's hinge pivot in metres and unit axis in the rest frame, with right-hand positive angles in degrees. A continuous axle has no min or max. Check `hinge.enabled` before moving anything. |
| GLB node extras | `partId`, `selectionTarget` and `selectable` connect each node to its record. |

The wheel axles are live. The hood, doors and tailgate have **disabled advisory hinges**. Their directions and proposed travel limits are authoring suggestions for a future opening rig. They were not measured from the stills. Their current meshes remain closed. A highlight or a focus action never rotates them.

## How to add a new selectable part

1. Create a uniquely named mesh with the builder's `mesh()`, `loft()` or `box()` helper in a vehicle collection. For example, `mirror_L` automatically gets its own selection target with Focus and Clear.
2. To select it with the left door instead, return `"door_L"` for that name in `selection_target()`. Set its label in `display_name()` if needed. Choose action IDs from `policy["actionCatalog"]`. Add a joint only if the part has one.
3. Run the builder with `-- fast` and reload the demo. Check that the new mesh appears in exactly one group's `hitMeshes`. Hover, click, focus and clear it. Rebuilding also refreshes the offline copy.

## Playback

| Clip | Duration | Blender frames | Use |
| --- | --- | --- | --- |
| Idle_Shake | 10.4 s | 0–312 | Loop frames 0–311 at 30 fps. Frame 312 repeats frame 0. |
| Engine_Start | 1.5 s | 330–375 | Play once, then switch immediately to idle. |
| Wheel_Spin | 1 s | 390–420 | Optional loop at one revolution per second. Independent of engine state. |

Open **f100.blend** and press Space in the timeline for the reference idle. The studio exhaust is visible in the default loop. For startup or wheel spin, enter the frame numbers above or change the playback range. The NLA tracks share clip names across their targets. Additional Blender action names identify each secondary target. Use rendered mode for shader emission. The blend opens with lights on like the reference. The demo opens with lights off so startup is observable.

**OFF → CRANKING → IDLE → OFF.** Start sets the clock to zero, starts Engine_Start and clears the lamp override. At 1.5 seconds, switch to Idle_Shake. Stop may interrupt either active state. It stops body motion and new exhaust, switches off the lamps and lets old puffs disperse. The separate wheel preview stays active until toggled off.

`LampGain.scale.x` ramps from near zero to one between 0.21 and 0.66 seconds. Multiply this by 2.85 for the Sealed beam material's emissive intensity. The Blender driver and demo both do this. A generic viewer that ignores the gain node displays constant emission. In the demo, a manual light override lasts until the next engine transition initiated by the user.

The reference MP4 has an audio track. No audio is embedded. Supply `engine_start` for one-shot playback on CRANKING and `idle_loop` for looping on IDLE. Stop both on OFF. The demo emits a window `engine-state` event with the state string in `event.detail`.

## Sockets and exhaust

| Socket | Rest position XYZ |
| --- | --- |
| ANCHOR_origin_ground | 0, 0, 0 |
| ANCHOR_cabin | −0.18, 1.30, 0 |
| ANCHOR_headlight_L | −2.508, 0.626, 0.548 |
| ANCHOR_headlight_R | −2.508, 0.626, −0.548 |
| ANCHOR_exhaust | 2.478, 0.172, −0.561 |

Start emission 2 seconds after the start command. The rear-right pipe is partly obscured from the hero angle. Each second, spawn 23 matte charcoal (#343846) icosahedra, each with 20 faces. Use 46 pooled instances. Choose radii of 82, 96, 112 or 126 mm and a lifespan of 1.50–1.93 s. Start at the current world position of the low rear-right exhaust socket. The first puffs pass behind the bed before becoming visible around 2.5 s in the three-quarter view.

Sample initial XYZ velocity between (0.46, 0.51, 1.76) and (0.86, 1.09, 2.34) m/s. For X and Z displacement, use `v * (1 - exp(-1.08 * t)) / 1.08` for age t in seconds. Add upward acceleration of 0.06 m/s², sinusoidal spread up to 0.184 m and rotation of 0.35–1.16 rad/s. Rotate the emission direction with a moving vehicle and leave older puffs in world space.

Interpolate the manifest curves by normalized age. Opacity rises to 98% at 6% of life, holds near 94% at 48%, reaches 65% at 80% and fades to zero. Radius starts at 67%, reaches its full size at 29% and ends at 68% to avoid pinpoints. In Blender, 46 objects share one mesh and use object alpha. Emission winds down before the reference idle loop resets. The browser uses an InstancedMesh and emits continuously during idle. The GLB contains the socket only.

## Physics

The default glTF scene contains the vehicle. The second scene, `Physics`, holds eight proxies with `extras.collider=true`. Keep this scene detached or hidden during normal rendering. The demo uses cyan for the seven compound shapes and amber for the alternative single hull. All offsets refer to the ground origin. Sizes are full extents.

| Proxy | Shape and size XYZ in m | Offset XYZ in m | Suggested kg |
| --- | --- | --- | ---: |
| COL_body | Box 3.46 × 0.914 × 1.72 | −0.755, 0.693, 0 | 740 |
| COL_cabin | Box 1.263 × 0.774 × 1.381 | −0.29, 1.513, 0 | 235 |
| COL_bed | Box 2.04 × 0.860 × 1.519 | 1.43, 0.715, 0 | 325 |
| COL_wheel_FL/FR | Cylinder radius 0.354, length 0.294 | −1.49, 0.354, ±0.747 | 25 each |
| COL_wheel_RL/RR | Cylinder radius 0.354, length 0.294 | 1.49, 0.354, ±0.747 | 25 each |
| COL_full | Single convex hull 5.076 × 1.90 × 1.88 | −0.038, 0.950, 0 | 1400 |

Choose either the seven primitives or COL_full. Combining both duplicates collision volume and mass. These masses are tuning suggestions. Halve box sizes for half-extents. Align cylinders to Z, rotating a Y-axis cylinder by 90° about X. For a convex hull, use the manifest's local points and apply the offset once. Keep visual suspension shake out of the physics transform.

## How to integrate

1. Serve the entire project root so the demo can fetch `../f100.glb` and `../f100.manifest.json`. Double-clicking the HTML uses the identical assets embedded in `demo/offline.js`.
2. Use GLTFLoader with MeshoptDecoder. Add only the default scene to the visible world. Use an environment map for metal and an AnimationMixer for clips.
3. Drive lamps, smoke and audio from the state machine above. See `demo/main.js` for the complete implementation. The browser console exposes `window.f100` for inspection.

```js
const { T, GLTFLoader, MeshoptDecoder } = window.Studio
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const asset = await loader.loadAsync('../f100.glb')
scene.add(asset.scene)
const mixer = new T.AnimationMixer(asset.scene)
const idle = mixer.clipAction(T.AnimationClip.findByName(asset.animations, 'Idle_Shake'))
idle.play()
// Call mixer.update(deltaSeconds) once per animation frame.
```

The bundled runtime in `demo/three.bundle.js` supplies window.Studio. It includes three.js r180, OrbitControls, RoomEnvironment, GLTFLoader and MeshoptDecoder. The demo uses a procedural studio environment, ACES tone mapping and sRGB output. The paint uses KHR_materials_clearcoat for the satin finish. The dark glass uses KHR_materials_specular to limit glare. KHR_materials_emissive_strength carries the headlight intensity. See [the material table](REPORT.md#materials) for all colors and finishes. Licenses are alongside the bundle.

## Rebuild

Run from the extracted folder. The builder starts an empty scene in its own Blender process. It writes files beside the script and replaces any previous generated model, manifest, offline cache and matching render names. Save any hand edits elsewhere first.

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --factory-startup --python-exit-code 1 --python .\build_f100.py
```

No external Python packages are needed. Append `-- fast` for the production model and two startup stills, `-- rig` for an exhaust check, or `-- block`, `-- clay`, `-- look` for design studies. Without arguments it builds the model and full studio views. The HTML, viewer source, runtime and human-written documentation ship alongside the builder. The full build also writes two diagnostic .tri files in previews. Each contains the projected triangle coordinates as float32 pixel pairs for that view. The comparison boards and browser captures document this delivery.