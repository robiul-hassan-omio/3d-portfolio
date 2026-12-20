"""F-100 | procedural studio and glTF builder. Run in Blender 5.3 with --background --python build_f100.py.
Optional modes after -- include block, clay, look, fast, rig and audit 10.
The default produces the full studio views. The audit command evaluates the
current model with the locked two-view camera fit. Historical scans in
comparisons/ record their actual intermediate meshes.
"""

import bpy, bmesh, math, sys, json, random, struct, os
from pathlib import Path
from math import sin, cos, pi, radians, sqrt, exp
from mathutils import Vector, Quaternion

out = Path(__file__).resolve().parent
views = out / "previews"
views.mkdir(exist_ok=True)
phase = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "final"
block = phase == "block"
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.fps = 30
sc.frame_start = 0
sc.frame_end = 311
sc.unit_settings.system = "METRIC"


def collection(n):
    c = bpy.data.collections.new(n)
    sc.collection.children.link(c)
    return c


shell = collection("01   Coachwork")
trim = collection("02   Glass and brightwork")
running = collection("03   Running gear")
markers = collection("04   Rig and sockets")
physics = collection("05   Collision  |  hidden")
fx = collection("06   Exhaust  |  studio only")
studio = collection("07   Photography")


def web(p):
    return [round(x, 6) for x in (p[0], p[2], -p[1])]


def rgb(h):
    return tuple(
        (v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4)
        for v in [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    ) + (1,)


mats = []


def mat(name, h, r, m=0, emit=0):
    M = bpy.data.materials.new(name)
    M.use_nodes = True
    p = M.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = rgb(h)
    p.inputs["Metallic"].default_value = m
    p.inputs["Roughness"].default_value = r
    if emit:
        p.inputs["Emission Color"].default_value = rgb("ffe1af")
        p.inputs["Emission Strength"].default_value = emit
    M.diffuse_color = rgb(h)
    mats.append(
        dict(name=name, sRGB="#" + h, roughness=r, metallic=m, emissionStrength=emit)
    )
    return M


paint = mat("Harvest Gold", "C19D25", 0.485, 0.055)
finish = paint.node_tree.nodes.get("Principled BSDF")
finish.inputs["Coat Weight"].default_value = 0.073
finish.inputs["Coat Roughness"].default_value = 0.449
mats[-1].update(coatWeight=0.073, coatRoughness=0.449)
chrome = mat("Polished nickel", "B6BBC4", 0.247, 1)
rubber = mat("Rubber", "141828", 0.69)
dark = mat("Recess", "131323", 0.48, 0.28)
glass = mat("Midnight glass", "090D20", 0.39, 0)
glass.node_tree.nodes.get("Principled BSDF").inputs[
    "Specular IOR Level"
].default_value = 0.033
mats[-1]["specularIORLevel"] = 0.033
lamp = mat("Sealed beam", "FAEBD4", 0.29, 0.04, 2.85)
red = mat("Ruby", "A21C13", 0.26, 0.32)
smog = mat("Soot", "343846", 0.95)
parts = []
anchors = {}
cols = []
truck = []
tri = 0


def obj(n, d, c, parent=None, p=(0, 0, 0)):
    o = bpy.data.objects.new(n, d)
    c.objects.link(o)
    o.parent = parent
    o.location = p
    if not d:
        o.empty_display_type = "PLAIN_AXES"
        o.empty_display_size = 0.06
    return o


origin = obj("ANCHOR_origin_ground", None, markers)
origin["anchor"] = True
anchors[origin.name] = [0, 0, 0]
ride = obj("Suspension", None, markers, origin)


def mesh(
    n,
    v,
    f,
    M=paint,
    parent=ride,
    p=(0, 0, 0),
    c=None,
    smooth=True,
    bev=0,
    steps=3,
    role=None,
    flip=False,
):
    global tri
    c = c or (shell if M == paint else trim)
    me = bpy.data.meshes.new(n)
    me.from_pydata([Vector(a) - Vector(p) for a in v], [], f)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    if bev:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bev,
            segments=steps,
            affect="EDGES",
            clamp_overlap=True,
        )
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if flip:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bmesh.ops.triangulate(bm, faces=[a for a in bm.faces if len(a.verts) > 4])
    for a in bm.faces:
        a.smooth = smooth
    for e in bm.edges:
        if e.is_manifold and e.calc_face_angle() > radians(48):
            e.smooth = False
    bm.to_mesh(me)
    bm.free()
    me.update()
    o = obj(
        n,
        me,
        c,
        parent,
        Vector(p) - (parent.matrix_world.translation if parent else Vector()),
    )
    if parent and parent.parent == origin and parent != ride:
        o.location = Vector(p) - parent.location
    me.materials.append(M)
    if bev:
        mod = o.modifiers.new("Panel normals", "WEIGHTED_NORMAL")
        mod.keep_sharp = True
        bpy.context.view_layer.update()
        old = o.data
        o.data = bpy.data.meshes.new_from_object(
            o.evaluated_get(bpy.context.evaluated_depsgraph_get())
        )
        o.modifiers.clear()
        bpy.data.meshes.remove(old)
        me = o.data
    if c in (shell, running, trim):
        count = sum(len(a.vertices) - 2 for a in me.polygons)
        tri += count
        truck.append(o)
        o["role"] = role or n.replace("_", " ")
        o["movable"] = parent != origin
        parts.append(
            dict(
                name=n,
                role=o["role"],
                parent=parent.name,
                pivot=web(p),
                movable=bool(o["movable"]),
                material=M.name,
                triangles=count,
            )
        )
    return o


