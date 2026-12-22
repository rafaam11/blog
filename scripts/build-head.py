# Builds src/figures3d/models/head.glb, the head used by the 3D figures.
#
# Source: "Head (Animation) - Realistic" by Dan Ulrich, Human Base Meshes 1.4.1, CC0
# https://download.blender.org/demo/asset-bundles/human-base-meshes/
#
# Run: blender --background --factory-startup --disable-autoexec human_base_meshes_bundle.blend \
#        --python scripts/build-head.py -- src/figures3d/models/head.glb
#
# The result is in the image frame of the notes (mm; x to the patient's left, y to the back, z up),
# moved so that the head centre of the notes, (120, 120, 120), is the origin. The four fiducials of
# the note on point-based registration lie on the skin.
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = sys.argv[sys.argv.index("--") + 1]
CENTRE = np.array([120.0, 120.0, 120.0])
FIDUCIALS = np.array([[152, 58, 162], [84, 62, 164], [189, 128, 98], [109, 161, 195]], float) - CENTRE
FLOOR = -165.0  # where the neck is cut
TRIANGLES = 12000

name = "GEO-head_animation_realistic"
skin = bpy.data.objects[name]
for m in skin.modifiers:
    if m.type == "MULTIRES":
        m.levels = 1
graph = bpy.context.evaluated_depsgraph_get()
graph.update()


def read(obj):
    ev = obj.evaluated_get(graph)
    me = ev.to_mesh()
    v = np.array([(skin.matrix_world.inverted() @ obj.matrix_world @ p.co)[:] for p in me.vertices]) * 1000
    f = [tuple(p.vertices) for p in me.polygons]
    ev.to_mesh_clear()
    return v, f


verts, faces = read(skin)
for part in ("sclera.L", "sclera.R"):
    v, f = read(bpy.data.objects[f"{name}.{part}"])
    faces += [tuple(i + len(verts) for i in p) for p in f]
    verts = np.vstack([verts, v])

middle = np.abs(verts[:, 0]) < 4
front = middle & (verts[:, 1] < np.median(verts[:, 1]))
top = verts[:, 2].max()
# Chin: the most forward point of the midline in the lower face.
low = verts[front & (verts[:, 2] < top - 185) & (verts[:, 2] > top - 245)]
chin = low[low[:, 1].argmin(), 2] - 8
print("source: top", top, "chin", chin, "min", verts.min(0), "max", verts.max(0))

def tree(v):
    return BVHTree.FromPolygons([Vector(p) for p in v], faces)


base = tree(verts)


def residual(par):
    s, t = par[:3], par[3:]
    # Nearest point in source space, compared in target space: close enough for nearly equal scales.
    out = [np.array(base.find_nearest(Vector((q - t) / s))[0]) * s + t - q for q in FIDUCIALS]
    return np.array(out)


def cost(par):
    # Keep the proportions, and keep the face symmetric about the middle of the volume.
    return (residual(par) ** 2).sum() + 30000 * par[:3].var() + 0.05 * par[3] ** 2


par = np.array([0.95, 0.95, 0.95, 0.0, 15.0, 100 - 0.95 * top])
step = np.array([0.05, 0.05, 0.05, 8.0, 16.0, 16.0])
best = cost(par)
while step[3] > 0.01:
    moved = False
    for i in range(6):
        for sign in (1, -1):
            trial = par.copy()
            trial[i] += sign * step[i]
            c = cost(trial)
            if c < best:
                par, best, moved = trial, c, True
    if not moved:
        step /= 2
print("scale", par[:3], "shift", par[3:], "top", par[2] * top + par[5], "chin", par[2] * chin + par[5])
print("gap before the last pull (mm)", np.linalg.norm(residual(par), axis=1))

verts = verts * par[:3] + par[3:]
# Pull the skin smoothly onto the fiducials.
for _ in range(12):
    t = tree(verts)
    near = np.array([t.find_nearest(Vector(q))[0][:] for q in FIDUCIALS])
    weight = np.exp(-((verts[:, None] - near[None]) ** 2).sum(2) / (2 * 28.0**2))
    verts = verts + weight @ (FIDUCIALS - near)

mesh = bpy.data.meshes.new("head")
mesh.from_pydata([tuple(p) for p in verts], [], faces)
obj = bpy.data.objects.new("head", mesh)
scene = bpy.data.scenes.new("export")
scene.collection.objects.link(obj)
bpy.context.window.scene = scene
bpy.context.view_layer.objects.active = obj
obj.select_set(True)

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.bisect(plane_co=(0, 0, FLOOR), plane_no=(0, 0, 1), clear_inner=True, use_fill=False)
bpy.ops.object.mode_set(mode="OBJECT")
mod = obj.modifiers.new("d", "DECIMATE")
mod.ratio = TRIANGLES / sum(len(p.vertices) - 2 for p in mesh.polygons)
bpy.ops.object.modifier_apply(modifier="d")
bpy.ops.object.shade_smooth()

out = np.array([v.co[:] for v in mesh.vertices])
t = BVHTree.FromPolygons([v.co for v in mesh.vertices], [tuple(p.vertices) for p in mesh.polygons])
print("gap at the fiducials (mm)", [round(t.find_nearest(Vector(q))[3], 2) for q in FIDUCIALS])
print("size", out.min(0), out.max(0), len(mesh.vertices), len(mesh.polygons))
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format="GLB", use_selection=True, export_yup=False, export_materials="NONE",
    export_texcoords=False, export_animations=False, export_morph=False, export_skins=False,
)
