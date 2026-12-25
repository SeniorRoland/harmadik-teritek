"""Microsoft Rocketbox alak -> mellszobor: assets-src/models/<név>/*.fbx -> ugyanott bust.gltf.

Használat: blender -b --factory-startup -P tools/convert_avatars.py
Utána: npm run assets -- --webp dani_bust antal_bust
A kész modell origója a két szem között van, az arca +Z felé néz (glTF).
"""
import glob
import math
import os

import bmesh
import bpy
from mathutils import Matrix

ROOT = 'assets-src/models'
# A test ennyivel a szem alatt van elvágva, méterben.
CUT = 0.72
ARM_DOWN = 38


def convert(name):
    folder = f'{ROOT}/{name}'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=glob.glob(f'{folder}/*.fbx')[0])
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    # A karok lefelé: a felkart a vállízület körül, a világ mélységi tengelye mentén forgatjuk.
    for side, sign in (('L', 1), ('R', -1)):
        bone = rig.pose.bones[f'Bip01 {side} UpperArm']
        world = rig.matrix_world @ bone.matrix
        pivot = Matrix.Translation(world.translation)
        turned = pivot @ Matrix.Rotation(math.radians(ARM_DOWN * sign), 4, 'Y') @ pivot.inverted() @ world
        bone.matrix = rig.matrix_world.inverted() @ turned
        bpy.context.view_layer.update()
    eyes = [rig.matrix_world @ rig.pose.bones[f'Bip01 {s}Eye'].head for s in 'LR']
    eye = (eyes[0] + eyes[1]) / 2

    posed = bpy.data.meshes.new_from_object(mesh.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    posed.transform(mesh.matrix_world)
    posed.transform(Matrix.Translation(-eye))
    bm = bmesh.new()
    bm.from_mesh(posed)
    bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, -CUT), plane_no=(0, 0, -1), clear_outer=True)
    bm.to_mesh(posed)
    bm.free()

    for slot, source in enumerate(list(posed.materials)):
        part = 'head' if 'head' in source.name else 'body'
        m = bpy.data.materials.new(f'{name}_{part}')
        m.use_nodes = True
        nodes, links = m.node_tree.nodes, m.node_tree.links
        bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
        bsdf.inputs['Roughness'].default_value = 0.55 if part == 'head' else 0.85
        for kind in ('color', 'normal'):
            image = bpy.data.images.load(os.path.abspath(glob.glob(f'{folder}/*_{part}_{kind}.tga')[0]))
            image.scale(1024, 1024)
            node = nodes.new('ShaderNodeTexImage')
            node.image = image
            if kind == 'color':
                links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
            else:
                image.colorspace_settings.name = 'Non-Color'
                bump = nodes.new('ShaderNodeNormalMap')
                links.new(node.outputs['Color'], bump.inputs['Color'])
                links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
        posed.materials[slot] = m

    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    out = bpy.data.objects.new(name, posed)
    bpy.context.scene.collection.objects.link(out)
    bpy.ops.export_scene.gltf(filepath=f'{folder}/bust.gltf', export_format='GLTF_SEPARATE', export_image_format='JPEG', export_animations=False)
    size = out.dimensions
    print(f'{name}: {len(posed.polygons)} lap, {size.x:.2f} x {size.z:.2f} x {size.y:.2f} m, a fejtető {max(v.co.z for v in posed.vertices):.3f} m-rel a szem fölött')


for avatar in ('dani_bust', 'antal_bust'):
    convert(avatar)