def box(n, p, size, M=paint, bev=0.01, **kw):
    v = [
        tuple(a + b * d * 0.5 for a, b, d in zip(p, size, (i, j, k)))
        for k in (-1, 1)
        for i, j in [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    ]
    return mesh(
        n,
        v,
        [(3, 2, 1, 0), (4, 5, 6, 7)]
        + [(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)],
        M,
        p=p,
        bev=bev,
        **kw
    )


def loft(n, rows, M=paint, loop=True, caps=True, wrap=False, endcaps=False, **kw):
    k = len(rows[0])
    L = len(rows)
    f = []
    for j in range(L - 1 + int(wrap)):
        for i in range(k - 1 + int(loop)):
            a = j * k
            b = (j + 1) % L * k
            q = (i + 1) % k
            f.append((a + i, a + q, b + q, b + i))
    if caps:
        f.extend([tuple(reversed(range(k))), tuple(range((L - 1) * k, L * k))])
    if endcaps:
        f.extend([tuple(j * k + i for j in range(L)) for i in [0, k - 1]])
    return mesh(n, sum(rows, []), f, M, **kw)


def rr(x0, x1, y0, y1, r, N=4):
    return [
        (x + r * cos((j + i / N) * pi / 2), y + r * sin((j + i / N) * pi / 2))
        for j, (x, y) in enumerate(
            [(x1 - r, y1 - r), (x0 + r, y1 - r), (x0 + r, y0 + r), (x1 - r, y0 + r)]
        )
        for i in range(N + 1)
    ]


def ring(n, prof, center, M, axis=1, N=32, closed=True, **kw):
    rows = []
    for d, r in prof:
        rows.append(
            [
                tuple(
                    Vector(center)
                    + Vector(
                        (r * cos(i * 2 * pi / N), d, r * sin(i * 2 * pi / N))
                        if axis
                        else (d, r * cos(i * 2 * pi / N), r * sin(i * 2 * pi / N))
                    )
                )
                for i in range(N)
            ]
        )
    return loft(n, rows, M, wrap=closed, caps=not closed, p=center, **kw)


# Z sections of the rounded cab. The windshield follows the tapered A pillars.
cab = [
    (0.275, -0.983, 0.35, 0.678, 0.136),
    (0.30, -1.005, 0.39, 0.711, 0.135),
    (0.39, -1.01, 0.398, 0.726, 0.142),
    (1.13, -1.015, 0.395, 0.734, 0.16),
    (1.26, -1.01, 0.378, 0.728, 0.17),
    (1.35, -0.955, 0.363, 0.715, 0.163),
    (1.721, -0.807, 0.312, 0.664, 0.133),
    (1.746, -0.825, 0.312, 0.666, 0.140),
    (1.768, -0.854, 0.311, 0.667, 0.151),
    (1.794, -0.891, 0.309, 0.666, 0.169),
    (1.822, -0.888, 0.303, 0.660, 0.172),
    (1.854, -0.863, 0.292, 0.653, 0.178),
    (1.879, -0.816, 0.271, 0.629, 0.182),
    (1.896, -0.746, 0.231, 0.578, 0.19),
    (1.908, -0.625, 0.147, 0.470, 0.172),
    (1.915, -0.503, 0.038, 0.348, 0.146),
]


def cab_section(z, a, b, w, r):
    # Let the brow follow the compound curve of the windshield. Keep its
    # overhang at the front only and ease the corners back into the pillars.
    top = max(0, min(1, (z - 1.66) / 0.16))
    a += top * 0.031
    b -= top * 0.022
    z -= top * 0.023
    pts = rr(a, b, -w, w, r, 6)
    result = []
    for i, (x, y) in enumerate(pts):
        X, Y = pts[(i + 1) % len(pts)]
        count = 10 if abs(Y - y) > 0.2 and x < 0 else 1
        for j in range(count):
            v = y + (Y - y) * j / count
            h = min(1, max(0, (z - 1.721) / 0.067)) * min(1, max(0, (1.88 - z) / 0.047))
            result.append(
                (x + h * 0.031 * (v / w) ** 2 * max(0, 1 - (x - a) / 0.21), v, z)
            )
    return result


loft(
    "body",
    [cab_section(*row) for row in cab],
    p=(-0.30, 0, 0.94),
    role="Cab shell, curved roof and projecting windshield brow",
)

# Each station holds longitudinal position, crown height, shoulder half-width
# and the depth of the pressed side. Sample a continuous cubic through them.
stations = [
    (-2.358, 0.765, 0.326, 0.022),
    (-2.343, 0.897, 0.367, 0.023),
    (-2.324, 1.014, 0.383, 0.043),
    (-2.295, 1.084, 0.391, 0.078),
    (-2.238, 1.131, 0.402, 0.114),
    (-2.158, 1.170, 0.415, 0.143),
    (-2.042, 1.202, 0.430, 0.164),
    (-1.890, 1.224, 0.441, 0.177),
    (-1.655, 1.238, 0.464, 0.187),
    (-1.413, 1.245, 0.492, 0.191),
    (-1.215, 1.250, 0.541, 0.195),
    (-1.138, 1.258, 0.573, 0.195),
    (-1.080, 1.278, 0.585, 0.189),
    (-1.037, 1.311, 0.590, 0.179),
    (-1.004, 1.349, 0.593, 0.164),
    (-0.955, 1.367, 0.595, 0.156),
    (-0.892, 1.362, 0.590, 0.155),
]


def sample_sections(data, steps=3):
    for j in range(len(data) - 1):
        for k in range(steps):
            t = k / steps
            yield tuple(
                0.5
                * (
                    2 * b
                    + (c - a) * t
                    + (2 * a - 5 * b + 4 * c - d) * t * t
                    + (-a + 3 * b - 3 * c + d) * t**3
                )
                for a, b, c, d in zip(
                    data[max(0, j - 1)],
                    data[j],
                    data[j + 1],
                    data[min(j + 2, len(data) - 1)],
                )
            )
    yield data[-1]


hood = [
    (
        x - 0.050 * min(1, max(0, (-x - 1.20) / 0.84)),
        h + 0.015 * min(1, max(0, (-x - 1.38) / 0.66)),
        w,
        drop,
    )
    for x, h, w, drop in sample_sections(stations, 2)
]


def cross(x, h, w, drop):
    # Twin pressed crowns, with a shallow channel between them. Ease the
    # bulges into one rounded surface at the badge and windshield.
    flare = min(1, max(0, (x + 1.28) / 0.285))
    swell = max(0, min(1, (x + 2.39) / 0.29, (-x - 0.97) / 0.31))
    swell = swell * swell * (3 - 2 * swell)
    h += (
        0.034
        + 0.018 * swell
        + 0.022 * exp(-(((x + 2.27) / 0.155) ** 2))
        - 0.037 * flare
    )
    w += 0.022 * (1 - flare)
    profile = []
    for t in [
        0,
        0.10,
        0.19,
        0.28,
        0.37,
        0.46,
        0.55,
        0.64,
        0.73,
        0.81,
        0.88,
        0.93,
        0.965,
    ]:
        peak = 0.038 * swell * (sin(pi * t) ** 2)
        profile.append((w * t, h + peak - 0.036 * t * t - 0.021 * t**6))
    profile.extend(
        [
            (w, h - 0.063),
            (w + 0.015, h - 0.077),
            (w + 0.028, h - 0.099),
            (w + 0.036, h - 0.122),
            (w + 0.047, h - 0.152 - 0.13 * drop),
            (w + 0.067, h - 0.171 - 0.37 * drop),
            (max(0.593, w + 0.072), h - 0.191 - 0.69 * drop),
            (0.517, 0.286),
            (0.461, 0.246),
        ]
    )
    return [
        (x + 0.020 * (y / 0.65) ** 2 + 0.052 * flare * (abs(y) / 0.67) ** 3, y, z)
        for y, z in profile + [(-y, z) for y, z in reversed(profile[1:])]
    ]


loft(
    "hood",
    [cross(*row) for row in hood],
    p=(-1.035, 0, 1.29),
    role="Twin-crown hood with rounded shoulders",
)
box("bed", (1.406, 0, 0.779), (1.987, 1.363, 0.09), bev=0.018)
box("bed_front", (0.444, 0, 0.968), (0.063, 1.39, 0.342), bev=0.012)
box("tailgate", (2.402, 0, 0.710), (0.061, 1.352, 0.86), bev=0.016)
box("frame", (0, 0, 0.327), (4.45, 0.975, 0.208), dark, 0.046, c=running)
axles = {"F": -1.49, "R": 1.49}
wheels = []
for side, S in [("L", -1), ("R", 1)]:
    box("bed_side_" + side, (1.396, S * 0.686, 0.935), (1.999, 0.054, 0.415), bev=0.012)
    box("apron_" + side, (0.663, S * 0.609, 0.516), (0.548, 0.206, 0.49), bev=0.022)
    box("rear_apron_" + side, (2.218, S * 0.609, 0.516), (0.38, 0.206, 0.49), bev=0.023)
    box(
        "running_board_" + side,
        (-0.015, S * 0.703, 0.238),
        (1.86, 0.404, 0.052),
        bev=0.022,
    )
    for key, x in axles.items():
        tag = key + side
        center = (x, S * 0.747, 0.354)
        wheel = obj("wheel_" + tag, None, running, origin, center)
        wheels.append(wheel)
        wheel["role"] = "Wheel pivot"
        parts.append(
            dict(
                name=wheel.name,
                role="Wheel pivot",
                movable=True,
                pivot=web(center),
                parent=origin.name,
            )
        )
        ring(
            "tire_" + tag,
            [
                (-0.145, 0.259),
                (-0.147, 0.293),
                (-0.138, 0.321),
                (-0.117, 0.345),
                (-0.086, 0.354),
                (0.086, 0.354),
                (0.117, 0.345),
                (0.138, 0.321),
                (0.147, 0.293),
                (0.145, 0.259),
            ],
            center,
            rubber,
            parent=wheel,
            c=running,
        )
        if block:
            ring(
                "hubcap_" + tag,
                [(-0.134, 0.27), (0.134, 0.27)],
                center,
                chrome,
                closed=False,
                parent=wheel,
                c=running,
            )
        # Raised pressed lip, rolled outer cheek and broad inner crown
        opening = [
            (-0.462, 0.219),
            (-0.451, 0.347),
            (-0.423, 0.51),
            (-0.398, 0.61),
            (-0.345, 0.668),
            (-0.267, 0.702),
            (-0.178, 0.733),
            (0, 0.736),
            (0.178, 0.733),
            (0.267, 0.702),
            (0.345, 0.668),
            (0.398, 0.61),
            (0.423, 0.51),
            (0.451, 0.347),
            (0.462, 0.219),
        ]
        outer = (
            [
                (-0.857, 0.247),
                (-0.908, 0.479),
                (-0.919, 0.670),
                (-0.900, 0.813),
                (-0.833, 0.938),
                (-0.684, 1.016),
                (-0.461, 1.044),
                (0, 1.057),
                (0.392, 1.045),
                (0.552, 1.016),
                (0.617, 0.962),
                (0.668, 0.89),
                (0.697, 0.774),
                (0.708, 0.486),
                (0.692, 0.225),
            ]
            if key == "F"
            else [
                (-0.746, 0.236),
                (-0.805, 0.461),
                (-0.807, 0.676),
                (-0.755, 0.834),
                (-0.679, 0.933),
                (-0.546, 0.991),
                (-0.393, 1.012),
                (0, 1.020),
                (0.397, 1.009),
                (0.554, 0.982),
                (0.657, 0.937),
                (0.749, 0.849),
                (0.794, 0.723),
                (0.799, 0.422),
                (0.781, 0.243),
            ]
        )
        rows = []
        for u, Y in [
            (0, 0.526),
            (0, 0.912),
            (0.013, 0.941),
            (0.038, 0.952),
            (0.164, 0.951),
            (0.203, 0.944),
            (0.241, 0.928),
            (0.291, 0.917),
            (0.424, 0.925),
            (0.582, 0.926),
            (0.732, 0.906),
            (0.878, 0.856),
            (0.963, 0.782),
            (0.996, 0.701),
            (1, 0.520),
        ]:
            rows.append(
                [
                    (
                        x + a + (b - a) * u,
                        S
                        * (
                            Y
                            + (
                                0.048 * exp(-(((u - 0.65) / 0.245) ** 2))
                                if key == "R"
                                else 0
                            )
                            - (0.112 if key == "F" and b < 0 else 0.045)
                            * u
                            * (abs(b) / 0.9) ** 4
                        ),
                        z + (h - z) * u,
                    )
                    for (a, z), (b, h) in zip(opening, outer)
                ]
            )

        # Cubic shoulder between the pressed lip and crown. Interpolate
        # longitudinally as well to smooth the low-poly wheel opening.
        def soften_strip(row):
            mids = list(sample_sections(row, 2))
            return mids

        if key == "R":
            # Roll the pressed inner return down to the bed floor.
            rows.pop()
            for y, fall in [
                (0.638, 0.012),
                (0.590, 0.038),
                (0.549, 0.087),
                (0.530, 0.157),
                (0.524, 0.214),
            ]:
                rows.append(
                    [
                        (
                            x + b * (1 - 0.22 * fall),
                            S * y,
                            h - min(fall, max(0.0, h - 0.785)),
                        )
                        for b, h in outer
                    ]
                )
        rows = [soften_strip(row) for row in rows]
        loft(
            "fender_" + tag,
            rows,
            loop=False,
            caps=False,
            wrap=True,
            p=(x, S * 0.72, 0.61),
            endcaps=True,
        )

if not block:
    # Recess the inner front panel into the fender crown. The uninterrupted
    # outer fender now owns the entire visible corner beside each headlight.
    loft(
        "nose",
        [
            [(x, y, z) for x, y in rr(a, b, -w, w, r, 6)]
            for z, a, b, w, r in [
                (0.268, -2.31, -2.08, 0.612, 0.095),
                (0.295, -2.366, -2.052, 0.690, 0.122),
                (0.39, -2.406, -2.047, 0.706, 0.125),
                (0.55, -2.424, -2.045, 0.694, 0.131),
                (0.680, -2.422, -2.043, 0.685, 0.125),
                (0.765, -2.415, -2.045, 0.665, 0.125),
                (0.813, -2.399, -2.048, 0.640, 0.132),
                (0.860, -2.363, -2.052, 0.600, 0.123),
                (0.904, -2.310, -2.062, 0.555, 0.106),
                (0.950, -2.254, -2.072, 0.526, 0.079),
            ]
        ],
        p=(-2.30, 0, 0.615),
    )

    # grille outline and inlaid band
    def faceframe(n, profile, M, fill=False):
        rows = []
        for x, w, h, r in profile:
            rows.append(
                [
                    (
                        x
                        - 0.027
                        + (0.004 if n == "grille" else 0.018) * (y / 0.76) ** 4,
                        y * 0.967,
                        0.618
                        + (z - 0.595) * (0.455 if n == "grille_bar" else 0.82)
                        + 0.021 * (1 - (y / 0.76) ** 2),
                    )
                    for y, z in rr(-w, w, 0.595 - h, 0.595 + h, r, 5)
                ]
            )
        loft(n, rows, M, caps=fill, wrap=not fill, p=(-2.43, 0, 0.634))

    faceframe(
        "grille_surround",
        [
            (-2.349, 0.799, 0.225, 0.145),
            (-2.387, 0.791, 0.215, 0.14),
            (-2.41, 0.764, 0.201, 0.137),
            (-2.418, 0.743, 0.19, 0.129),
            (-2.414, 0.729, 0.18, 0.124),
            (-2.377, 0.727, 0.169, 0.11),
        ],
        paint,
    )
    faceframe(
        "grille",
        [
            (-2.362, 0.736, 0.185, 0.124),
            (-2.404, 0.738, 0.185, 0.119),
            (-2.409, 0.731, 0.177, 0.12),
        ],
        dark,
        True,
    )
    faceframe(
        "grille_bezel",
        [
            (-2.41, 0.744, 0.187, 0.13),
            (-2.428, 0.741, 0.184, 0.128),
            (-2.429, 0.732, 0.175, 0.119),
            (-2.405, 0.731, 0.173, 0.118),
        ],
        chrome,
    )
    faceframe(
        "grille_bar",
        [
            (-2.414, 0.584, 0.093, 0.088),
            (-2.438, 0.577, 0.091, 0.086),
            (-2.447, 0.566, 0.083, 0.08),
        ],
        chrome,
        True,
    )
    for side, S in [("L", -1), ("R", 1)]:
        box(
            "grille_slot_" + side,
            (-2.473, S * 0.235, 0.635),
            (0.006, 0.323, 0.018),
            dark,
            0.0024,
        )
        box(
            "grille_inlay_" + side,
            (-2.479, S * 0.235, 0.634),
            (0.005, 0.323, 0.015),
            chrome,
            0.002,
            steps=2,
        )
        center = (-2.447, S * 0.548, 0.626)
        ring(
            "headlight_rim_" + side,
            [
                (0.014, 0.085),
                (0.002, 0.096),
                (-0.023, 0.096),
                (-0.030, 0.092),
                (-0.031, 0.084),
                (-0.026, 0.080),
                (0.011, 0.078),
            ],
            center,
            chrome,
            axis=0,
            N=24,
        )
        ring(
            "headlight_" + side,
            [
                (0, 0.080),
                (-0.030, 0.084),
                (-0.040, 0.074),
                (-0.048, 0.054),
                (-0.051, 0.021),
            ],
            center,
            lamp,
            axis=0,
            N=24,
            closed=False,
        )
        box(
            "bumper_iron_" + side,
            (-2.425, S * 0.395, 0.328),
            (0.128, 0.042, 0.059),
            dark,
            0.009,
            steps=2,
        )

    def bumper(n, x, w, z, sg):
        loft(
            n,
            [
                [
                    (x + sg * 0.079 * (u**2) + a, u * w, b + z)
                    for a, b in rr(-0.023, 0.023, -0.063, 0.063, 0.011, 2)
                ]
                for u in [-1, -0.975, -0.72, -0.38, 0, 0.38, 0.72, 0.975, 1]
            ],
            chrome,
            p=(x, 0, z),
        )

    bumper("front_bumper", -2.503, 0.828, 0.324, 1)
    bumper("rear_bumper", 2.468, 0.764, 0.277, -1)
    # The original rib node is now the short mounting foot under the crest.
    loft(
        "hood_rib",
        [
            [(x + 0.55 * z, y, 1.190 + z) for y, z in rr(-w, w, -w, w, w * 0.8, 3)]
            for x, w in [(-2.296, 0.046), (-2.358, 0.053), (-2.371, 0.049)]
        ],
        paint,
        p=(-2.346, 0, 1.19),
        role="Hood crest foot",
    )
    loft(
        "hood_badge",
        [
            [(x + 0.55 * z, y, 1.190 + z) for y, z in rr(-w, w, -w, w, w * 0.74, 4)]
            for x, w in [(-2.348, 0.045), (-2.380, 0.049), (-2.387, 0.041)]
        ],
        chrome,
        p=(-2.37, 0, 1.19),
        role="Small chrome crest",
    )

    # gasket, glass and narrow chrome reveal, mapped onto curved panels
    def pane(n, fn, width, height, rad, sub=1):
        def row(inset, d):
            pts = rr(
                -width + inset,
                width - inset,
                -height + inset,
                height - inset,
                rad - inset,
                5,
            )
            res = []
            for i, (u, v) in enumerate(pts):
                a, b = pts[(i + 1) % len(pts)]
                k = sub if abs(u - a) > 0.35 else 1
                for j in range(k):
                    res.append(fn(u + (a - u) * j / k, v + (b - v) * j / k, d))
            return res

        loft(
            n + "_trim",
            [
                row(q, d)
                for q, d in [
                    (0, 0),
                    (0, 0.013),
                    (0.003, 0.017),
                    (0.009, 0.017),
                    (0.012, 0.013),
                    (0.012, 0),
                ]
            ],
            chrome,
            caps=False,
            wrap=True,
            p=fn(0, 0, 0),
        )
        # matched top and bottom samples keep the windscreen bowed
        if sub > 1:
            rows = []
            for i in range(-16, 17):
                u = (width - 0.008) * i / 16
                t = max(0, abs(u) - (width - rad))
                v = height - rad + sqrt(max(0, (rad - 0.008) ** 2 - t * t))
                rows.append(
                    [
                        fn(u, b, d)
                        for b, d in [(-v, -0.003), (-v, 0.014), (v, 0.014), (v, -0.003)]
                    ]
                )
            loft(n, rows, glass, p=fn(0, 0, 0))
        else:
            loft(n, [row(0.006, -0.003), row(0.008, 0.014)], glass, p=fn(0, 0, 0))

    def screen(u, v, d):
        # front wraps into the A pillars
        t = abs(u) / 0.697
        return (
            -0.916 + 0.389 * v + 0.031 * t * t + 0.072 * t**10 - d,
            u * (1 - 0.168 * v),
            1.533 + v + 0.008 * t * t,
        )

    pane("windshield", screen, 0.697, 0.202, 0.087, 22)
    pane(
        "backlight",
        lambda u, v, d: (0.345 - 0.141 * v + d, u, 1.536 + v),
        0.515,
        0.157,
        0.066,
    )
    for side, S in [("L", -1), ("R", 1)]:
        loft(
            "door_" + side,
            [
                [
                    (x, S * (y - 0.006 * (z - 0.81) ** 2), z)
                    for x, z in rr(-0.865, 0.23, 0.319, 1.267, 0.093, 5)
                ]
                for y in [0.711, 0.730, 0.736, 0.739]
            ],
            paint,
            p=(-0.86, S * 0.737, 0.82),
        )

        def sideglass(u, v, d):
            return (-0.235 + u + 0.027 * v, S * (0.703 - 0.135 * v + d), 1.532 + v)

        pane("window_" + side, sideglass, 0.352, 0.218, 0.076)
        loft(
            "vent_divider_" + side,
            [
                [
                    sideglass(-0.154 + a, b, d)
                    for a, d in rr(-0.007, 0.007, 0.012, 0.020, 0.003, 2)
                ]
                for b in (-0.209, 0.209)
            ],
            chrome,
            p=sideglass(-0.154, 0, 0),
        )
        box(
            "door_handle_" + side,
            (0.014, S * 0.753, 1.113),
            (0.178, 0.027, 0.033),
            chrome,
            0.009,
        )
        box(
            "sill_trim_" + side,
            (-0.015, S * 0.904, 0.236),
            (1.813, 0.011, 0.031),
            chrome,
            0.005,
            steps=2,
        )
        box(
            "bed_rail_" + side,
            (1.423, S * 0.691, 1.146),
            (2.063, 0.042, 0.013),
            chrome,
            0.004,
            steps=2,
        )
        box(
            "tail_lamp_rim_" + side,
            (2.44, S * 0.604, 0.546),
            (0.032, 0.099, 0.154),
            chrome,
            0.014,
        )
        box(
            "taillight_" + side,
            (2.459, S * 0.604, 0.546),
            (0.019, 0.076, 0.131),
            red,
            0.009,
        )
        for key, x in axles.items():
            tag = key + side
            center = (x, S * 0.747, 0.354)
            wheel = bpy.data.objects["wheel_" + tag]
            ring(
                "hubcap_" + tag,
                [
                    (d * S, r)
                    for d, r in [
                        (-0.129, 0.245),
                        (-0.130, 0.261),
                        (0.132, 0.263),
                        (0.149, 0.259),
                        (0.151, 0.244),
                        (0.145, 0.235),
                        (0.116, 0.223),
                        (0.071, 0.201),
                        (0.045, 0.173),
                        (0.042, 0.148),
                        (0.051, 0.132),
                        (0.081, 0.119),
                        (0.114, 0.101),
                        (0.138, 0.073),
                        (0.155, 0.037),
                        (0.158, 0.017),
                    ]
                ],
                center,
                chrome,
                N=32,
                closed=False,
                parent=wheel,
                c=running,
            )
        box(
            "wheel_liner_" + side,
            (1.49, S * 0.505, 0.48),
            (1.12, 0.047, 0.551),
            dark,
            0.021,
            c=running,
            steps=2,
        )
        box(
            "rear_iron_" + side,
            (2.406, S * 0.406, 0.268),
            (0.113, 0.06, 0.074),
            dark,
            0.008,
            steps=2,
        )
    ring(
        "exhaust_pipe",
        [(-0.4, 0.039), (0.032, 0.039), (0.037, 0.033), (0.033, 0.028), (-0.4, 0.028)],
        (2.438, 0.561, 0.172),
        chrome,
        axis=0,
        N=16,
        c=running,
    )
    ring(
        "exhaust_throat",
        [(-0.039, 0.029), (-0.015, 0.029)],
        (2.438, 0.561, 0.172),
        dark,
        axis=0,
        N=16,
        closed=False,
        c=running,
    )

production = phase in ("rig", "fast", "final") or (
    phase == "audit" and int(sys.argv[-1]) >= 9
)
if production:
    for n, p in {
        "exhaust": (2.478, 0.561, 0.172),
        "headlight_L": (-2.508, -0.548, 0.626),
        "headlight_R": (-2.508, 0.548, 0.626),
        "cabin": (-0.18, 0, 1.3),
    }.items():
        o = obj("ANCHOR_" + n, None, markers, ride, p)
        o["anchor"] = True
        anchors[o.name] = web(p)
    control = obj("LampGain", None, markers, ride)
    control["role"] = "Uniform scale drives sealed beam emission"

    # Proxies live in an isolated glTF scene.
    def collider(name, kind, center, dim, mass):
        n = "COL_" + name
        kw = dict(parent=origin, c=physics, smooth=False)
        if kind == "box":
            o = box(n, center, dim, dark, 0, **kw)
        elif kind == "cylinder":
            o = ring(
                n,
                [(-dim[1] / 2, dim[0] / 2), (dim[1] / 2, dim[0] / 2)],
                center,
                dark,
                N=16,
                closed=False,
                **kw
            )
        else:
            v = [
                (x, w * s, z)
                for x, w, z in [
                    (-2.576, 0.81, 0.22),
                    (-2.4, 0.84, 0.89),
                    (-2.16, 0.72, 1.19),
                    (-0.83, 0.68, 1.90),
                    (0.32, 0.68, 1.90),
                    (2.44, 0.74, 1.22),
                    (2.5, 0.8, 0.21),
                    (-1.49, 0.88, 0),
                    (1.49, 0.88, 0),
                    (-1.49, 0.94, 0.76),
                    (1.49, 0.94, 0.76),
                ]
                for s in (-1, 1)
            ]
            bm = bmesh.new()
            [bm.verts.new(a) for a in v]
            bmesh.ops.convex_hull(bm, input=list(bm.verts))
            bm.verts.index_update()
            f = [tuple(i.index for i in a.verts) for a in bm.faces]
            bm.free()
            o = mesh(n, v, f, dark, p=center, **kw)
        o["collider"] = True
        o["shape"] = kind
        o["massHintKg"] = mass
        o.display_type = "WIRE"
        o.hide_render = True
        entry = dict(
            name=n,
            shape=kind,
            size=list(map(abs, web(dim))),
            offset=web(center),
            massHintKg=mass,
            vertices=len(o.data.vertices),
        )
        if kind == "cylinder":
            entry.update(axis="Z", radius=dim[0] / 2, height=dim[1])
        if kind == "convexHull":
            entry.update(points=[web(a.co) for a in o.data.vertices], alternative=True)
        cols.append(entry)

    collider("body", "box", (-0.755, 0, 0.693), (3.46, 1.72, 0.914), 740)
    collider("cabin", "box", (-0.29, 0, 1.513), (1.263, 1.381, 0.774), 235)
    collider("bed", "box", (1.43, 0, 0.715), (2.04, 1.519, 0.860), 325)
    for w in wheels:
        collider(w.name, "cylinder", tuple(w.location), (0.708, 0.294, 0.708), 25)
    collider("full", "convexHull", (-0.038, 0, 0.95), (5.076, 1.88, 1.90), 1400)
    bpy.context.view_layer.update()
    pts = [web(o.matrix_world @ v.co) for o in truck for v in o.data.vertices]
    low = list(map(min, zip(*pts)))
    high = list(map(max, zip(*pts)))
    dims = [round(b - a, 6) for a, b in zip(low, high)]
    clips = [
        dict(name=n, duration=dur, loop=loop, when=when)
        for n, dur, loop, when in [
            ("Idle_Shake", 10.4, True, "IDLE from crank end"),
            ("Engine_Start", 1.5, False, "OFF to CRANKING"),
            ("Wheel_Spin", 1, True, "Optional forward travel at 1 rev/s"),
        ]
    ]
    smoke = dict(
        anchor="ANCHOR_exhaust",
        delay=2,
        rate=23,
        pool=46,
        lifetime=[1.5, 1.93],
        radii=[0.082, 0.096, 0.112, 0.126],
        sizeRange=[0.082, 0.126],
        velocity=[[0.46, 0.51, 1.76], [0.86, 1.09, 2.34]],
        horizontalDrag=1.08,
        horizontalDistance="v * (1-exp(-horizontalDrag*t)) / horizontalDrag",
        drift=[0, 0.06, 0],
        spread=0.184,
        angularSpeed=[0.35, 1.16],
        color="#343846",
        opacityCurve=[[0, 0], [0.06, 0.98], [0.48, 0.94], [0.80, 0.65], [1, 0]],
        scaleCurve=[[0, 0.67], [0.29, 1], [0.66, 0.90], [1, 0.68]],
        units="seconds, puffs/s, metres, m/s, m/s^2, rad/s. Curves use normalized age.",
    )

    # Declarative selection. Coordinates and rotations use the exported glTF frame.
    # A mesh hit maps to one assembly. Track an independent pivot for future hinges
    # so a picker never needs to infer a rotation from a bounding box.
    def selection_target(n):
        if n in ("hood_badge", "hood_rib"):
            return "hood"
        if n in ("windshield_trim", "backlight_trim"):
            return n.removesuffix("_trim")
        if n.startswith(("tire_", "hubcap_")):
            return "wheel_" + n[-2:]
        if n.startswith(("window_", "vent_divider_", "door_handle_")):
            return "door_" + n.removesuffix("_trim")[-1]
        if n.startswith("headlight_rim_"):
            return "headlight_" + n[-1]
        if n.startswith("tail_lamp_rim_"):
            return "taillight_" + n[-1]
        if n.startswith("grille_"):
            return "grille"
        if n.startswith("bumper_iron_"):
            return "front_bumper"
        if n.startswith("rear_iron_"):
            return "rear_bumper"
        if n.startswith("sill_trim_"):
            return "running_board_" + n[-1]
        if (
            n.startswith(
                ("bed_side_", "bed_rail_", "rear_apron_", "apron_", "wheel_liner_")
            )
            or n == "bed_front"
        ):
            return "bed"
        if n == "exhaust_throat":
            return "exhaust_pipe"
        return n

    def display_name(target):
        if target in ("body", "backlight", "bed", "hood", "frame", "nose"):
            return dict(
                body="Cab and roof",
                backlight="Rear window",
                bed="Pickup bed",
                hood="Hood",
                frame="Chassis",
                nose="Front panel",
            )[target]
        key, _, side = target.rpartition("_")
        names = dict(
            FL="Front left",
            FR="Front right",
            RL="Rear left",
            RR="Rear right",
            L="Left",
            R="Right",
        )
        if side in names:
            return names[side] + " " + key.replace("_", " ")
        return target.replace("_", " ").capitalize()

    policy = dict(
        scene="F100",
        mode="single",
        hitTest="closest visible mesh in parts[].interactions.hitMeshes",
        nodeKey="name",
        targetKey="interactions.target",
        groupRule="Highlight the mesh names in hitMeshes, once per target. Empty pivots have no triangles.",
        clickTolerancePx=5,
        clearOn=["background", "Escape", "repeatClick"],
        hoverStyle=dict(color="#fff2b6", opacity=0.12),
        selectedStyle=dict(color="#ffcf50", opacity=0.22),
        space="glTF root at rest, metres, right-handed unit axis, positive right-hand angle in degrees",
        motion="hinge.pivot is the origin of the rotation. Null hinge means no independent joint. Advisory joints are disabled design suggestions only. Never rotate a disabled joint.",
        actionCatalog={
            "focus": dict(
                label="Focus", command="frameSelection", padding=1.55, maxZoom=3.6
            ),
            "toggleEngine": dict(
                label="Engine",
                command="toggleEngine",
                buttonId="power",
                states={"OFF": "CRANKING", "CRANKING": "OFF", "IDLE": "OFF"},
            ),
            "toggleLights": dict(
                label="Lights",
                command="toggleHeadlights",
                buttonId="lights",
                targets=["headlight_L", "headlight_R"],
            ),
            "toggleSpin": dict(
                label="Spin wheels",
                command="toggleClip",
                clip="Wheel_Spin",
                buttonId="spin",
                targets=[w.name for w in wheels],
            ),
            "clear": dict(label="Clear selection", command="clearSelection"),
        },
    )
    # The closed exterior has no opening clips. Values below are editable
    # starting points for an author who adds an interior and articulation.
    suggestions = {
        "hood": ([-1.035, 1.29, 0], [0, 0, -1], 48),
        "door_L": ([-0.86, 0.82, 0.737], [0, -1, 0], 62),
        "door_R": ([-0.86, 0.82, -0.737], [0, 1, 0], 62),
        "tailgate": ([2.402, 0.279, 0], [0, 0, -1], 90),
    }
    by_name = {part["name"]: part for part in parts}
    groups = {}
    for part in parts:
        target = selection_target(part["name"])
        assert target in by_name
        if "triangles" in part:
            groups.setdefault(target, []).append(part["name"])
    for part in parts:
        name = part["name"]
        target = selection_target(name)
        actions = ["focus"]
        hinge = axis = limits = None
        if target in suggestions:
            pivot, axis, maximum = suggestions[target]
            hinge = dict(
                type="revolute",
                pivot=pivot,
                enabled=False,
                source="advisory",
                owner=target,
            )
            limits = dict(min=0, max=maximum, unit="deg", continuous=False)
        if target.startswith("wheel_"):
            axis = [0, 0, 1]
            hinge = dict(
                type="axle",
                pivot=by_name[target]["pivot"],
                owner=target,
                enabled=True,
                source="Wheel_Spin",
            )
            limits = dict(min=None, max=None, unit="deg", continuous=True)
            actions.append("toggleSpin")
        if target.startswith("headlight_"):
            actions.append("toggleLights")
        if target in ("hood", "body", "exhaust_pipe"):
            actions.append("toggleEngine")
        actions.append("clear")
        interaction = dict(
            selectable=True,
            label=display_name(target),
            target=target,
            hitMeshes=groups[target],
            hover=dict(
                enter="highlightAndLabel",
                leave="restoreUnlessSelected",
                cursor="pointer",
            ),
            click=dict(primary="toggleSelection", showActions=True),
            actions=actions,
        )
        part.update(interactions=interaction, hinge=hinge, axis=axis, limits=limits)
        node = bpy.data.objects[name]
        node["selectionTarget"] = target
        node["selectable"] = True
        node["partId"] = name
    policy["targetCount"] = len(groups)
    spec = dict(
        asset="F-100",
        version=3,
        selection=policy,
        units="m",
        axes=dict(
            up="+Y",
            forward="-X",
            left="+Z",
            handedness="right",
            blender="-X forward, +Z up. Convert (x,y,z) to (x,z,-y).",
        ),
        origin="Ground underneath midpoint of axle centres",
        boundingBox=dict(min=low, max=high, size=dims),
        parts=parts,
        anchors=anchors,
        materials=mats[:8],
        colliders=cols,
        colliderScene="Physics",
        colliderMode="Use seven primitives OR COL_full. Hull points relative to offset.",
        animations=clips,
        states=["OFF", "CRANKING", "IDLE"],
        transitions=[
            dict(source=a, event=b, target=c)
            for a, b, c in [
                ("OFF", "start", "CRANKING"),
                ("CRANKING", "after 1.5 s", "IDLE"),
                ("IDLE", "stop", "OFF"),
                ("CRANKING", "stop", "OFF"),
            ]
        ],
        smoke=smoke,
        headlights=dict(
            material=lamp.name,
            anchors=["ANCHOR_headlight_L", "ANCHOR_headlight_R"],
            emissiveStrength=2.85,
            driver="LampGain.scale.x",
            behavior="Start ramps 0 to 1 over 0.21–0.66 s. Stop turns off. Toggle overrides until next start/stop.",
        ),
        audio=dict(
            engine_start="once on start",
            idle_loop="loop on IDLE, stop on OFF",
            note="Source MP4 has an audio track. User will supply both sound files.",
        ),
        triangles=tri,
        textures=[],
    )
    # Generate a deterministic, periodic vibration and a decaying crank impulse.
    rng = random.Random(1956)
    modes = [
        [(rng.randint(67, 139), rng.random() * 2 * pi) for k in range(7)]
        for j in range(6)
    ]

    def shake(i, start):
        t = i / 30
        u = (i - 45 if start else i) / 312
        noise = [
            sum(sin(2 * pi * k * u + ph) for k, ph in band) / 3.45 for band in modes
        ]
        dc = (1 - t / 1.5) ** 2 if start else 0
        gain = min(1, i / 4) if start else 1
        tr = [
            gain * (0.81 * a * b + 0.008 * dc * sin((44 + j * 7) * t + j))
            for j, (a, b) in enumerate(zip(noise, [0.0011, 0.0014, 0.002]))
        ]
        rot = [
            gain * (a * b + 0.008 * dc * cos((41 + j * 5) * t + j))
            for j, (a, b) in enumerate(zip(noise[3:], [0.00086, 0.00112, 0.00062]))
        ]
        q = (
            Quaternion((1, 0, 0), rot[0])
            @ Quaternion((0, 1, 0), rot[1])
            @ Quaternion((0, 0, 1), rot[2])
        )
        return tr, list(q)

    def fade(i):
        u = max(0, min(1, (i / 30 - 0.21) / 0.45))
        return [max(0.0001, u * u * (3 - 2 * u))] * 3

    tracks = {
        "Idle_Shake": [(ride, "location", []), (ride, "rotation_quaternion", [])],
        "Engine_Start": [
            (ride, "location", []),
            (ride, "rotation_quaternion", []),
            (control, "scale", [fade(i) for i in range(46)]),
        ],
        "Wheel_Spin": [
            (
                w,
                "rotation_quaternion",
                [list(Quaternion((0, 1, 0), -2 * pi * i / 30)) for i in range(31)],
            )
            for w in wheels
        ],
    }
    for n, N in [("Idle_Shake", 312), ("Engine_Start", 45)]:
        for i in range(N + 1):
            for pair, val in zip(tracks[n], shake(i, N == 45)):
                pair[2].append(val)

if production:
    # Blender writes the meshes. Pack the same samples used for the native actions
    # explicitly, so glTF keeps one clip per state, even across multiple targets.
    path = out / "f100.glb"
    bpy.ops.object.select_all(action="DESELECT")
    for o in sc.objects:
        o.select_set(True)
    options = dict(
        filepath=str(path),
        export_format="GLB",
        export_animations=False,
        export_extras=True,
        export_yup=True,
        export_texcoords=False,
        use_selection=True,
    )
    try:
        bpy.ops.export_scene.gltf(
            **options,
            export_meshopt_compression_enable=True,
            export_meshopt_extension="EXT_meshopt_compression"
        )
    except (TypeError, RuntimeError):
        bpy.ops.export_scene.gltf(**options)
    raw = path.read_bytes()
    length = struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20 : 20 + length])
    binbuf = bytearray(raw[28 + length :])
    names = {o["name"]: i for i, o in enumerate(doc["nodes"])}
    coll = [names[c["name"]] for c in cols]
    root = doc["nodes"][names[origin.name]]
    root["children"] = [i for i in root["children"] if i not in coll]
    root.setdefault("extras", {}).update(
        units="m",
        forward="-X",
        manifest="f100.manifest.json",
        smokeAnchor="ANCHOR_exhaust",
    )
    doc["scenes"][0]["name"] = "F100"
    doc["scenes"].append(dict(name="Physics", nodes=coll, extras=dict(collider=True)))
    doc["animations"] = []

    def acc(vals, k, typ):
        while len(binbuf) % 4:
            binbuf.append(0)
        view = dict(buffer=0, byteOffset=len(binbuf), byteLength=len(vals) * k * 4)
        for v in vals:
            binbuf.extend(struct.pack("<" + "f" * k, *v))
        a = dict(
            bufferView=len(doc["bufferViews"]),
            componentType=5126,
            count=len(vals),
            type=typ,
        )
        if k == 1:
            a.update(min=vals[0], max=vals[-1])
        doc["bufferViews"].append(view)
        doc["accessors"].append(a)
        return len(doc["accessors"]) - 1

    for clip in clips:
        n = clip["name"]
        sam = []
        chan = []
        T = acc(
            [[i / 30] for i in range(1 + round(clip["duration"] * 30))], 1, "SCALAR"
        )
        for o, prop, vals in tracks[n]:
            if prop == "rotation_quaternion":
                data = [(x, z, -y, w) for w, x, y, z in vals]
                kind = "rotation"
            elif prop == "location":
                data = [web(v) for v in vals]
                kind = "translation"
            else:
                data = vals
                kind = "scale"
            chan.append(
                dict(sampler=len(sam), target=dict(node=names[o.name], path=kind))
            )
            sam.append(
                dict(
                    input=T,
                    output=acc(data, len(data[0]), "VEC" + str(len(data[0]))),
                    interpolation="LINEAR",
                )
            )
        doc["animations"].append(
            dict(name=n, samplers=sam, channels=chan, extras={"loop": clip["loop"]})
        )
    doc["buffers"][0]["byteLength"] = len(binbuf)
    js = json.dumps(doc, separators=(",", ":")).encode()
    js += b" " * (-len(js) % 4)
    path.write_bytes(
        struct.pack(
            "<4sIII4s", b"glTF", 2, len(js) + len(binbuf) + 28, len(js), b"JSON"
        )
        + js
        + struct.pack("<I4s", len(binbuf), b"BIN\0")
        + binbuf
    )
    spec["extensions"] = doc.get("extensionsUsed", [])
    spec["bytes"] = path.stat().st_size
    (out / "f100.manifest.json").write_text(json.dumps(spec, indent=2), encoding="utf8")
    print("EXPORT", dims, spec["extensions"], spec["bytes"], flush=True)
    import base64

    (out / "demo").mkdir(exist_ok=True)
    (out / "demo" / "offline.js").write_text(
        "window.offlineTruck="
        + json.dumps(
            dict(manifest=spec, base64=base64.b64encode(path.read_bytes()).decode())
        )
        + ";",
        encoding="utf8",
    )
    physics.hide_render = True
    physics.hide_viewport = True
    for n in ("Idle_Shake", "Engine_Start", "Wheel_Spin"):
        byobject = {}
        for o, prop, vals in tracks[n]:
            byobject.setdefault(o, []).append((prop, vals))
        for j, (o, channels) in enumerate(byobject.items()):
            ad = o.animation_data_create()
            ad.action = None
            o.rotation_mode = "QUATERNION"
            for prop, values in channels:
                for i, val in enumerate(values):
                    setattr(o, prop, val)
                    o.keyframe_insert(data_path=prop, frame=i)
            act = ad.action
            act.name = n if not j else n + " • " + o.name
            act.use_fake_user = True
            for layer in act.layers:
                for strip in layer.strips:
                    for bag in strip.channelbags:
                        for fc in bag.fcurves:
                            for key in fc.keyframe_points:
                                key.interpolation = "LINEAR"
            ad.action = None
            tr = ad.nla_tracks.new()
            tr.name = n
            st = tr.strips.new(
                act.name,
                {"Idle_Shake": 0, "Engine_Start": 330, "Wheel_Spin": 390}[n],
                act,
            )
            st.extrapolation = "NOTHING"
            if o != ride:
                o.rotation_quaternion = (1, 0, 0, 0)
    for label, start in [
        ("Idle • 10.4 s", 0),
        ("Exhaust", 60),
        ("Loop boundary", 312),
        ("Engine start", 330),
        ("Lights on", 350),
        ("Wheel spin", 390),
    ]:
        sc.timeline_markers.new(label, frame=start)
    control.scale = (1, 1, 1)
    drive = (
        lamp.node_tree.nodes["Principled BSDF"]
        .inputs["Emission Strength"]
        .driver_add("default_value")
        .driver
    )
    var = drive.variables.new()
    var.name = "gain"
    var.type = "TRANSFORMS"
    var.targets[0].id = control
    var.targets[0].transform_type = "SCALE_X"
    var.targets[0].transform_space = "LOCAL_SPACE"
    drive.expression = "2.85*gain"
    # A single shared 20-face mesh, recycled by 40 animated objects.
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    puff = bpy.data.meshes.new("Soot • 20 faces")
    bm.to_mesh(puff)
    bm.free()
    puff.materials.append(smog)

    def curve(points, u):
        for (a, b), (c, d) in zip(points, points[1:]):
            if u <= c:
                return b + (d - b) * (u - a) / (c - a)
        return 0

    info = smog.node_tree.nodes.new("ShaderNodeObjectInfo")
    smog.node_tree.links.new(
        info.outputs["Alpha"],
        smog.node_tree.nodes.get("Principled BSDF").inputs["Alpha"],
    )

    def key(o, i, loc, r, angle, alpha=0):
        o.color = (1, 1, 1, alpha)
        o.keyframe_insert(data_path="color", index=3, frame=i)
        o.location = loc
        o.scale = (r, r, r)
        o.rotation_euler = (angle * 0.63, angle, 0.43 * angle)
        for prop in ("location", "scale", "rotation_euler"):
            o.keyframe_insert(data_path=prop, frame=i)

    source = bpy.data.objects[smoke["anchor"]].location.copy()
    pool = []
    for j in range(smoke["pool"]):
        o = obj("Puff_%02d" % j, puff, fx)
        pool.append(o)
        key(o, 0, source, 0, 0)
        o.animation_data.action.name = "Soot %02d" % j
        o.animation_data.action.use_fake_user = True
    for j in range(math.ceil((10.4 - smoke["delay"]) * smoke["rate"])):
        birth = round(30 * (smoke["delay"] + j / smoke["rate"]))
        life = round(30 * rng.uniform(*smoke["lifetime"]))
        if birth + life > 312:
            continue
        o = pool[j % len(pool)]
        v = [rng.uniform(a, b) for a, b in zip(*smoke["velocity"])]
        speed = rng.uniform(*smoke["angularSpeed"])
        size = rng.choice(smoke["radii"])
        a = rng.uniform(0, 6.28)
        for i in list(range(0, life, 3)) + [life]:
            u = i / life
            t = i / 30
            distance = (1 - exp(-smoke["horizontalDrag"] * t)) / smoke["horizontalDrag"]
            spread = smoke["spread"] * u
            loc = source + Vector(
                (
                    distance * v[0] + spread * sin(a + 3 * t),
                    -distance * v[2] + spread * cos(a + 2 * t),
                    v[1] * t + 0.5 * smoke["drift"][1] * t * t,
                )
            )
            r = size * curve(smoke["scaleCurve"], u)
            key(o, birth + i, loc, r, a + t * speed, curve(smoke["opacityCurve"], u))
    for o in pool:
        key(o, 312, source, 0, 0)
        for layer in o.animation_data.action.layers:
            for st in layer.strips:
                for bag in st.channelbags:
                    for fc in bag.fcurves:
                        for k in fc.keyframe_points:
                            k.interpolation = "LINEAR"
    sc.frame_set(0)

