"""Fénytérkép sütése. Ne közvetlenül futtasd: a tools/bake_lightmaps.mjs indítja, és az adja a jelenetet."""
import json
import math
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

data = json.load(open(sys.argv[sys.argv.index('--') + 1], encoding='utf-8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
cycles = scene.cycles
cycles.samples = data['samples']
cycles.max_bounces = cycles.diffuse_bounces = 6
cycles.sample_clamp_indirect = 3
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA'):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == kind
        if any(d.use for d in prefs.devices):
            cycles.device = 'GPU'
            break
    except TypeError:
        pass
print('Eszköz:', cycles.device)


def to_blender(x, y, z):
    return (x, -z, y)


def linear(hex_color):
    c = [((hex_color >> s) & 255) / 255 for s in (16, 8, 0)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]


def material(color):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    m.node_tree.nodes.clear()
    bsdf = m.node_tree.nodes.new('ShaderNodeBsdfDiffuse')
    bsdf.inputs['Color'].default_value = (*color, 1)
    out = m.node_tree.nodes.new('ShaderNodeOutputMaterial')
    m.node_tree.links.new(bsdf.outputs[0], out.inputs['Surface'])
    return m


def add_mesh(name, position, index, color, uv=None):
    verts = [to_blender(*position[i:i + 3]) for i in range(0, len(position), 3)]
    index = index or list(range(len(verts)))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], [index[i:i + 3] for i in range(0, len(index), 3)])
    if uv:
        layer = mesh.uv_layers.new(name='lightmap')
        for loop in mesh.loops:
            layer.data[loop.index].uv = uv[loop.vertex_index * 2:loop.vertex_index * 2 + 2]
    mesh.materials.append(material(color))
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


def add_box(b):
    p = [(b[x], b[y], b[z]) for x in ('x0', 'x1') for y in ('y0', 'y1') for z in ('z0', 'z1')]
    quads = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    add_mesh('box', [c for v in p for c in v], [i for a, b_, c, d in quads for i in (a, b_, c, a, c, d)], (0.16, 0.1, 0.06))


def add_light(kind, spec, power):
    light = bpy.data.lights.new('l', kind)
    light.color = linear(spec['color'])
    light.energy = power
    obj = bpy.data.objects.new('l', light)
    obj.location = to_blender(spec['x'], spec['y'], spec['z'])
    scene.collection.objects.link(obj)
    return obj


shell = [add_mesh('shell', s['position'], s['index'], s['color'], s['uv']) for s in data['shell']]
ground = add_mesh('ground', data['ground']['position'], data['ground']['index'], data['ground']['color'], data['ground']['uv'])
attic = [add_mesh('attic', s['position'], s['index'], s['color'], s['uv']) for s in data['attic']['shell']]
cellar = [add_mesh('cellar', s['position'], s['index'], s['color'], s['uv']) for s in data['cellar']['shell']]
mine = [add_mesh('mine', s['position'], s['index'], s['color'], s['uv']) for s in data['mine']['shell']]
for m in data['mine']['meshes']:
    add_mesh('works', m['position'], m['index'], (0.2, 0.17, 0.14))
for m in data['cellar']['meshes']:
    add_mesh('jars', m['position'], m['index'], (0.12, 0.09, 0.06))
for m in data['attic']['meshes']:
    add_mesh('loft', m['position'], m['index'], (0.16, 0.12, 0.08))
for b in data['boxes']:
    add_box(b)
for m in data['meshes']:
    add_mesh('roof', m['position'], m['index'], (0.4, 0.42, 0.45))

# A fémernyő belsejében pattogó fény csak szemcsézne, ezért fekete; amit lefelé visszaverne, az az izzók erejében van.
add_mesh('shades', data['shades']['position'], data['shades']['index'], (0, 0, 0))

# A three.js kandela értékei wattban: P = 4π · I.
bulbs = {}
for s in data['bulbs']:
    o = bulbs[s['room']] = add_light('POINT', s, 4 * math.pi * s['intensity'])
    o.data.shadow_soft_size = 0.04
moon = add_light('SUN', data['moon'], data['moon']['intensity'])
moon.data.angle = math.radians(1.5)
moon.rotation_euler = Vector(moon.location).to_track_quat('Z', 'Y').to_euler()
fire = add_light('POINT', data['fire'], 4 * math.pi * data['fire']['intensity'])
fire.data.shadow_soft_size = 0.12
lamp = add_light('SPOT', data['lamp'], 4 * math.pi * data['lamp']['intensity'])
lamp.data.spot_size = math.radians(data['lamp']['angleDeg'] * 2)
lamp.data.spot_blend = data['lamp']['penumbra']
lamp.data.shadow_soft_size = 0.08
# A karácsonyfa égősora: egy nagyobb, lágy fényforrás a fa közepén.
tree = add_light('POINT', data['tree'], 4 * math.pi * data['tree']['intensity'])
tree.data.shadow_soft_size = 0.3
# A padláslyukon felszűrődő derengés.
glow = add_light('POINT', data['attic']['glow'], 4 * math.pi * data['attic']['glow']['intensity'])
glow.data.shadow_soft_size = 0.3
# A kamra lámpája a nyitott pinceajtón át, és a pince egész halvány derengése.
stairs = add_light('POINT', data['cellar']['glow'], 4 * math.pi * data['cellar']['glow']['intensity'])
stairs.data.shadow_soft_size = 0.15
dim = add_light('POINT', data['cellar']['spill'], 4 * math.pi * data['cellar']['spill']['intensity'])
dim.data.shadow_soft_size = 0.5
mine_lights = {}
for layer, lights in data['mine']['lights'].items():
    mine_lights[layer] = []
    for s in lights:
        o = add_light('POINT', s, 4 * math.pi * s['intensity'])
        o.data.shadow_soft_size = s['size']
        mine_lights[layer].append(o)
