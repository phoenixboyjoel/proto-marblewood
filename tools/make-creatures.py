"""Make the sea's rare set pieces as toys, one GLB: public/models/creatures.glb.

    python tools/make-creatures.py public/models          (Blender's `bpy` module, from PyPI)
    blender -b -P tools/make-creatures.py -- public/models

Painted wooden toys like the boat (tools/make-boats.py): low-poly, flat-shaded, every hard edge
bevelled, painted flat in vertex colours with ambient occlusion baked in by Cycles, no grain
(rule 30: they move). No game's creature is the model for any of them (rule 2). Four objects:

  tentacle  one arm of the kraken, standing 1 high on its base, tapering to a curled tip, its
            back dark and its suckered front pale. The Stage draws eight of them and bends each
            in the vertex shader by its height, so it has many rings and no rig.
  whale     the white whale, 5.2 long (twice `rare.whaleLength`), its blunt rounded head to +z,
            a hump and knuckles, a narrow jaw, flippers, notched flukes, a dark eye each side. Its middle is at the origin, its belly at y -0.5.
  head      the serpent's head, 1 long, to +z, with a crest. Its body is a tube the Stage
            builds along its trail each frame (src/render/creatures.ts).
  siren     a carved figure sitting on a rock, the rock's foot at y 0, facing +z.

This script is the source: no .blend is kept. Sizes are written the way the game has them: x
across, y up, z forward; `g()` turns them into Blender's.
"""
import math
import os
import sys

import bpy  # first: as a module from PyPI, bpy makes bmesh importable
import bmesh

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = os.path.abspath(ARGS[0] if ARGS else 'public/models')


def g(x, y, z):
    return (x, -z, y)


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def link(name, bm):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def bevel(obj, width, angle=30, segments=1):
    mod = obj.modifiers.new('bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.modifier_apply(modifier='bevel')
    obj.select_set(False)


def loft(name, rings, sides=12, power=2.5, cap=True):
    """A body through cross sections: each ring is (z, y, half-width, half-height), a superellipse,
    or (z, y, half-width, half-height, power) for a ring of its own squareness."""
    bm = bmesh.new()
    loops = []
    for ring in rings:
        z, y, hw, hh = ring[:4]
        power = ring[4] if len(ring) > 4 else power
        loop = []
        for k in range(sides):
            a = 2 * math.pi * k / sides
            c, s = math.cos(a), math.sin(a)
            x = hw * math.copysign(abs(c) ** (2 / power), c)
            yy = y + hh * math.copysign(abs(s) ** (2 / power), s)
            loop.append(bm.verts.new(g(x, yy, z)))
        loops.append(loop)
    for r in range(len(loops) - 1):
        for k in range(sides):
            n = (k + 1) % sides
            bm.faces.new((loops[r][k], loops[r][n], loops[r + 1][n], loops[r + 1][k]))
    if cap:
        bm.faces.new(list(reversed(loops[0])))
        bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return link(name, bm)


def paint_by(obj, colour_at):
    """Vertex colours from a function of each corner's place, in the game's terms."""
    mesh = obj.data
    attr = mesh.color_attributes.get('Color') or mesh.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
    for poly in mesh.polygons:
        # One colour a face, from its middle: a painted toy's colours change at an edge.
        cx = sum(mesh.vertices[v].co.x for v in poly.vertices) / len(poly.vertices)
        cy = sum(mesh.vertices[v].co.y for v in poly.vertices) / len(poly.vertices)
        cz = sum(mesh.vertices[v].co.z for v in poly.vertices) / len(poly.vertices)
        rgb = colour_at(cx, cz, -cy, poly.normal)
        for li in poly.loop_indices:
            attr.data[li].color = (*rgb, 1.0)


def paint(obj, rgb):
    paint_by(obj, lambda x, y, z, n: rgb)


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


def sphere(name, x, y, z, r, rgb, segments=10, rings=6):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=r)
    for v in bm.verts:
        v.co = g(x + v.co.x, y + v.co.z, z - v.co.y)
    obj = link(name, bm)
    paint(obj, rgb)
    return obj