# Photo stage
floor = mat("Indigo cyclorama", "343D86", 0.412, 0.196)
# Studio-only, camera-space indigo paper. Distance ramps soften the two light pools.
tree = floor.node_tree


def shader_node(kind, x, y):
    node = tree.nodes.new(kind)
    node.location = (x, y)
    return node


paper = tree.nodes.get("Principled BSDF")
paper.location = (500, 280)
tree.nodes.get("Material Output").location = (830, 280)
uv = shader_node("ShaderNodeTexCoord", -1000, 250).outputs["Window"]


def pool_color(center, radius, tint, under, y):
    distance = shader_node("ShaderNodeVectorMath", -740, y)
    distance.operation = "DISTANCE"
    distance.inputs[1].default_value = (*center, 0)
    tree.links.new(uv, distance.inputs[0])
    scale = shader_node("ShaderNodeMapRange", -505, y)
    scale.interpolation_type = "SMOOTHSTEP"
    scale.inputs[2].default_value = radius
    tree.links.new(distance.outputs["Value"], scale.inputs[0])
    mix = shader_node("ShaderNodeMixRGB", -215, y)
    tree.links.new(scale.outputs[0], mix.inputs[0])
    mix.inputs[1].default_value = rgb(tint)
    if isinstance(under, str):
        mix.inputs[2].default_value = rgb(under)
    else:
        tree.links.new(under, mix.inputs[2])
    return mix.outputs[0]


