"""Make the pieces the Kenney Marble Kit does not have, in the kit's own style, as GLBs.

    blender -b -P tools/make-models.py -- public/models public/kit/Textures/colormap.png

The kit has no gate, spinner, pendulum, lift paddle or tipping bucket, and the race draws all
five. Each is modelled here the way the kit's pieces are: low-poly, every edge chamfered, flat
shaded, and coloured from the kit's one texture, with a flat swatch on faces that look up and a
swatch that runs light to dark down the sides. The texture is the kit's own (CC0), embedded in
each file.

Every model is made to the size of the collision shape it stands for (src/core/tuning.ts and the
`parts` each piece gives in src/core/pieces.ts), about the same origin. The Stage stretches the
ones whose size follows the floor's width. This script is the source: no .blend is kept.

Sizes and places are written the way the game has them: x across, y up, z along the track.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

OUT, COLORMAP = sys.argv[sys.argv.index('--') + 1:][:2]
OUT = os.path.abspath(OUT)
COLORMAP = os.path.abspath(COLORMAP)

# The kit's colormap: sixteen columns in each of two rows, in the lower half of the image. An
# even column is one flat colour; the odd column beside it runs from that colour down to a darker
# one. (column, row): row 0 is the upper row of swatches.
GREEN, ORANGE, RED, BLUE, VIOLET, YELLOW = (2, 0), (6, 0), (8, 0), (10, 0), (14, 0), (4, 0)
SLATE, WHITE = (2, 1), (8, 1)
CHAMFER = 0.025


def to_blender(p):
    """The game has y up and z along; Blender has z up, and its glTF export turns it back."""
    return Vector((p[0], -p[2], p[1]))


def uv(swatch, side, height):
    """Where in the colormap a corner takes its colour: `height` is 0 at the model's foot, 1 at its top."""
    column, row = swatch
    u = ((column + (1 if side else 0)) * 32 + 16) / 512
    top = 0.5 - row * 0.25
    return (u, top - 0.25 * (0.1 + 0.8 * (1 - height)))


def finish(bm, name, swatch, low, high):
    """Chamfer every edge, colour it, and make it an object."""
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=CHAMFER, offset_type='OFFSET', segments=1, profile=0.5, affect='EDGES')
    bm.normal_update()
    layer = bm.loops.layers.uv.new('UVMap')
    for face in bm.faces:
        face.smooth = False
        # In Blender's axes up is z.
        side = face.normal.z < 0.7
        for loop in face.loops:
            h = (loop.vert.co.z - low) / max(1e-6, high - low)
            loop[layer].uv = uv(swatch, side, max(0.0, min(1.0, h)))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def box(name, centre, half, swatch, span):
    """A chamfered block: `half` is its half-size across, up and along."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector((half[0] * 2, half[2] * 2, half[1] * 2)), verts=bm.verts)
    bmesh.ops.translate(bm, vec=to_blender(centre), verts=bm.verts)
    return finish(bm, name, swatch, *span)


def post(name, centre, radius, half_height, swatch, span, sides=10):
    """A chamfered upright post."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=radius, radius2=radius, depth=half_height * 2)
    bmesh.ops.translate(bm, vec=to_blender(centre), verts=bm.verts)
    return finish(bm, name, swatch, *span)


def ball(name, centre, radius, swatch, span):
    """A faceted ball, like the kit's low marble. Not chamfered: it is all facets already."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=radius)
    bmesh.ops.translate(bm, vec=to_blender(centre), verts=bm.verts)
    bm.normal_update()
    layer = bm.loops.layers.uv.new('UVMap')
    low, high = span
    for face in bm.faces:
        face.smooth = False
        for loop in face.loops:
            h = (loop.vert.co.z - low) / max(1e-6, high - low)
            loop[layer].uv = uv(swatch, True, max(0.0, min(1.0, h)))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def material():
    """The kit's one material: its colormap, straight onto the surface."""
    mat = bpy.data.materials.new('colormap')
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    shader = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    image = nodes.new('ShaderNodeTexImage')
    image.image = bpy.data.images.load(COLORMAP)
    mat.node_tree.links.new(image.outputs['Color'], shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value = 1.0
    shader.inputs['Metallic'].default_value = 0.0
    return mat


def export(name, parts):
    """Join the parts into one mesh called `name` and write it."""
    mat = material()
    for obj in parts:
        obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = name
    joined.data.name = name
    path = os.path.join(OUT, name + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_animations=False)
    triangles = sum(len(p.vertices) - 2 for p in joined.data.polygons)
    print(f'MODEL {name}: {triangles} triangles -> {path}')


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


os.makedirs(OUT, exist_ok=True)

# Gate: the bar across the track. One unit wide; the Stage makes it as wide as the floor.
# The collision bar is 1.2 tall and 0.12 thick, about its middle.
fresh()
export('gate', [
    box('board', (0, -0.08, 0), (0.5, 0.48, 0.05), BLUE, (-0.6, 0.6)),
    box('rail', (0, 0.5, 0), (0.5, 0.1, 0.06), WHITE, (0.4, 0.6)),
])

# Spinner: a cross turning flat on the floor, about its hub. Arms 0.6 long, 0.2 half-height, 0.06 half-width.
fresh()
export('spinner', [
    box('arm', (0, 0, 0), (0.6, 0.2, 0.06), GREEN, (-0.2, 0.36)),
    box('arm2', (0, 0, 0), (0.06, 0.2, 0.6), GREEN, (-0.2, 0.36)),
    post('hub', (0, 0.08, 0), 0.16, 0.28, WHITE, (-0.2, 0.36)),
])

# Pendulum: hangs from its pivot at the origin. A ball of 0.3 on an arm of 2.86, and a cap at the pivot.
fresh()
export('pendulum', [
    ball('bob', (0, -2.86, 0), 0.3, VIOLET, (-3.16, -2.56)),
    post('rod', (0, -1.43, 0), 0.045, 1.43, SLATE, (-2.86, 0.0), sides=6),
    post('cap', (0, 0, 0), 0.12, 0.07, SLATE, (-0.07, 0.07), sides=8),
])

# Lift paddle: a board across the floor, about its middle. One unit wide, 0.5 tall, 0.1 thick.
fresh()
export('paddle', [
    box('board', (0, 0, 0), (0.5, 0.25, 0.05), ORANGE, (-0.25, 0.25)),
])

# Tipping bucket: a tray hinged at the origin, running 2.4 along the track, with a lip at its far end.
# One unit wide. Its top is the floor's level.
fresh()
export('bucket', [
    box('tray', (0, -0.03, 1.2), (0.5, 0.03, 1.2), BLUE, (-0.06, 0.4)),
    box('lip', (0, 0.2, 2.35), (0.5, 0.2, 0.05), WHITE, (-0.06, 0.4)),
])