def make_tentacle():
    """An arm 1 high: a tapered column whose last fifth curls over, back dark, front pale with suckers."""
    rings = []
    steps = 26
    for k in range(steps + 1):
        t = k / steps
        r = 0.17 * (1 - t) ** 0.85 + 0.018
        rings.append((t, r))
    bm = bmesh.new()
    sides = 10
    loops = []
    for t, r in rings:
        # Up the y axis; the tip curls forward (+z) over its last fifth.
        curl = max(0.0, (t - 0.8) / 0.2)
        a = curl * 1.6
        cy = min(t, 0.8) + (math.sin(a) / 1.6) * 0.2 if curl > 0 else t
        cz = (1 - math.cos(a)) / 1.6 * 0.2 if curl > 0 else 0.0
        loop = []
        for k in range(sides):
            b = 2 * math.pi * k / sides
            ox, oz = math.cos(b) * r, math.sin(b) * r
            # The ring turns with the curl.
            y = cy - oz * math.sin(a)
            z = cz + oz * math.cos(a)
            loop.append(bm.verts.new(g(ox, y, z)))
        loops.append(loop)
    for r in range(len(loops) - 1):
        for k in range(sides):
            n = (k + 1) % sides
            bm.faces.new((loops[r][k], loops[r][n], loops[r + 1][n], loops[r + 1][k]))
    bm.faces.new(list(reversed(loops[0])))
    bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    arm = link('tentacle', bm)

    def colour(x, y, z, n):
        front = n.y < -0.6  # Blender's -y is the game's +z: the arm's front
        return (0.96, 0.78, 0.66) if front else (0.62, 0.16, 0.30)

    paint_by(arm, colour)
    suckers = []
    for k in range(9):
        t = 0.08 + k * 0.085
        r = 0.17 * (1 - t) ** 0.85 + 0.018
        suckers.append(sphere(f'sucker{k}', 0, t, r * 0.9, r * 0.32, (0.99, 0.9, 0.82), 8, 4))
    return join('tentacle', [arm] + suckers)