tone = pool_color((0.42, 0.57), 0.44, "556EA3", "363A82", 440)
tone = pool_color((0.105, 0.035), 0.435, "7884CF", tone, 90)
tree.links.new(tone, paper.inputs["Base Color"])
tree.links.new(tone, paper.inputs["Emission Color"])
paper.inputs["Emission Strength"].default_value = 0.044
mesh(
    "Seamless",
    [
        (-100, -100, -0.001),
        (100, -100, -0.001),
        (100, 100, -0.001),
        (-100, 100, -0.001),
    ],
    [(0, 1, 2, 3)],
    floor,
    c=studio,
    parent=None,
    smooth=False,
)
sc.world = bpy.data.worlds.new("Blue hour")
sc.world.use_nodes = True
bg = sc.world.node_tree.nodes["Background"]
bg.inputs[0].default_value = (0.36, 0.40, 0.52, 1)
bg.inputs[1].default_value = 0.40


def aim(o, t):
    o.rotation_euler = (Vector(t) - o.location).to_track_quat("-Z", "Y").to_euler()


def soft(n, loc, e, size, color, t=(0, 0, 0.5), w=0):
    d = bpy.data.lights.new(n, "AREA")
    d.energy = e
    d.shape = "RECTANGLE"
    d.size = size
    d.size_y = w or size
    d.color = color
    o = obj(n, d, studio, None, loc)
    aim(o, t)


