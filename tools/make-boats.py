"""Make the Regatta's boat, a painted wooden toy sailboat, as a GLB.

    python tools/make-boats.py public/models          (Blender's `bpy` module, from PyPI)
    blender -b -P tools/make-boats.py -- public/models

The boat is made to the size of its collision box (`boatHalf` in src/core/tuning.ts: 0.44 across,
1 long) with a seat for the marble at its middle, where the Stage puts the marble that rides it
(`boatHalf[1] + marbleRadius` over the water). It is low-poly and flat-shaded like the Kenney
kit, with every hard edge bevelled twice so it catches the light, and painted flat: no grain
(rule 30, Joel's choice of 2026-12-18). Ambient occlusion is baked into the vertex colours.

Three objects, so the Stage can draw each fleet-wide in one instanced draw and paint them apart:
  hull   the body and its deck plate, white times its occlusion (the sides a shade darker): the
         Stage paints it per boat
  trim   seat, rubrails, mast and its cap, in their own colours: never painted
  sail   the boom and the sail, made with the mast at the origin so the Stage can turn it about
         the mast; one shape key, `full`, bellies the sail to starboard, and the Stage sets it
         from -1 to 1 by the wind
This script is the source: no .blend is kept. Sizes are written the way the game has them: x
across (+ to starboard), y up, z along (+ to the bow); `g()` turns them into Blender's.
"""
import math
import os
import sys

import bpy  # first: as a module from PyPI, bpy makes bmesh importable
import bmesh

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else 'public/models')

HALF_W = 0.24  # a little wider than the collision box, so the marble's seat fits inside the rails
LENGTH = 1.0
SEAT_R = 0.205  # the marble is 0.4 across
MAST_Z = 0.27
BOOM_Y = 0.56
TOP_Y = 1.08


def g(x, y, z):
    """The game's x across, y up, z along, as Blender's coordinates (glTF export turns them back)."""
    return (x, -z, y)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def half_width(z):
    """The hull's half-width along its length: a fine bow, full middle, a transom a little narrower."""
    t = (z + 0.5) / LENGTH  # 0 at the stern, 1 at the bow
    if t > 0.45:
        u = (t - 0.45) / 0.55
        return HALF_W * max(0.0, 1 - u ** 2.2) ** 0.55
    return HALF_W * (0.84 + 0.16 * math.sin(t / 0.45 * math.pi / 2))


def sheer(z):
    """The deck's height along the boat: rising towards the bow, as a toy's does."""
    t = (z + 0.5) / LENGTH
    return 0.09 + 0.07 * t ** 2.5


def keel(z):
    t = (z + 0.5) / LENGTH
    return -0.13 + 0.07 * max(0.0, t - 0.6) / 0.4


def make_hull():
    """The body: stations along its length, each a rounded section from rail to keel."""
    stations = [-0.5, -0.38, -0.22, -0.05, 0.12, 0.26, 0.37, 0.45]
    per_side = 4
    bm = bmesh.new()
    rings = []
    for z in stations:
        w = half_width(z)
        top = sheer(z)
        bot = keel(z)
        ring = []
        # Starboard rail down to the keel and back up to the port rail.
        for k in range(-per_side, per_side + 1):
            a = (k / per_side) * (math.pi / 2)
            x = w * math.copysign(abs(math.sin(a)) ** 0.55, a)
            y = top - (top - bot) * (math.cos(a) ** 1.6)
            ring.append(bm.verts.new(g(x, y, z)))
        rings.append(ring)
    bow = bm.verts.new(g(0, sheer(0.5) + 0.01, 0.5))
    bow_low = bm.verts.new(g(0, keel(0.5) + 0.02, 0.48))
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(len(r0) - 1):
            bm.faces.new((r0[k], r0[k + 1], r1[k + 1], r1[k]))
    # The bow closes on a stem: the last ring's points join the stem's two points.
    last = rings[-1]
    mid = per_side
    for k in range(len(last) - 1):
        stem = bow if abs(k + 0.5 - mid) > mid * 0.5 else bow_low
        bm.faces.new((last[k], last[k + 1], stem))
    # The transom: a flat face across the stern.
    bm.faces.new(list(reversed(rings[0])))
    # The deck: across the top of each ring, from rail to rail.
    for r0, r1 in zip(rings, rings[1:]):
        bm.faces.new((r0[-1], r0[0], r1[0], r1[-1]))
    bm.faces.new((rings[-1][0], rings[-1][-1], bow))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new('hull')
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('hull', mesh)
    bpy.context.scene.collection.objects.link(obj)
    bevel(obj, 0.012, angle=35, segments=1)
    return obj