def make_whale():
    """The white whale: a rounded body tapering to a narrow tail stock with knuckles on its back, a
    blunt, rounded head a third of its length, a hump, a narrow lower jaw, flippers, notched flukes;
    eyes low on the head. A whale's lines, a toy's paint."""
    rings = [
        # z (forward), y middle, half-width, half-height, squareness: round behind, blunter at the head
        (-2.58, 0.06, 0.06, 0.09, 2.0),
        (-2.4, 0.07, 0.10, 0.16, 2.0),
        (-2.1, 0.09, 0.15, 0.25, 2.0),
        (-1.75, 0.11, 0.24, 0.34, 2.0),
        (-1.3, 0.13, 0.40, 0.46, 2.0),
        (-0.75, 0.13, 0.58, 0.57, 2.1),
        (-0.1, 0.13, 0.72, 0.63, 2.2),
        (0.6, 0.14, 0.78, 0.66, 2.3),
        (1.25, 0.15, 0.76, 0.67, 2.6),
        (1.85, 0.16, 0.71, 0.65, 2.9),
        (2.3, 0.16, 0.64, 0.61, 3.0),
        (2.52, 0.15, 0.54, 0.53, 2.9),
        (2.62, 0.13, 0.32, 0.34, 2.6),
    ]
    body = loft('whale-body', rings, sides=20, power=2.2)
    bevel(body, 0.03, angle=40)
    # The hump, two thirds back, and the knuckles running down the tail stock behind it.
    ridge = loft('whale-hump', [(-1.55, 0.58, 0.02, 0.02), (-1.25, 0.62, 0.10, 0.12), (-0.95, 0.70, 0.13, 0.12), (-0.7, 0.72, 0.03, 0.03)], sides=8, power=2.0)
    knuckles = [loft(f'knuckle{k}', [(z - 0.07, y, 0.02, 0.02), (z, y + 0.04, 0.06, 0.05), (z + 0.07, y, 0.02, 0.02)], sides=6, power=2.0) for k, (z, y) in enumerate([(-1.75, 0.43), (-2.0, 0.34), (-2.22, 0.27)])]
    # The lower jaw: long and narrow under the head, its tip short of the snout.
    jaw = loft('whale-jaw', [(0.5, -0.42, 0.05, 0.05), (0.9, -0.5, 0.24, 0.09), (1.7, -0.53, 0.26, 0.09), (2.2, -0.5, 0.2, 0.08), (2.4, -0.47, 0.07, 0.05)], sides=10, power=2.0)
    # The flippers: flat paddles low behind the head, swept back.
    fins = []
    for side in (1, -1):
        bm = bmesh.new()
        outline = [(0.66, 0.95), (0.95, 0.75), (1.22, 0.45), (1.18, 0.38), (0.84, 0.55), (0.62, 0.75)]
        top = [bm.verts.new(g(side * x, -0.28 - 0.18 * (x - 0.62), z)) for x, z in outline]
        bot = [bm.verts.new(g(side * x, -0.33 - 0.18 * (x - 0.62), z)) for x, z in outline]
        n = len(outline)
        bm.faces.new(top)
        bm.faces.new(list(reversed(bot)))
        for k in range(n):
            m = (k + 1) % n
            bm.faces.new((top[k], bot[k], bot[m], top[m]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        fin = link(f'flipper{side}', bm)
        bevel(fin, 0.015, angle=40)
        fins.append(fin)
    # The flukes: a swept plate across the tail's end, notched in the middle.
    bm = bmesh.new()
    pts = [(-1.2, -3.0), (-0.75, -2.72), (-0.3, -2.52), (0, -2.5), (0.3, -2.52), (0.75, -2.72), (1.2, -3.0), (0.7, -2.9), (0.1, -2.78), (0, -2.7), (-0.1, -2.78), (-0.7, -2.9)]
    top = [bm.verts.new(g(x, 0.12, z)) for x, z in pts]
    bot = [bm.verts.new(g(x, 0.0, z)) for x, z in pts]
    n = len(pts)
    bm.faces.new(top)
    bm.faces.new(list(reversed(bot)))
    for k in range(n):
        m = (k + 1) % n
        bm.faces.new((top[k], bot[k], bot[m], top[m]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    flukes = link('flukes', bm)
    bevel(flukes, 0.02, angle=40)
    eye_l = sphere('eye-l', 0.68, 0.0, 1.7, 0.075, (0.12, 0.1, 0.1))
    eye_r = sphere('eye-r', -0.68, 0.0, 1.7, 0.075, (0.12, 0.1, 0.1))
    whale = join('whale', [body, ridge] + knuckles + [jaw] + fins + [flukes])

    def colour(x, y, z, n):
        # Cream all over, the belly and jaw a little grey, a dark mouth line along the head's foot,
        # and the old scars of harpoons darker.
        if z > 0.8 and -0.44 < y < -0.34 and abs(x) > 0.2:
            return (0.35, 0.3, 0.3)
        if y < -0.3:
            return (0.80, 0.80, 0.78)
        scar = abs(math.sin(z * 3.1 + x * 1.7)) > 0.985
        return (0.83, 0.80, 0.74) if scar else (0.97, 0.95, 0.90)

    paint_by(whale, colour)
    return join('whale', [whale, eye_l, eye_r])


def make_serpent():
    """The serpent's head, 1 long, to +z, its jaw at y 0. Its body is drawn by the Stage, one tube along its trail."""
    rings = [(-0.5, 0.2, 0.22, 0.2), (-0.2, 0.24, 0.27, 0.24), (0.15, 0.24, 0.26, 0.22), (0.38, 0.2, 0.2, 0.16), (0.5, 0.17, 0.12, 0.1)]
    head = loft('serpent-head', rings, sides=10, power=2.6)
    bevel(head, 0.02, angle=40)
    paint_by(head, lambda x, y, z, n: (0.98, 0.84, 0.34) if y < 0.12 else (0.17, 0.55, 0.47))
    crest = []
    for k in range(4):
        z = -0.4 + k * 0.14
        h = 0.18 - k * 0.03
        bm = bmesh.new()
        v = [bm.verts.new(g(0.02, 0.4, z - 0.07)), bm.verts.new(g(0.02, 0.4 + h, z)), bm.verts.new(g(0.02, 0.4, z + 0.07)),
             bm.verts.new(g(-0.02, 0.4, z - 0.07)), bm.verts.new(g(-0.02, 0.4 + h, z)), bm.verts.new(g(-0.02, 0.4, z + 0.07))]
        bm.faces.new((v[0], v[1], v[2]))
        bm.faces.new((v[5], v[4], v[3]))
        bm.faces.new((v[0], v[3], v[4], v[1]))
        bm.faces.new((v[1], v[4], v[5], v[2]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        fin = link(f'fin{k}', bm)
        paint(fin, (0.93, 0.38, 0.27))
        crest.append(fin)
    eyes = [sphere('s-eye-l', 0.2, 0.33, 0.18, 0.06, (0.08, 0.08, 0.08)), sphere('s-eye-r', -0.2, 0.33, 0.18, 0.06, (0.08, 0.08, 0.08))]
    head = join('head', [head] + crest + eyes)
    return head


def ellipsoid(name, x, y, z, rx, ry, rz, rgb):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=1.0)
    for v in bm.verts:
        v.co = g(x + v.co.x * rx, y + v.co.z * ry, z - v.co.y * rz)
    obj = link(name, bm)
    paint(obj, rgb)
    return obj


def make_siren():
    """A carved figure sitting on a rock: the rock grey, the figure painted like a ship's figurehead."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.0)
    for v in bm.verts:
        x, y, z = v.co.x * 1.1, max(-0.1, v.co.z) * 0.75, -v.co.y * 0.95
        jag = 1 + 0.12 * math.sin(x * 5.1 + z * 3.3)
        v.co = g(x * jag, (y + 0.1) * jag, z * jag)
    rock = link('rock', bm)
    paint_by(rock, lambda x, y, z, n: (0.48, 0.47, 0.45) if y > 0.25 else (0.38, 0.37, 0.36))
    # The tail: a tapering curve lying over the rock's top and down its front, ending in a fin.
    tail_rings = []
    for k in range(9):
        t = k / 8
        tail_rings.append((0.25 - 0.85 * t, 0.86 - 0.5 * t * t, 0.2 * (1 - t) + 0.05, 0.16 * (1 - t) + 0.04))
    tail = loft('tail', [(z, y, hw, hh) for z, y, hw, hh in tail_rings], sides=8, power=2.2)
    paint_by(tail, lambda x, y, z, n: (0.2, 0.62, 0.6) if int((y * 9 + z * 5) * 2) % 2 == 0 else (0.15, 0.5, 0.5))
    bm = bmesh.new()
    fin = [bm.verts.new(g(0.0, 0.5, -0.62)), bm.verts.new(g(0.28, 0.32, -0.78)), bm.verts.new(g(-0.28, 0.32, -0.78))]
    bm.faces.new(fin)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.04)
    fin = link('fin', bm)
    paint(fin, (0.3, 0.72, 0.66))
    body = ellipsoid('body', 0, 1.12, 0.25, 0.17, 0.26, 0.12, (0.93, 0.74, 0.6))
    head = sphere('head', 0, 1.52, 0.27, 0.15, (0.93, 0.74, 0.6))
    hair = ellipsoid('hair', 0, 1.42, 0.17, 0.17, 0.3, 0.1, (0.78, 0.3, 0.15))
    arms = [sphere('arm-l', 0.17, 1.2, 0.33, 0.06, (0.93, 0.74, 0.6)), sphere('arm-r', -0.17, 1.2, 0.33, 0.06, (0.93, 0.74, 0.6))]
    figure = join('siren', [rock, tail, fin, body, head, hair] + arms)
    return figure


def flat(obj):
    for poly in obj.data.polygons:
        poly.use_smooth = False


def bake_occlusion(objs):
    """Ambient occlusion into each object's vertex colours, multiplying the paint, by Cycles."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 48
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
        for p, a in zip(paint_attr.data, ao.data):
            k = 0.45 + 0.55 * a.color[0]
            p.color = (p.color[0] * k, p.color[1] * k, p.color[2] * k, 1.0)
        mesh.color_attributes.remove(ao)
        mesh.color_attributes.active_color = mesh.color_attributes.get('Color')
        mesh.materials.clear()


def main():
    clear()
    tentacle = make_tentacle()
    whale = make_whale()
    head = make_serpent()
    siren = make_siren()
    objs = [tentacle, whale, head, siren]
    # Side by side for the bake, so none shades another; put back after.
    for k, o in enumerate(objs):
        o.location.x = k * 8
    for o in objs:
        flat(o)
    bake_occlusion(objs)
    for o in objs:
        o.location.x = 0
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, 'creatures.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_apply=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='NONE', export_yup=True)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs)
    print(f'wrote {path}: {tris} triangles')


main()