soft("Key", (-2.0, 4.35, 6.45), 365, 5.75, (1, 0.96, 0.84), w=5.5)
soft("Fill", (2, -4.6, 4.4), 121, 5.4, (0.79, 0.88, 1), w=4.6)
soft("Rim", (4.95, 4.8, 4.15), 411, 4.8, (0.86, 0.95, 1), w=4.4)
soft("Low strip", (-0.3, -5.2, 1.4), 24, 5.6, (0.80, 0.90, 1), w=2.5)
soft("Amber fill", (-5.7, -1.9, 2.8), 46, 5.4, (1, 0.71, 0.39), w=5.0)
soft(
    "Crown diffusion",
    (1.9, 4.9, 3.8),
    98,
    3.9,
    (0.91, 0.97, 1),
    t=(-1.6, 0, 1.05),
    w=3.8,
)
for o in studio.objects:
    if o.type == "LIGHT":
        o.data.shape = "ELLIPSE"
if production:
    # Warm pools follow the same gain envelope as the lamp material.
    for side in ("L", "R"):
        light = bpy.data.lights.new("Sealed beam pool " + side, "SPOT")
        light.color = (1, 0.56, 0.23)
        light.shadow_soft_size = 0.19
        light.energy = 46
        light.use_shadow = False
        light.spot_size = radians(102)
        light.spot_blend = 1
        o = obj(
            "Lamp pool " + side,
            light,
            studio,
            ride,
            (-2.74, -0.548 if side == "L" else 0.548, 0.467),
        )
        gain = light.driver_add("energy").driver
        var = gain.variables.new()
        var.name = "g"
        var.type = "TRANSFORMS"
        var.targets[0].id = control
        var.targets[0].transform_type = "SCALE_X"
        var.targets[0].transform_space = "LOCAL_SPACE"
        gain.expression = "46*g"
    group = bpy.data.node_groups.new("Sealed beam diffusion", "CompositorNodeTree")
    sc.compositing_node_group = group
    group.interface.new_socket(
        name="Image", in_out="OUTPUT", socket_type="NodeSocketColor"
    )
    src = group.nodes.new("CompositorNodeRLayers")
    dst = group.nodes.new("NodeGroupOutput")
    glow = group.nodes.new("CompositorNodeGlare")
    glow.inputs["Type"].default_value = "Fog Glow"
    glow.inputs["Size"].default_value = 0.103
    glow.inputs["Threshold"].default_value = 1.54
    glow.inputs["Strength"].default_value = 0.35
    src.location = (-330, 0)
    dst.location = (320, 0)
    group.links.new(src.outputs["Image"], glow.inputs["Image"])
    group.links.new(glow.outputs["Image"], dst.inputs["Image"])