def bevel(obj, width, angle=30, segments=2):
    mod = obj.modifiers.new('bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier='bevel')
    obj.select_set(False)


def box(name, x0, x1, y0, y1, z0, z1, bev=0.008):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        x = x0 if v.co.x < 0 else x1
        y = y0 if v.co.z < 0 else y1
        z = z0 if v.co.y > 0 else z1
        v.co = g(x, y, z)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if bev:
        bevel(obj, bev, angle=60)
    return obj


def cylinder(name, x, z, y0, y1, r, sides=8, bev=0.004):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=r, radius2=r, depth=y1 - y0)
    for v in bm.verts:
        v.co = g(x + v.co.x, (y0 + y1) / 2 + v.co.z, z - v.co.y)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if bev:
        bevel(obj, bev, angle=60)
    return obj


def ring(name, y, r_in, r_out, h, sides=12):
    """The marble's seat: a low round coaming standing on the deck at the boat's middle."""
    bm = bmesh.new()
    outer = []
    inner = []
    for k in range(sides):
        a = 2 * math.pi * k / sides
        for lst, r in ((outer, r_out), (inner, r_in)):
            lst.append((bm.verts.new(g(math.cos(a) * r, y, math.sin(a) * r)), bm.verts.new(g(math.cos(a) * r, y + h, math.sin(a) * r))))
    for k in range(sides):
        n = (k + 1) % sides
        bm.faces.new((outer[k][0], outer[n][0], outer[n][1], outer[k][1]))
        bm.faces.new((inner[k][1], inner[n][1], inner[n][0], inner[k][0]))
        bm.faces.new((outer[k][1], outer[n][1], inner[n][1], inner[k][1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bevel(obj, 0.006, angle=50)
    return obj


def paint(obj, rgb):
    """A flat colour into the object's vertex colours, multiplied later by the baked occlusion."""
    mesh = obj.data
    attr = mesh.color_attributes.get('Color') or mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for c in attr.data:
        c.color = (*rgb, 1.0)


def join(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.name = name
    return obj


def make_sail():
    """Boom and sail, with the mast at the origin. The sail is a triangle from the boom to the masthead, its belly a shape key."""
    bm = bmesh.new()
    # The boom: a thin square bar from the mast to the stern.
    s = 0.014
    corners = [(-s, -s), (s, -s), (s, s), (-s, s)]
    fore = [bm.verts.new(g(cx, BOOM_Y + cy, 0.0)) for cx, cy in corners]
    aft = [bm.verts.new(g(cx, BOOM_Y + cy, -0.58)) for cx, cy in corners]
    for k in range(4):
        n = (k + 1) % 4
        bm.faces.new((fore[k], fore[n], aft[n], aft[k]))
    bm.faces.new(list(reversed(fore)))
    bm.faces.new(aft)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new('boom')
    bm.to_mesh(mesh)
    bm.free()
    boom = bpy.data.objects.new('boom', mesh)
    bpy.context.scene.collection.objects.link(boom)
    paint(boom, (0.42, 0.27, 0.15))

    # The sail: rows from the boom up the mast, each row narrower, so a triangle of quads.
    rows, cols = 5, 4
    foot = 0.56  # how far aft along the boom the sail reaches
    bm = bmesh.new()
    grid = []
    for r in range(rows + 1):
        v = r / rows
        y = BOOM_Y + 0.03 + (TOP_Y - BOOM_Y - 0.03) * v
        width = foot * (1 - v) ** 1.05
        row = []
        for c in range(cols + 1):
            u = c / cols
            row.append(bm.verts.new(g(0, y, -width * u)))
        grid.append(row)
    for r in range(rows):
        for c in range(cols):
            bm.faces.new((grid[r][c], grid[r][c + 1], grid[r + 1][c + 1], grid[r + 1][c]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    mesh = bpy.data.meshes.new('sailcloth')
    bm.to_mesh(mesh)
    bm.free()
    cloth = bpy.data.objects.new('sailcloth', mesh)
    bpy.context.scene.collection.objects.link(cloth)
    # Both faces of the cloth are seen: a thin second skin turned the other way.
    sol = cloth.modifiers.new('solid', 'SOLIDIFY')
    sol.thickness = 0.006
    bpy.context.view_layer.objects.active = cloth
    cloth.select_set(True)
    bpy.ops.object.modifier_apply(modifier='solid')
    cloth.select_set(False)
    paint(cloth, (1.0, 1.0, 1.0))

    sail = join('sail', [cloth, boom])
    # The belly: each point of the cloth pushed to starboard by how far it is from the cloth's edges.
    sail.shape_key_add(name='Basis')
    full = sail.shape_key_add(name='full')
    for i, v in enumerate(sail.data.vertices):
        x, by, bz = v.co
        y = bz
        z = -by
        if y < BOOM_Y + 0.02:
            continue  # the boom does not belly
        v_up = min(1.0, max(0.0, (y - BOOM_Y) / (TOP_Y - BOOM_Y)))
        width = foot * max(1e-3, (1 - v_up) ** 1.05)
        u = min(1.0, max(0.0, -z / width))
        belly = 0.11 * math.sin(math.pi * u) ** 0.9 * (1 - v_up) ** 0.6 * math.sin(math.pi * min(1, v_up * 1.4 + 0.15))
        nx, ny, nz = g(x + belly, y, z)
        full.data[i].co = (nx, ny, nz)
    return sail


def strip(name, points, section):
    """A bar swept along `points` (game x, y, z), its cross-section `section`: (across, up) offsets
    from each point, across turned outward from the boat's middle line. Closed at both ends."""
    bm = bmesh.new()
    rings = []
    for x, y, z in points:
        out = 1 if x >= 0 else -1
        rings.append([bm.verts.new(g(x + out * a, y + b, z)) for a, b in section])
    n = len(section)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(n):
            bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    bm.faces.new(rings[0])
    bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_deck():
    """A deck plate laid over the hull's top a little inside its rails and following the sheer up to the bow."""
    stations = [-0.5, -0.38, -0.22, -0.05, 0.12, 0.26, 0.37, 0.45]
    inset = 0.028
    bm = bmesh.new()
    rows = []
    for z in stations:
        w = max(0.004, half_width(z) - inset)
        y = sheer(z) + 0.004
        zz = max(-0.5 + inset, z)
        rows.append((bm.verts.new(g(-w, y, zz)), bm.verts.new(g(w, y, zz))))
    tip_z = 0.5 - inset * 2.2
    tip = bm.verts.new(g(0, sheer(tip_z) + 0.004, tip_z))
    for (a0, b0), (a1, b1) in zip(rows, rows[1:]):
        bm.faces.new((a0, b0, b1, a1))
    bm.faces.new((rows[-1][0], rows[-1][1], tip))
    # Give the plate a thickness so its edge catches the light.
    faces = list(bm.faces)
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    for v in [e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)]:
        v.co.z -= 0.012
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new('deck')
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('deck', mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_trim():
    parts = []
    cream = (0.93, 0.84, 0.62)
    deck_y = sheer(0.0)
    seat = ring('seat', deck_y, SEAT_R, SEAT_R + 0.035, 0.05)
    paint(seat, cream)
    parts.append(seat)
    # The rubrail: a rounded bar just under the sheer, following the hull's side from the transom
    # to where the bow narrows.
    zs = [-0.5 + 0.004 + k * 0.06 for k in range(14)]
    section = [(0.0, 0.012), (0.012, 0.008), (0.016, -0.004), (0.006, -0.014), (0.0, -0.014)]
    for side in (-1, 1):
        pts = [(side * (half_width(z) - 0.004), sheer(z) - 0.022, z) for z in zs]
        rail = strip('rail', pts, section)
        paint(rail, cream)
        parts.append(rail)
    mast = cylinder('mast', 0, MAST_Z, sheer(MAST_Z) - 0.02, TOP_Y + 0.04, 0.02, sides=8)
    paint(mast, (0.62, 0.43, 0.24))
    parts.append(mast)
    cap = cylinder('cap', 0, MAST_Z, TOP_Y + 0.04, TOP_Y + 0.08, 0.034, sides=8)
    paint(cap, cream)
    parts.append(cap)
    return join('trim', parts)


def bake_occlusion(objs):
    """Ambient occlusion into each object's vertex colours, multiplying the paint, by Cycles."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 64
    for obj in objs:
        mesh = obj.data
        ao = mesh.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER')
        mesh.color_attributes.active_color = ao
        mat = bpy.data.materials.new(obj.name + '-bake')
        mat.use_nodes = True
        mesh.materials.clear()
        mesh.materials.append(mat)
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        try:
            bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        except RuntimeError as err:
            print('bake failed, occlusion left out:', err)
            continue
        paint_attr = mesh.color_attributes.get('Color')
        if paint_attr is None:
            paint_attr = mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
            for c in paint_attr.data:
                c.color = (1, 1, 1, 1)
        for p, a in zip(paint_attr.data, ao.data):
            # Soften the occlusion: a toy is lit all round in a playroom.
            k = 0.45 + 0.55 * a.color[0]
            p.color = (p.color[0] * k, p.color[1] * k, p.color[2] * k, 1.0)
        mesh.color_attributes.remove(ao)
        mesh.color_attributes.active_color = mesh.color_attributes.get('Color')
        mesh.materials.clear()


def flat(obj):
    for poly in obj.data.polygons:
        poly.use_smooth = False


def export(path, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_apply=False, export_morph=True, export_morph_normal=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='NONE', export_yup=True)


def main():
    clear()
    hull = make_hull()
    # The sides a shade under the deck, so the boat reads as one colour from above and has a waterline's weight from the side.
    paint(hull, (0.78, 0.78, 0.78))
    deck = make_deck()
    paint(deck, (1.0, 1.0, 1.0))
    hull = join('hull', [hull, deck])
    trim = make_trim()
    sail = make_sail()
    for o in (hull, trim, sail):
        flat(o)
    bake_occlusion([hull, trim])
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'boat.glb')
    export(path, [hull, trim, sail])
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in (hull, trim, sail))
    print(f'wrote {path}: {tris} triangles')


main()