every_light = [*(o for list_ in mine_lights.values() for o in list_), stairs, dim, glow, moon, fire, tree, lamp, *bulbs.values()]

world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
background = world.node_tree.nodes.get('Background') or world.node_tree.nodes.new('ShaderNodeBackground')
background.inputs['Color'].default_value = (*linear(data['sky']['color']), 1)


size = data['size']


def bake(objects, lights, passes, sky, sky_color=data['sky']['color']):
    for o in every_light:
        o.hide_render = o not in lights
    background.inputs['Strength'].default_value = sky
    background.inputs['Color'].default_value = (*linear(sky_color), 1)
    image = bpy.data.images.new('bake', size, size, float_buffer=True, alpha=True)
    image.colorspace_settings.name = 'Non-Color'
    image.generated_color = (0, 0, 0, 0)
    for o in objects:
        nodes = o.data.materials[0].node_tree.nodes
        node = nodes.new('ShaderNodeTexImage')
        node.image = image
        nodes.active = node
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    start = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, margin=3, margin_type='EXTEND', use_clear=True)
    print(f'Sütés: {time.time() - start:.0f} s')
    pixels = np.empty(size ** 2 * 4, np.float32)
    image.pixels.foreach_get(pixels)
    return pixels.reshape(size, size, 4)


def denoise(rgb, mask, radius=2, sigma=0.12):
    """Éltartó simítás: csak a kitöltött, hasonló fényességű szomszédokat átlagolja."""
    log = np.log(rgb.mean(2) + 1e-4)
    total, weight = np.zeros_like(rgb), np.zeros(mask.shape, np.float32)
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            shift = lambda a: np.roll(a, (dy, dx), (0, 1))
            w = shift(mask) * np.exp(-((shift(log) - log) ** 2) / (2 * sigma ** 2))
            total += shift(rgb) * w[..., None]
            weight += w
    return np.where(weight[..., None] > 0, total / np.maximum(weight, 1e-6)[..., None], rgb)


def save(layers, path, range_):
    rgb = sum(p[..., :3] for p in layers)
    mask = (layers[0][..., 3] > 0).astype(np.float32)
    rgb = denoise(denoise(rgb, mask), mask)
    lit = rgb[mask > 0]
    print(f'{path}: közép {lit.mean():.4f}, 99% {np.quantile(lit, 0.99):.3f}, legnagyobb {lit.max():.2f}')
    v = np.clip(rgb / range_, 0, 1)
    v = np.where(v <= 0.0031308, v * 12.92, 1.055 * v ** (1 / 2.4) - 0.055)
    # Fél lépésnyi zaj, hogy a sötét átmenetek ne legyenek csíkosak.
    v += (np.random.default_rng(1).random(v.shape) - 0.5) / 255
    out = bpy.data.images.new('out', size, size, alpha=False)
    out.colorspace_settings.name = 'Non-Color'
    pixels = np.ones((size, size, 4), np.float32)
    pixels[..., :3] = np.clip(v, 0, 1)
    out.pixels.foreach_set(pixels.ravel())
    out.file_format = 'WEBP'
    out.save(filepath=path, quality=94)


# Az alapréteg a hold, az ég, a tűz és a karácsonyfa; a lámpák külön rétegek, hogy a játékban kapcsolhatók legyenek.
everything, sky = {'DIRECT', 'INDIRECT'}, data['sky']['intensity']
for name, objects in (('house', shell), ('ground', [ground]), ('attic', attic), ('cellar', cellar), ('mine', mine)):
    own = data.get(name) if name in ('attic', 'cellar', 'mine') else data
    size = own['size']
    # A valós idejű tűz és étkezőlámpa házon belüli közvetlen fényét a játék adja.
    live = {'INDIRECT'} if name == 'house' else everything
    for layer in data['layers'][name]:
        if data['only'] and layer not in data['only'] and name not in data['only']:
            continue
        if name == 'mine':
            glow_sky = own['sky'] if layer == 'base' else {'intensity': 0, 'color': 0}
            passes = [bake(objects, mine_lights[layer], everything, glow_sky['intensity'], glow_sky['color'])]
        elif name == 'attic':
            passes = [bake(objects, [moon], everything, sky) * data['attic']['gain'], bake(objects, [glow], everything, 0)]
        elif name == 'cellar':
            passes = [bake(objects, [stairs], everything, 0), bake(objects, [dim], everything, 0)]
        elif layer == 'base':
            passes = [bake(objects, [moon], everything, sky), bake(objects, [fire], live, 0), bake(objects, [tree], everything, 0)]
        elif layer == data['lamp']['room']:
            passes = [bake(objects, [lamp], live, 0)]
        else:
            passes = [bake(objects, [bulbs[layer]], everything, 0)]
        save(passes, f"{data['out']}/lightmap_{name}_{layer}.webp", own['range'])
print('Kész')