cam = obj("Camera", bpy.data.cameras.new("Camera"), studio)
sc.camera = cam
cam.data.type = "ORTHO"


def angle(a=45.7, e=26.45, sz=8.20, z=0.35):
    # Fit using the two wheel centres and the parallel bed rails.
    side = a == 90 and e == 26.6
    hero = a == 45.7 and e == 26.45
    if side:
        sz = 8.205
    a, e = radians(a), radians(e)
    cam.location = Vector((-cos(a) * cos(e), -sin(a) * cos(e), sin(e))) * 14 + Vector(
        (0, 0, z)
    )
    aim(cam, (0, 0, z))
    cam.data.ortho_scale = sz
    if side or hero:
        cx, cy = (537.7, 421.3) if side else (536.5, 406.5)
        cam.location += cam.rotation_euler.to_matrix() @ Vector(
            ((512 - cx) * sz / 1024, (cy - 384) * sz / 1024, 0)
        ) - Vector((0, 0, z))


angle()
sc.render.engine = "CYCLES"
sc.cycles.samples = 12
sc.cycles.use_denoising = True
sc.cycles.max_bounces = 5
sc.render.resolution_x = 1024
sc.render.resolution_y = 768
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"


def render(n, sz=1024, samples=12):
    sc.render.resolution_x = sz
    sc.render.resolution_y = sz * 3 // 4
    sc.cycles.samples = samples
    sc.render.filepath = str(views / (n + ".png"))
    bpy.ops.render.render(write_still=True)


# Audit mode exports projected vehicle triangles in pixel coordinates. This
# excludes the studio, shadows, emission halos, physics and smoke by design.
def project_vehicle(file):
    import numpy as np

    bpy.context.view_layer.update()
    tocam = cam.matrix_world.inverted()
    chunks = []
    for o in truck:
        me = o.data
        me.calc_loop_triangles()
        loc = np.empty(len(me.vertices) * 3, dtype=np.float32)
        idx = np.empty(len(me.loop_triangles) * 3, dtype=np.int32)
        me.vertices.foreach_get("co", loc)
        me.loop_triangles.foreach_get("vertices", idx)
        mat = np.array(tocam @ o.matrix_world)
        xy = (loc.reshape(-1, 3) @ mat[:2, :3].T + mat[:2, 3]) * [
            1024 / cam.data.ortho_scale,
            -1024 / cam.data.ortho_scale,
        ] + [512, 384]
        chunks.append(xy[idx])
    np.concatenate(chunks).astype("<f4").tofile(str(file))


if phase == "audit":
    tag = sys.argv[sys.argv.index("--") + 2]
    if tag == "09":
        sc.frame_set(120)
    for view, args in [("hero", ()), ("side", (90, 26.6, 8.24, 0.47))]:
        angle(*args)
        project_vehicle(views / (tag + view + ".tri"))
        render(tag + view, 1024, 6)
    if tag == "09":
        angle()
        for frame in [72, 78, 90]:
            sc.frame_set(frame)
            render("exhaust" + str(frame), 800, 5)

if phase == "study":
    render("idea", 1024, 9)
    cam.location += Vector((-0.72, 0.66, 0.24))
    cam.data.ortho_scale = 4.12
    render("study", 900, 10)

if phase in ["clay", "block"]:
    gray = mat("Study", "A3A9B1", 0.49)
    for o in truck:
        o.data.materials[0] = gray
print("BODY TRIANGLES", tri, flush=True)
if block:
    angle(90, 0, 5.8, 0.94)
    render("block-side", 640, 4)
    angle()
    render("block", 640, 4)
elif phase in ["look", "clay"]:
    render(phase, 800, 6)
    if phase == "look":
        for n, a, e, sz, z in [
            ("nose", 0, 9, 3.55, 0.94),
            ("profile", 90, 26.6, 8.25, 0.58),
            ("rear", 138, 25, 7.5, 0.72),
        ]:
            angle(a, e, sz, z)
            render(n, 640, 5)

if production:
    sc.render.filepath = "//previews/frame_"
    sc.frame_set(0)
    angle()
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            s = area.spaces.active
            s.region_3d.view_perspective = "CAMERA"
            s.overlay.show_overlays = False
            s.shading.color_type = "MATERIAL"
            s.shading.light = "STUDIO"
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "f100.blend"), compress=True)
    if phase in ("fast", "final"):
        sc.frame_set(330)
        render("crank-off", 640, 5)
        sc.frame_set(350)
        render("crank-on", 640, 5)
        sc.frame_set(0)
    if phase == "rig":
        sc.frame_set(120)
        render("exhaust-test", 800, 6)
    if phase == "final":
        project_vehicle(views / "10hero.tri")
        render("three-quarter", 1024, 32)
        cam.location += Vector((-0.835, 0.60, 0.24))
        cam.data.ortho_scale = 4.91
        render("hood-and-roof", 1280, 23)
        angle()
        sc.frame_set(120)
        render("idle", 1024, 20)
        sc.frame_set(0)
        for n, a, e, sz, z in [
            ("front", 0, 0, 3.65, 0.92),
            ("side", 90, 0, 6.46, 0.92),
            ("back", 180, 0, 3.65, 0.92),
            ("top", 90, 90, 6.46, 0.92),
            ("rear-quarter", 138, 26.6, 7.8, 0.62),
            ("side-elevated", 90, 26.6, 8.24, 0.47),
        ]:
            angle(a, e, sz, z)
            if n == "side-elevated":
                project_vehicle(views / "10side.tri")
            render(n, 1024, 13)
