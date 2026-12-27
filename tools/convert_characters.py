"""Microsoft Rocketbox alak és mozgásai -> egyetlen szereplő: assets-src/models/<név>/ -> ugyanott character.gltf.

Használat: blender -b --factory-startup -P tools/convert_characters.py -- marci [--preview <mappa>]
Utána: npm run assets -- --webp marci
Dani teste belső nézethez: -- dani_body (a dani_bust mappa fájljaiból, fej és mozgás nélkül; a lábát a játék mozgatja),
és a kabátja: magán a testen, meg külön a fogasra (winter_coat).
A kész modell origója a talpak között van, az arca +Z felé néz (glTF). Az öltözék saját készítés.
"""
import glob
import math
import os
import random
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

ROOT = 'assets-src/models'
# A mozgás neve a játékban: (fájl, hány képkockánként tartjuk meg). A forrás 30 képkocka/mp.
CLIPS = {
    'marci': {
        'idle': ('m_idle_neutral_01', 1), 'look': ('m_idle_look_around_01', 1),
        'talk': ('m_gestic_talk_neutral_01', 1), 'talkCalm': ('m_gestic_talk_relaxed_01', 1), 'walk': ('m_walk_slow_01', 1),
    },
    'gabor': {
        'idle': ('m_idle_neutral_02', 1), 'look': ('m_idle_look_around_02', 1),
        'talk': ('m_gestic_talk_neutral_02', 1), 'talkCalm': ('m_gestic_talk_relaxed_02', 1), 'walk': ('m_walk_neutral_01', 1),
    },
}

# Ezek ismétlődnek. A séta felvétele eleve körbeér, a körülnézés egyszer fut le.
LOOPS = {'idle', 'talk', 'talkCalm'}


def upright(rig, mesh):
    """A méretezést és a forgatást a csontokba és a hálóba viszi, hogy az alak egységnyi méretű legyen."""
    bpy.context.view_layer.update()
    mesh_at, rig_at = mesh.matrix_world.copy(), rig.matrix_world.copy()
    rig.animation_data_clear()
    for bone in rig.pose.bones:
        bone.matrix_basis = Matrix()
        bone.rotation_mode = 'QUATERNION'
    mesh.data.transform(mesh_at)
    rig.data.transform(rig_at)
    for o in (rig, mesh):
        o.parent = None
        o.matrix_world = Matrix()
    mesh.parent = rig


def read_clip(path):
    """Képkockánként a csontok helye és iránya a világban. A séta egyenletes haladását kivesszük."""
    known, old = set(bpy.data.objects), set(bpy.data.actions)
    bpy.ops.import_scene.fbx(filepath=path)
    added = [o for o in bpy.data.objects if o not in known]
    rig = next(o for o in added if o.type == 'ARMATURE')
    scene = bpy.context.scene
    first, last = (int(v) for v in rig.animation_data.action.frame_range)
    frames = []
    for f in range(first, last + 1):
        scene.frame_set(f)
        frames.append({b.name: (rig.matrix_world @ b.matrix).decompose()[:2] for b in rig.pose.bones})
    travel = frames[-1]['Bip01 Pelvis'][0] - frames[0]['Bip01 Pelvis'][0]
    travel.z = 0
    for i, frame in enumerate(frames):
        at, turn = frame['Bip01 Pelvis']
        frame['Bip01 Pelvis'] = (at - travel * (i / (len(frames) - 1)), turn)
    for o in added:
        bpy.data.objects.remove(o)
    for a in list(bpy.data.actions):
        if a not in old:
            bpy.data.actions.remove(a)
    return frames, travel.length


def seamless(frames, blend=18):
    """Az ismétlődő mozgás végét az elejébe úsztatja, hogy ne ugorjon a körbeéréskor."""
    count = len(frames) - blend
    out = []
    for i in range(count):
        if i >= blend:
            out.append(frames[i])
            continue
        t = i / blend
        t = t * t * (3 - 2 * t)
        tail, head = frames[count + i], frames[i]
        out.append({n: (tail[n][0].lerp(at, t), tail[n][1].slerp(turn, t)) for n, (at, turn) in head.items()})
    return out + [out[0]]


def write_clip(rig, name, frames, every):
    action = bpy.data.actions.new(name)
    action.use_fake_user = True
    rig.animation_data_create().action = action
    order = [b for b in rig.data.bones]  # a szülő mindig előbb áll
    picked = list(range(0, len(frames), every))
    if picked[-1] != len(frames) - 1:
        picked.append(len(frames) - 1)
    before = {}
    for index in picked:
        pose = {}
        for bone in order:
            rest = bone.matrix_local if bone.parent is None else bone.parent.matrix_local.inverted() @ bone.matrix_local
            base = rest if bone.parent is None else pose[bone.parent.name] @ rest
            source = frames[index].get(bone.name)
            pb = rig.pose.bones[bone.name]
            if source is None:
                pose[bone.name] = base
                continue
            turn = (base.to_quaternion().inverted() @ source[1]).normalized()
            if bone.name in before and before[bone.name].dot(turn) < 0:
                turn.negate()
            before[bone.name] = turn
            basis = turn.to_matrix().to_4x4()
            if bone.parent is None:
                basis.translation = base.inverted() @ source[0]
                pb.location = basis.translation
                pb.keyframe_insert('location', frame=index)
            pb.rotation_quaternion = turn
            pb.keyframe_insert('rotation_quaternion', frame=index)
            pose[bone.name] = base @ basis
    # Lineáris kulcsok: a görbék érintőit a tömörítő egységnyi forgásnak venné, és az alak remegne.
    for curve in (c for layer in action.layers for strip in layer.strips for bag in strip.channelbags for c in bag.fcurves):
        for key in curve.keyframe_points:
            key.interpolation = 'LINEAR'
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()


# --- Saját készítésű mozgások. A hely a glTF tengelyein: x balra, y föl, z előre; a talaj 0.
STAND = (1.5, -0.4)  # az autó közepéhez képest itt áll meg, háttal az ülésnek
SEAT = (0.38, 0.95, -0.17)


def ease(keys, t):
    """Kulcsok (idő, érték...) között simán halad."""
    if t <= keys[0][0]:
        return np.array(keys[0][1:], float)
    for (a, *p), (b, *q) in zip(keys, keys[1:]):
        if t <= b:
            k = (t - a) / (b - a)
            return np.array(p, float) + (np.array(q, float) - np.array(p, float)) * k * k * (3 - 2 * k)
    return np.array(keys[-1][1:], float)


class Doll:
    """Egy felvett testhelyzet, amelyet csontonként tovább lehet mozgatni. A világ itt a Blenderé: x balra, −y előre, z föl."""

    def __init__(self, rig, frame):
        self.parents = {b.name: b.parent.name if b.parent else None for b in rig.data.bones}
        self.at = {n: v[0].copy() for n, v in frame.items()}
        self.turn = {n: v[1].copy() for n, v in frame.items()}
        self.below = {}
        for n in self.at:
            up = n
            while up:
                self.below.setdefault(up, []).append(n)
                up = self.parents.get(up)

    def rotate(self, bone, q, pivot=None):
        pivot = self.at[bone].copy() if pivot is None else pivot
        for n in self.below[bone]:
            self.at[n] = pivot + q @ (self.at[n] - pivot)
            self.turn[n] = (q @ self.turn[n]).normalized()

    def move(self, by):
        for n in self.at:
            self.at[n] = self.at[n] + by

    def reach(self, bones, target, pole):
        """Két csontból álló végtag: a vége a célhoz ér, a hajlata a `pole` felé néz. A végén álló csont iránya nem változik."""
        a, b, c = bones
        keep = self.turn[c].copy()
        upper, lower = (self.at[b] - self.at[a]).length, (self.at[c] - self.at[b]).length
        to = target - self.at[a]
        far = min(to.length, (upper + lower) * 0.998)
        way = to.normalized()
        side = (pole - way * pole.dot(way)).normalized()
        along = (upper ** 2 + far ** 2 - lower ** 2) / (2 * far)
        bend = self.at[a] + way * along + side * math.sqrt(max(0, upper ** 2 - along ** 2))
        self.rotate(a, (self.at[b] - self.at[a]).rotation_difference(bend - self.at[a]))
        end = self.at[a] + way * far
        self.rotate(b, (self.at[c] - self.at[b]).rotation_difference(end - self.at[b]))
        self.rotate(c, keep @ self.turn[c].inverted())

    def frame(self):
        return {n: (self.at[n], self.turn[n]) for n in self.at}


def limb(side, kind):
    return [f'Bip01 {side} {n}' for n in (('Thigh', 'Calf', 'Foot') if kind == 'leg' else ('UpperArm', 'Forearm', 'Hand'))]


def spot(x, y, z):
    return Vector((x, -z, y))


def about(axis, degrees):
    return Quaternion(axis, math.radians(degrees))


def climb_out(rig, base):
    """Kiszállás az autóból, visszafelé beszállás. Az autó közepe az origó, a vége az álló helyzet (`base`), balra fordulva."""
    length, frames = 3.0, []
    end_y = base['Bip01 Pelvis'][0].z
    pelvis = [(0, *SEAT), (0.35, *SEAT), (1.15, 0.6, 0.95, -0.24), (1.75, 1.02, 0.83, -0.33), (2.35, 1.42, 0.87, -0.4), (2.9, STAND[0], end_y, STAND[1])]
    facing = [(0, 0), (0.3, 0), (1.2, 72), (1.8, 90)]
    lean = [(0, -6), (0.4, 4), (1.15, 26), (1.7, 40), (2.2, 24), (2.9, 0)]
    # A lábfejek: ülve a padlón, aztán a küszöb fölött ki a hóra. Az utolsó kulcs az álló helyzet.
    still = Doll(rig, base)
    still.rotate('Bip01 Pelvis', about((0, 0, 1), 90), Vector())
    still.move(spot(STAND[0], 0, STAND[1]))
    ends = {s: still.at[limb(s, 'leg')[2]] for s in 'LR'}
    feet = {
        'L': [(0, 0.5, 0.56, 0.36), (0.35, 0.5, 0.56, 0.36), (0.85, 0.86, 0.72, 0.1), (1.45, 1.34, 0.13, -0.18), (1.7, ends['L'].x, ends['L'].z, -ends['L'].y)],
        'R': [(0, 0.26, 0.56, 0.36), (0.75, 0.3, 0.56, 0.3), (1.35, 0.8, 0.72, -0.2), (1.75, 1.05, 0.62, -0.42), (2.35, ends['R'].x, ends['R'].z, -ends['R'].y)],
    }
    hands = {
        'L': [(0, 0.53, 1.2, 0.3, 1), (0.3, 0.8, 1.12, 0.28, 1), (1.0, 0.93, 1.2, 0.2, 1), (1.6, 1.1, 1.2, 0.18, 0.8), (2.4, 1.4, 1.0, 0.1, 0)],
        'R': [(0, 0.23, 1.2, 0.3, 1), (0.6, 0.23, 1.2, 0.3, 1), (1.25, 0.7, 0.98, -0.42, 1), (1.8, 0.86, 1.0, -0.45, 0.9), (2.6, 1.3, 0.95, -0.6, 0)],
    }
    for i in range(int(length * 30) + 1):
        t = i / 30
        d = Doll(rig, base)
        turn = float(ease(facing, t)[0])
        d.rotate('Bip01 Pelvis', about((0, 0, 1), turn))
        d.move(spot(*ease(pelvis, t)) - d.at['Bip01 Pelvis'])
        ahead = about((0, 0, 1), turn) @ Vector((0, -1, 0))
        left = about((0, 0, 1), turn) @ Vector((1, 0, 0))
        bend = float(ease(lean, t)[0])
        for bone, share in (('Bip01 Spine1', 0.5), ('Bip01 Spine2', 0.35), ('Bip01 Neck', -0.35)):
            d.rotate(bone, Quaternion(left, math.radians(bend * share)))
        for s, sign in (('L', 1), ('R', -1)):
            d.reach(limb(s, 'leg'), spot(*ease(feet[s], t)), ahead + left * 0.12 * sign + Vector((0, 0, 0.5)))
            *to, hold = ease(hands[s], t)
            hand = limb(s, 'arm')[2]
            d.reach(limb(s, 'arm'), d.at[hand].lerp(spot(*to), hold), Vector((0, 0, -1)) - ahead * 0.6 + left * 0.5 * sign)
        frames.append(d.frame())
    return frames


def sprint(rig, base):
    """Futás: egy kör két lépés. A `RUN` szerint a talaj ennyit halad hátra közben."""
    count, frames = 20, []
    for i in range(count + 1):
        phase = i / count
        d = Doll(rig, base)
        left = Vector((1, 0, 0))
        d.move(Vector((0, 0, -0.07 + 0.035 * math.cos(4 * math.pi * (phase - 0.42)))))
        d.rotate('Bip01 Spine1', Quaternion(left, math.radians(14)))
        d.rotate('Bip01 Neck', Quaternion(left, math.radians(-6)))
        for s, shift, sign in (('L', 0, 1), ('R', 0.5, -1)):
            p = (phase + shift) % 1
            # Talajfogás, elrugaszkodás, a sarok hátul felcsapódik, a térd előrelendül.
            z, y, tip = ease([(0, 0.42, 0.13, -8), (0.17, -0.02, 0.1, 0), (0.33, -0.5, 0.22, 42), (0.5, -0.52, 0.56, 80), (0.68, 0.02, 0.5, 48), (0.86, 0.5, 0.32, 4), (1, 0.42, 0.13, -8)], p)
            foot = limb(s, 'leg')[2]
            d.reach(limb(s, 'leg'), spot(0.075 * sign, y, z), Vector((0.05 * sign, -1, 0.15)))
            d.rotate(foot, Quaternion(left, math.radians(float(tip))))
            swing = math.sin(2 * math.pi * (p + 0.12))
            d.rotate(f'Bip01 {s} UpperArm', Quaternion(left, math.radians(38 * swing + 8)))
            d.rotate(f'Bip01 {s} Forearm', Quaternion(left, math.radians(-78)))
        frames.append(d.frame())
    return frames


MADE = {'gabor': {'exit': climb_out}, 'marci': {'run': sprint}}


def paint(name, roughness, color=None, image=None, normal=None, alpha=False, vertex=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Roughness'].default_value = roughness
    if color:
        bsdf.inputs['Base Color'].default_value = (*color, 1)
    if image:
        node = nodes.new('ShaderNodeTexImage')
        node.image = image
        links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
        if alpha:
            links.new(node.outputs['Alpha'], bsdf.inputs['Alpha'])
    if vertex:
        node, mix = nodes.new('ShaderNodeVertexColor'), nodes.new('ShaderNodeMix')
        node.layer_name = 'Color'
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1
        picture_out = bsdf.inputs['Base Color'].links[0].from_socket
        links.new(picture_out, mix.inputs[6])
        links.new(node.outputs['Color'], mix.inputs[7])
        links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    if normal:
        node, bump = nodes.new('ShaderNodeTexImage'), nodes.new('ShaderNodeNormalMap')
        node.image = normal
        normal.colorspace_settings.name = 'Non-Color'
        links.new(node.outputs['Color'], bump.inputs['Color'])
        links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def picture(folder, pattern, edit=None):
    image = bpy.data.images.load(os.path.abspath(glob.glob(f'{folder}/{pattern}.tga')[0]))
    if edit:
        px = np.empty(len(image.pixels), np.float32)
        image.pixels.foreach_get(px)
        px = px.reshape(image.size[1], image.size[0], 4)
        edit(px)
        image.pixels.foreach_set(px.ravel())
        image.update()
        image.pack()
    return image


def mask(mesh, part, size, weight):
    """A háló egy tulajdonságát a textúrára vetíti: a `weight` csúcsonként 0..1, a normál is felhasználható."""
    out = np.zeros((size, size), np.float32)
    uv = mesh.data.uv_layers[0].data
    for p in mesh.data.polygons:
        if mesh.data.materials[p.material_index].name.split('_')[-1] != part:
            continue
        w = np.array([weight[v] for v in p.vertices], np.float32)
        if w.max() <= 0:
            continue
        c = np.array([uv[i].uv[:] for i in p.loop_indices], np.float32) * size
        for a, b, d in [(0, k, k + 1) for k in range(1, len(c) - 1)]:
            t, tw = c[[a, b, d]], w[[a, b, d]]
            x0, y0 = np.maximum(np.floor(t.min(axis=0)).astype(int) - 2, 0)
            x1, y1 = np.minimum(np.ceil(t.max(axis=0)).astype(int) + 3, size)
            if x1 <= x0 or y1 <= y0:
                continue
            x, y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            area = (t[1, 0] - t[0, 0]) * (t[2, 1] - t[0, 1]) - (t[2, 0] - t[0, 0]) * (t[1, 1] - t[0, 1])
            if abs(area) < 1e-9:
                continue
            u = ((t[1, 0] - x) * (t[2, 1] - y) - (t[2, 0] - x) * (t[1, 1] - y)) / area
            v = ((t[2, 0] - x) * (t[0, 1] - y) - (t[0, 0] - x) * (t[2, 1] - y)) / area
            value = u * tw[0] + v * tw[1] + (1 - u - v) * tw[2]
            # Két képpontnyi ráhagyás, hogy a varratnál ne maradjon csík.
            margin = 2.5 * max(np.ptp(t[:, 0]), np.ptp(t[:, 1]), 1) / abs(area)
            inside = (u > -margin) & (v > -margin) & (u + v < 1 + margin)
            box = out[y0:y1, x0:x1]
            box[inside] = np.maximum(box[inside], np.clip(value[inside], 0, 1))
    return out


def blotches(size, seed, layers=((8, 0.5), (24, 0.3), (90, 0.2))):
    rng = np.random.default_rng(seed)
    out = np.zeros((size, size), np.float32)
    for cells, weight in layers:
        grid = rng.random((cells + 1, cells + 1)).astype(np.float32)
        at = np.linspace(0, cells - 1e-3, size)
        i = at.astype(int)
        f = (at - i).astype(np.float32)
        f = f * f * (3 - 2 * f)
        fy, fx = f[:, None], f[None, :]
        out += weight * ((grid[i][:, i] * (1 - fx) + grid[i][:, i + 1] * fx) * (1 - fy) + (grid[i + 1][:, i] * (1 - fx) + grid[i + 1][:, i + 1] * fx) * fy)
    return out


def ramp(value, low, high):
    return min(1, max(0, (value - low) / (high - low)))


def soiled_head(mesh, lip, eye):
    """Borosta az állon és a bajusz helyén, halvány szénpor a homlokon és a járomcsonton."""
    beard, soot = [], []
    for v in mesh.data.vertices:
        c = v.co
        front = ramp(-c.y, 0.0, 0.05)
        low = ramp(lip.z + 0.028 - c.z, 0, 0.012) * ramp(c.z, lip.z - 0.12, lip.z - 0.07)
        mouth = ramp(math.hypot(c.x / 0.030, (c.z - lip.z) / 0.011), 0.85, 1.25)
        beard.append(front * low * mouth)
        soot.append(ramp(-c.y, 0.03, 0.08) * (0.5 + 0.5 * ramp(abs(c.z - eye.z), 0.012, 0.03)))

    def edit(px):
        size = px.shape[0]
        rng = np.random.default_rng(3)
        hair = rng.random((size, size)).astype(np.float32)
        hair = np.where(hair > 0.72, 1, 0.25) * (0.7 + 0.6 * blotches(size, 5, ((60, 1),)))
        b = (mask(mesh, 'head', size, beard) * hair)[..., None]
        px[..., :3] = px[..., :3] * (1 - 0.5 * b) + np.array([0.30, 0.29, 0.28]) * 0.5 * b
        s = mask(mesh, 'head', size, soot) * np.clip((blotches(size, 11, ((10, 0.6), (40, 0.4))) - 0.46) * 3.2, 0, 1)
        px[..., :3] *= 1 - 0.42 * s[..., None]
    return edit


def soiled_body(mesh):
    """Kopott kabát, szénporos mandzsettával és ujjakkal."""
    names = {g.index: g.name for g in mesh.vertex_groups}
    hand, cuff = [], []
    wrists = {s: bpy.data.objects[mesh.parent.name].data.bones[f'Bip01 {s} Hand'].head_local for s in 'LR'}
    for v in mesh.data.vertices:
        h = sum(g.weight for g in v.groups if 'Hand' in names[g.group] or 'Finger' in names[g.group])
        hand.append(h)
        near = min((v.co - w).length for w in wrists.values())
        cuff.append(ramp(0.16 - near, 0, 0.1) if near < 0.16 else 0)

    def edit(px):
        size = px.shape[0]
        worn(px)
        stain = blotches(size, 21, ((14, 0.4), (60, 0.35), (200, 0.25)))
        h, c = mask(mesh, 'body', size, hand), mask(mesh, 'body', size, cuff)
        dirt = np.clip(h * np.clip(0.1 + 2.2 * (stain - 0.45), 0, 0.42) + c * (1 - h) * (0.12 + 1.2 * (stain - 0.45)), 0, 0.75)
        px[..., :3] *= 1 - dirt[..., None]
    return edit


def worn(px):
    """Kopott munkáskabát: sötétebb, színtelenebb, foltos."""
    stain = blotches(px.shape[0], 7)
    gray = px[..., :3].mean(axis=2, keepdims=True)
    px[..., :3] = (gray + (px[..., :3] - gray) * 0.55) * np.array([0.8, 0.74, 0.66]) * (0.55 + 0.6 * stain[..., None])


def knit():
    """Kötött minta: egymásba kapaszkodó V alakú szemek, ismétlődő textúrán."""
    size, stitches = 256, 8
    y, x = np.mgrid[0:size, 0:size] / size * stitches
    side = np.abs((x % 1) - 0.5) * 2
    row = (y + side * 0.55) % 1
    height = np.sin(np.pi * row) ** 0.7 * np.sqrt(np.clip(1 - (side * 1.02 - 0.48) ** 2 * 3.4, 0, 1))
    height += 0.08 * np.random.default_rng(1).random((size, size))
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 2
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 2
    n = np.dstack([-dx, -dy, np.ones_like(dx)])
    n = n / np.linalg.norm(n, axis=2, keepdims=True) * 0.5 + 0.5
    out = []
    for name, rgb in (('knit_color', np.repeat((0.62 + 0.38 * height / height.max())[..., None], 3, axis=2)), ('knit_normal', n)):
        image = bpy.data.images.new(name, size, size)
        image.pixels.foreach_set(np.dstack([rgb, np.ones((size, size))]).astype(np.float32).ravel())
        image.update()
        image.pack()
        out.append(image)
    return out


def piece(rig, name, verts, faces, material, weights, colors=None, uvs=None):
    """Új ruhadarab. A `weights` csúcsonként csont -> súly."""
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.materials.append(material)
    for p in data.polygons:
        p.use_smooth = True
    if uvs:
        # Laponként a legközelebbi ismétlődés, hogy a körbeérő varraton ne fusson vissza a minta.
        layer, lap = data.uv_layers.new(name='UVMap'), uvs[1]
        for p in data.polygons:
            first = uvs[0][p.vertices[0]]
            for i, v in zip(p.loop_indices, p.vertices):
                u, w = uvs[0][v]
                layer.data[i].uv = (u + lap[0] * round((first[0] - u) / lap[0]), w + lap[1] * round((first[1] - w) / lap[1]))
    if colors:
        layer = data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
        layer.data.foreach_set('color', np.array([(*c, 1) for c in colors], np.float32).ravel())
        data.color_attributes.active_color = layer
    o = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(o)
    groups = {}
    for i, w in enumerate(weights):
        for bone, value in w.items():
            if value <= 0:
                continue
            if bone not in groups:
                groups[bone] = o.vertex_groups.new(name=bone)
            groups[bone].add([i], value, 'REPLACE')
    o.modifiers.new('Armature', 'ARMATURE').object = rig
    o.parent = rig
    return o


def grid_faces(columns, rows, closed=True):
    span = columns if closed else columns - 1
    return [(r * columns + c, r * columns + (c + 1) % columns, (r + 1) * columns + (c + 1) % columns, (r + 1) * columns + c)
            for r in range(rows - 1) for c in range(span)]


def smooth_ring(values, times):
    v = np.array(values)
    for _ in range(times):
        v = (np.roll(v, 1) + 2 * v + np.roll(v, -1)) / 4
    return v


def beanie(rig, skin, eye, wool):
    """Kötött sapka: a koponyára simul, bordás, felhajtott szegéllyel."""
    columns, crown = 144, 17
    center = Vector((0, eye.y + 0.095, eye.z + 0.035))
    tilt = math.radians(13)  # hátul mélyebben ül
    verts, colors, uvs = [], [], []
    rings = []
    for r in range(crown):
        up = (r / (crown - 1)) * math.pi / 2
        ring = []
        for c in range(columns):
            a = 2 * math.pi * c / columns
            d = Euler((-tilt, 0, 0)).to_matrix() @ Vector((math.sin(a) * math.cos(up), -math.cos(a) * math.cos(up), math.sin(up)))
            hit = skin.ray_cast(center + d * 0.4, -d)
            ring.append(((hit[0] - center).length if hit[0] else 0.1, d))
        radii = np.maximum(smooth_ring([v for v, _ in ring], 10), [v for v, _ in ring])
        rings.append((radii, [d for _, d in ring], up))
    dark, light = np.array([0.018, 0.020, 0.024]), np.array([0.052, 0.056, 0.062])

    def add(row, lift, shade=1.0, drop=0.0):
        radii, dirs, up = rings[row]
        for c in range(columns):
            rib = 0.5 + 0.5 * math.cos(2 * math.pi * c / 4)
            fade = math.cos(up) ** 0.5 if up < math.pi / 2 - 1e-3 else 0
            p = center + dirs[c] * (radii[c] + lift + 0.0022 * rib * fade)
            verts.append(p + Vector((0, 0, -drop)))
            colors.append(tuple((dark + (light - dark) * (0.25 + 0.75 * rib)) * shade * 2.1))
            uvs.append((c / columns * 18, ((len(verts) - 1) // columns) * 0.24))
    # A felhajtott szegély: belülről le, kívül vissza, aztán a korona.
    for drop, lift, shade in ((0.0, 0.003, 0.5), (0.026, 0.004, 0.5), (0.032, 0.011, 0.9), (0.026, 0.0175, 1), (0.0, 0.0185, 1), (-0.018, 0.0175, 1), (-0.024, 0.013, 0.7)):
        add(0, lift, shade, drop)
    for r in range(1, crown):
        slack = 0.012 * math.sin(math.pi * min(1, r / (crown - 1) * 1.1)) + 0.009
        add(r, slack, 0.6 if r < 3 else 1)
    faces = grid_faces(columns, 7 + crown - 1)
    return piece(rig, 'beanie', verts, faces, wool, [{'Bip01 Head': 1}] * len(verts), colors, (uvs, (18, 1e6)))


def scarf(rig, skin, jaw, wool):
    """Kétszer körbetekert sál, az eleje az állig ér; egyik vége a mellkason lóg."""
    rng = random.Random(4)
    verts, faces, colors, weights, uvs = [], [], [], [], []
    base, stripe = np.array([0.17, 0.125, 0.09]), np.array([0.095, 0.075, 0.062])

    def tube(path, half, thick, tag):
        """Lapos, gyűrött szalag az útvonal mentén; a pontokhoz a kifelé mutató irány is tartozik."""
        start, around = len(verts), 20
        for i, (p, out, along, up) in enumerate(path):
            for k in range(around):
                a = 2 * math.pi * k / around
                fold = 1 + 0.2 * math.sin(3 * a + i * 0.21 + tag) + 0.1 * math.sin(5 * a - i * 0.13)
                verts.append(p + up * (half * math.cos(a)) + out * (thick * math.sin(a) * fold + 0.004 * math.sin(i * 0.9 + 2 * a)))
                uvs.append((5 * k / around, i * 0.3))
                band = stripe if tag > 5 and i > 30 and i % 6 < 3 else base
                colors.append(tuple(band * (0.62 + 0.38 * fold * max(0.2, math.sin(a) * 0.5 + 0.5) + 0.1 * rng.random())))
                z = verts[-1].z
                neck = min(1, max(0, (z - (jaw.z - 0.115)) / 0.09)) if tag < 5 else 0
                weights.append({'Bip01 Neck': neck * 0.75, 'Bip01 Head': neck * 0.25, 'Bip01 Spine2': 1 - neck})
        n = len(path)
        for i in range(n - 1):
            for k in range(around):
                a, b = start + i * around + k, start + i * around + (k + 1) % around
                faces.append((a, a + around, b + around, b))
        return start, n, around

    # Két menet, egymás fölött, a nyak és a gallér köré mérve.
    steps, turns = 150, 2.12
    axis = Vector((0, jaw.y + 0.035, 0))
    raw = []
    for i in range(steps):
        t = i / (steps - 1)
        a = 2 * math.pi * turns * t + math.pi * 0.86
        z = jaw.z - 0.074 + 0.060 * t + 0.008 * math.cos(a)  # elöl kicsit följebb
        d = Vector((math.sin(a), -math.cos(a), 0))
        reach = 0
        for dz in (-0.03, 0, 0.03):
            hit = skin.ray_cast(axis + Vector((0, 0, z + dz)) + d * 0.4, -d)
            if hit[0]:
                reach = max(reach, (hit[0] - axis - Vector((0, 0, z + dz))).length)
        raw.append((a, z, d, min(reach, 0.125)))
    radius = np.array([r for *_, r in raw])
    for _ in range(8):
        radius[1:-1] = (radius[:-2] + 2 * radius[1:-1] + radius[2:]) / 4
    path = []
    for i, (a, z, d, _) in enumerate(raw):
        t = i / (steps - 1)
        p = axis + Vector((0, 0, z)) + d * (radius[i] + 0.016 + 0.012 * (1 - t))
        path.append((p, d, None, Vector((0, 0, 1)) + d * 0.25))
    tube(path, 0.040, 0.017, 0)
    # A lelógó vég a kabát elején, a szövetre fektetve.
    side = -0.045
    hang = []
    for i in range(46):
        t = i / 45
        x, z = side - 0.02 * t, jaw.z - 0.085 - 0.36 * t
        hit = skin.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))
        y = hit[0].y if hit[0] else -0.1
        hang.append([x, y, z])
    ys = np.array([h[1] for h in hang])
    for _ in range(12):
        ys[1:-1] = (ys[:-2] + 2 * ys[1:-1] + ys[2:]) / 4
    path = [(Vector((h[0], y - 0.014 - 0.018 * max(0, 1 - i / 8), h[2])), Vector((0, -1, 0)), None, Vector((1, 0, 0))) for i, (h, y) in enumerate(zip(hang, ys))]
    start, n, around = tube(path, 0.052, 0.009, 7)
    faces.append(tuple(start + (n - 1) * around + k for k in range(around)))
    return piece(rig, 'scarf', verts, faces, wool, weights, colors, (uvs, (5, 1e6)))


def boots(rig, mesh, leather):
    """Bőrcsizma saját formából, a lábfej irányába állítva: vízszintes metszetek a talptól a szár tetejéig. A nadrág belefut."""
    around, heel = 44, -0.075
    bm = bmesh.new()
    names = {g.name: g.index for g in mesh.vertex_groups}
    layer = bm.verts.layers.deform.verify()
    for side, sign in (('L', 1), ('R', -1)):
        ankle, toe = (rig.data.bones[f'Bip01 {side} {b}'].head_local for b in ('Foot', 'Toe0'))
        ahead = Vector((toe.x - ankle.x, toe.y - ankle.y, 0)).normalized()
        across = Vector((-ahead.y, ahead.x, 0))
        leg = [v.co for v in mesh.data.vertices if v.co.x * sign > 0 and 0.31 < v.co.z < 0.38]
        xs, ys = [c.x for c in leg], [c.y for c in leg]
        calf = Vector(((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, 0))
        size = ((max(xs) - min(xs)) / 2 * 0.76 + 0.009, (max(ys) - min(ys)) / 2 * 0.76 + 0.009)
        rows = []

        def ring(z, outline, foot, crease=0):
            row = []
            for k in range(around):
                p, front = outline(2 * math.pi * k / around)
                p = p * (1 + crease * math.sin(z * 90 + k * 0.3))
                v = bm.verts.new((p.x, p.y, z))
                toes = ramp(front, 0.10, 0.15) * foot * 0.8
                for bone, w in (('Calf', 1 - foot), ('Foot', foot - toes), ('Toe0', toes)):
                    if w > 0:
                        v[layer][names[f'Bip01 {side} {bone}']] = w
                row.append(v)
            rows.append(row)

        def sole(tip, grow):
            """Talpforma a saroktól a `tip` pontig: a sarok keskenyebb, a talppárna szélesebb, az orr kerek."""
            def at(a):
                u = 0.5 + 0.5 * math.cos(a)
                along = heel - grow + (tip - heel + 2 * grow) * u
                w = 0.036 + 0.014 * ramp(along, -0.01, 0.10)
                side_of = math.copysign(abs(math.sin(a)) ** 0.62, math.sin(a)) * (w + grow)
                p = Vector((ankle.x, ankle.y, 0)) + ahead * along + across * side_of
                return p, along
            return at
        for z, tip, grow in ((-0.004, 0.195, -0.004), (-0.002, 0.2, 0.004), (0.018, 0.202, 0.005), (0.02, 0.2, 0.0), (0.034, 0.2, 0.0), (0.048, 0.195, -0.002), (0.058, 0.186, -0.004),
                             (0.066, 0.172, -0.006), (0.073, 0.152, -0.007), (0.081, 0.128, -0.007), (0.091, 0.104, -0.006), (0.103, 0.084, -0.005), (0.118, 0.069, -0.004), (0.138, 0.060, -0.003)):
            ring(z, sole(tip, grow), ramp(0.165 - z, 0, 0.07))
        low = [sole(0.057, -0.003)(2 * math.pi * k / around)[0] for k in range(around)]
        top = 0.345

        def shaft(t, grow=0.0):
            e = t * t * (3 - 2 * t)
            turn = math.atan2(ahead.y, ahead.x)
            def at(a):
                k = round(a / (2 * math.pi) * around) % around
                p = calf + Vector((math.cos(a + turn) * (size[0] + grow), math.sin(a + turn) * (size[1] + grow), 0))
                return low[k].lerp(p, e), 0
            return at
        for n in range(1, 8):
            t = n / 7
            ring(0.138 + (top - 0.138) * t, shaft(t), ramp(0.165 - (0.138 + (top - 0.138) * t), 0, 0.07), 0.02 if n < 6 else 0)
        for dz, grow in ((0.004, 0.003), (0.007, -0.004), (-0.03, -0.010)):
            ring(top + dz, shaft(1, grow), 0)
        bm.faces.new(list(reversed(rows[0])))
        for a, b in zip(rows, rows[1:]):
            for k in range(around):
                bm.faces.new((a[k], a[(k + 1) % around], b[(k + 1) % around], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    data = bpy.data.meshes.new('boots')
    bm.to_mesh(data)
    bm.free()
    data.materials.clear()
    data.materials.append(leather)
    for p in data.polygons:
        p.material_index = 0
        p.use_smooth = True
    o = bpy.data.objects.new('boots', data)
    bpy.context.scene.collection.objects.link(o)
    for g in mesh.vertex_groups:
        o.vertex_groups.new(name=g.name)
    o.modifiers.new('Armature', 'ARMATURE').object = rig
    o.parent = rig
    return o


def dress(rig, mesh, name):
    folder = f'{ROOT}/{name}'
    eyes = [rig.data.bones[f'Bip01 {s}Eye'].head_local for s in 'LR']
    eye, jaw = (eyes[0] + eyes[1]) / 2, rig.data.bones['Bip01 MBottomLip'].tail_local
    skin = BVHTree.FromPolygons([v.co for v in mesh.data.vertices], [p.vertices for p in mesh.data.polygons if mesh.data.materials[p.material_index].name.split('_')[-1] != 'opacity'])
    lip = rig.data.bones['Bip01 MBottomLip'].head_local.copy()
    # Az áll: a száj alatti legelöl lévő pont.
    chin = min((v.co for v in mesh.data.vertices if lip.z - 0.06 < v.co.z < lip.z - 0.02 and abs(v.co.x) < 0.01), key=lambda c: c.y).copy()
    print('szem', tuple(eye), 'áll', tuple(chin))
    color, bump = knit()
    wool = paint('wool', 1.0, image=color, normal=bump, vertex=True)
    leather = paint('leather', 0.5, color=(0.016, 0.013, 0.011))
    dirt = {'head': soiled_head(mesh, lip, eye), 'body': soiled_body(mesh)}
    paints = []
    for m in list(mesh.data.materials):
        part = m.name.split('_')[-1]
        if part == 'opacity':
            paints.append(paint('lashes', 0.8, image=picture(folder, '*_opacity_color'), alpha=True))
        else:
            paints.append(paint(part, 0.62 if part == 'head' else 0.92, image=picture(folder, f'*_{part}_color', dirt[part]), normal=picture(folder, f'*_{part}_normal')))
    # A kész anyagok csak a végén kerülnek fel, mert a festés a régiek nevét nézi.
    for i, m in enumerate(paints):
        mesh.data.materials[i] = m
    # A nadrág szára a csizmába gyűrve: a boka és a lábszár közepe felé húzzuk.
    boots(rig, mesh, leather)
    for side, sign in (('L', 1), ('R', -1)):
        calf, foot = (rig.data.bones[f'Bip01 {side} {b}'].head_local for b in ('Calf', 'Foot'))
        for v in mesh.data.vertices:
            if v.co.x * sign > 0 and v.co.z < 0.40:
                axis = foot.lerp(calf, ramp(v.co.z, foot.z, calf.z))
                pull = 0.37 * ramp(0.40 - v.co.z, 0, 0.07) if v.co.z > 0.09 else 0.12
                v.co.x += (axis.x - v.co.x) * pull
                v.co.y += (axis.y - v.co.y) * pull
    # Ami a csizmában eltűnik, az nem kell: így mozgás közben sem lóghat ki.
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index == 0 and sum(v.co.z for v in f.verts) / len(f.verts) < 0.295], context='FACES')
    bm.to_mesh(mesh.data)
    bm.free()
    beanie(rig, skin, eye, wool)
    scarf(rig, skin, chin, wool)


def preview(rig, folder):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.render.resolution_x, scene.render.resolution_y = 520, 760
    world = scene.world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (0.25, 0.25, 0.27, 1)
    light = bpy.data.objects.new('l', bpy.data.lights.new('l', 'AREA'))
    light.data.energy, light.data.size = 90, 1
    light.location, light.rotation_euler = (1.2, -2, 2.6), Euler((math.radians(50), 0, math.radians(30)))
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    for o in (light, cam):
        scene.collection.objects.link(o)
    scene.camera = cam
    rig.animation_data_create()
    shots = [('fej', 'idle', 30, 0, 1.6, 0.85, 50), ('fej2', 'idle', 30, 55, 1.6, 0.85, 50), ('all', 'idle', 30, 25, 0.95, 3.6, 50), ('hat', 'idle', 30, 180, 0.95, 3.6, 50),
             ('beszed', 'talk', 300, 15, 0.95, 3.6, 50), ('nyugodt', 'talkCalm', 400, -20, 0.95, 3.6, 50), ('seta', 'walk', 10, 90, 0.95, 3.6, 50), ('seta2', 'walk', 24, 45, 0.95, 3.6, 50), ('laba', 'idle', 30, 40, 0.25, 1.4, 50), ('laba2', 'walk', 10, 75, 0.25, 1.6, 50), ('kez', 'idle', 30, 60, 0.85, 1.3, 50),
             *((f'ki{f}', 'exit', f, 40, 0.95, 5.2, 50) for f in (0, 18, 32, 44, 56, 72, 90)), *((f'fut{f}', 'run', f, 80, 0.95, 4, 50) for f in (0, 3, 7, 10, 13, 17))]
    for shot, clip, frame, turn, height, far, lens in shots:
        if clip not in bpy.data.actions:
            continue
        action = bpy.data.actions[clip]
        rig.animation_data.action = action
        rig.animation_data.action_slot = action.slots[0]
        scene.frame_set(frame)
        a = math.radians(turn)
        cam.location = (math.sin(a) * far, -math.cos(a) * far, height)
        cam.rotation_euler = Euler((math.pi / 2, 0, a))
        cam.data.lens = lens
        scene.render.filepath = f'{folder}/m-{shot}.png'
        bpy.ops.render.render(write_still=True)
    rig.animation_data.action = None


def convert(name, shots):
    folder = f'{ROOT}/{name}'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30
    body = next(f for f in glob.glob(f'{folder}/*.fbx') if '.max.' not in f)
    bpy.ops.import_scene.fbx(filepath=body)
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    upright(rig, mesh)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    print('csípő', tuple(round(v, 3) for v in rig.data.bones['Bip01 Pelvis'].head_local))
    look = '--look' in sys.argv  # csak az öltözék próbája: rövid mozgásokkal, export nélkül
    for clip, (file, every) in CLIPS[name].items():
        if look and clip not in ('idle', 'walk'):
            continue
        frames, travel = read_clip(f'{folder}/{file}.max.fbx')
        if clip in LOOPS:
            frames = seamless(frames)
        write_clip(rig, clip, frames, every)
        print(f'{clip}: {(len(frames) - 1) / 30:.2f} mp, haladás {travel:.3f} m')
        if clip == 'idle':
            base = frames[0]
    for clip, make in MADE[name].items():
        frames = make(rig, base)
        write_clip(rig, clip, frames, 1)
        print(f'{clip}: {(len(frames) - 1) / 30:.2f} mp, saját')
    (dress_mayor if name == 'gabor' else dress)(rig, mesh, name)
    if shots:
        preview(rig, shots)
    if look:
        return
    for pb in rig.pose.bones:
        pb.matrix_basis = Matrix()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{folder}/character.gltf', export_format='GLTF_SEPARATE', export_image_format='AUTO',
                              export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=False, export_optimize_animation_size=True, use_selection=False)
    print(f'{name}: {sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)} háromszög')


def weave(tint):
    """Vastag, sötét szövet: halvány sávolykötés, foltos kopással."""
    size = 512
    y, x = np.mgrid[0:size, 0:size]
    height = 0.5 + 0.5 * np.sin((x + y) * 2 * np.pi / 16) * np.sin((x - y) * 2 * np.pi / 64)
    height += 0.35 * np.random.default_rng(4).random((size, size))
    # Az ismétlődés miatt a folt is körbeér.
    spots = sum(np.sin(2 * np.pi * (x * a + y * b) / size + c) for a, b, c in ((1, 2, 0.4), (3, -1, 1.9), (2, 3, 4.1), (-4, 3, 2.7))) / 4
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.7
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.7
    n = np.dstack([-dx, -dy, np.ones_like(dx)])
    n = n / np.linalg.norm(n, axis=2, keepdims=True) * 0.5 + 0.5
    shade = (0.8 + 0.16 * height + 0.07 * spots)[..., None]
    out = []
    for name, rgb in (('coat_color', shade * np.array(tint)), ('coat_normal', n)):
        image = bpy.data.images.new(name, size, size)
        image.pixels.foreach_set(np.dstack([np.clip(rgb, 0, 1), np.ones((size, size))]).astype(np.float32).ravel())
        image.update()
        image.pack()
        out.append(image)
    return out


# Dani télikabátja, méterben. A `cut` alatt a szoknyarész már nem a pulóver hálóját követi.
COAT = {'color': (0.24, 0.27, 0.30), 'puff': 0.022, 'cut': 1.03, 'hem': 0.66, 'rows': 6, 'flare': 0.045, 'buttons': (1.41, 1.30, 1.18, 1.06, 0.94), 'tile': 0.22}

# Rácz Gábor drága, térdig érő sötét kabátja.
LONG_COAT = {**COAT, 'color': (0.075, 0.078, 0.092), 'puff': 0.016, 'hem': 0.52, 'rows': 9, 'flare': 0.05, 'buttons': (1.30, 1.17, 1.04, 0.91), 'top': 1.36, 'tile': 0.14}


def strip(mesh, faces):
    drop = {f.index for f in faces}
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index in drop], context='FACES')
    bm.to_mesh(mesh.data)
    bm.free()


def winter_coat(rig, body, name, sleeves, COAT=COAT):
    """A pulóver hálójából: kifelé tolva, combközépig meghosszabbítva, elöl gombolással. A `sleeves` hosszú ujjat ad."""
    coat = bpy.data.objects.new(name, body.data.copy())
    bpy.context.scene.collection.objects.link(coat)
    for g in body.vertex_groups:
        coat.vertex_groups.new(name=g.name)
    coat.parent = rig
    coat.data.name = name
    names = {g.index: g.name for g in coat.vertex_groups}
    index = {g.name: g.index for g in coat.vertex_groups}
    skin = {i for i, n in names.items() if any(k in n for k in ('Hand', 'Finger'))}
    arm = {i for i, n in names.items() if any(k in n for k in ('Hand', 'Finger', 'Forearm'))}
    bm = bmesh.new()
    bm.from_mesh(coat.data)
    weights = bm.verts.layers.deform.active
    cut = {v for v in bm.verts if sum(w for g, w in v[weights].items() if g in (skin if sleeves else arm)) > 0.5}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v in cut for v in f.verts)], context='FACES')
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    if sleeves:
        # Egyenes mandzsetta a csukló előtt.
        for side, sign in (('L', 1), ('R', -1)):
            bones = rig.data.bones
            elbow, wrist = bones[f'Bip01 {side} Forearm'].head_local, bones[f'Bip01 {side} Hand'].head_local
            along = (wrist - elbow).normalized()
            part = [f for f in bm.faces if f.calc_center_median().x * sign > elbow.x * sign * 0.95]
            bmesh.ops.bisect_plane(bm, geom=list({v for f in part for v in f.verts} | {e for f in part for e in f.edges}) + part, plane_co=wrist - along * 0.035, plane_no=along, clear_outer=True)
    # A leengedett karnál sem ér a derékig a vágás: csak a törzs közelében vágunk.
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, COAT['cut']), plane_no=(0, 0, 1), clear_inner=True)
    bm.normal_update()
    push = {v: v.normal.copy() for v in bm.verts}
    for v, n in push.items():
        v.co += n * COAT['puff']
        if abs(v.co.z - COAT['cut']) < COAT['puff']:
            v.co.z = COAT['cut']
    rim = [e for e in bm.edges if e.is_boundary and all(abs(v.co.z - COAT['cut']) < 1e-4 for v in e.verts)]
    # Csak a legnagyobb kör kell: a zsebek belső lapjai is adhatnak élt.
    loops, left = [], set(rim)
    while left:
        loop, stack = set(), [left.pop()]
        while stack:
            e = stack.pop()
            loop.add(e)
            for v in e.verts:
                for o in v.link_edges:
                    if o in left:
                        left.remove(o)
                        stack.append(o)
        loops.append(loop)
    ring = list(max(loops, key=lambda l: sum(e.calc_length() for e in l)))
    middle = sum((v.co.y for e in ring for v in e.verts)) / (2 * len(ring))
    for row in range(1, COAT['rows'] + 1):
        t = row / COAT['rows']
        new = bmesh.ops.extrude_edge_only(bm, edges=ring)['geom']
        ring = [g for g in new if isinstance(g, bmesh.types.BMEdge)]
        for v in (g for g in new if isinstance(g, bmesh.types.BMVert)):
            v.co.z = COAT['cut'] + (COAT['hem'] - COAT['cut']) * t
            out = Vector((v.co.x, v.co.y - middle, 0))
            v.co += out.normalized() * (COAT['flare'] / COAT['rows']) * (1.6 - t)
            side = min(1, max(0, 0.5 + v.co.x / 0.2))
            leg = 0.6 * min(1, max(0, (0.95 - v.co.z) / 0.25))
            w = v[weights]
            w.clear()
            w[index['Bip01 Pelvis']] = 1 - leg
            w[index['Bip01 L Thigh']] = leg * side
            w[index['Bip01 R Thigh']] = leg * (1 - side)
    # Felhajtás alul, hogy a szegélynek vastagsága legyen.
    new = bmesh.ops.extrude_edge_only(bm, edges=ring)['geom']
    for v in (g for g in new if isinstance(g, bmesh.types.BMVert)):
        out = Vector((v.co.x, v.co.y - middle, 0)).normalized()
        v.co += -out * 0.014 + Vector((0, 0, 0.03))
    # Gombolás: keskeny, kiemelkedő sáv a kabát elején, rajta gombok.
    tree = BVHTree.FromBMesh(bm)
    near = KDTree(len(bm.verts))
    bm.verts.ensure_lookup_table()
    for i, v in enumerate(bm.verts):
        near.insert(v.co, i)
    near.balance()
    kept = [dict(v[weights].items()) for v in bm.verts]

    def front(x, z):
        hit = tree.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
        return hit.y if hit else 0

    def add(co):
        v = bm.verts.new(co)
        for g, w in kept[near.find(co)[1]].items():
            v[weights][g] = w
        return v
    steps, half, top = 16, 0.034, COAT.get('top', 1.445)
    rows = []
    for i in range(steps + 1):
        z = top + (COAT['hem'] + 0.004 - top) * i / steps
        y = min(front(x, z) for x in (-half, 0, half))
        rows.append([add(Vector((x, y + d, z))) for x, d in ((-half, 0.012), (-half + 0.003, -0.007), (half - 0.003, -0.007), (half, 0.012))])
    for a, b in zip(rows, rows[1:]):
        for i in range(3):
            bm.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    dark = []
    for z in COAT['buttons']:
        y = min(front(x, z) for x in (-half, 0, half)) - 0.007
        rim_ = [add(Vector((0.012 * math.cos(a), y - 0.004, z + 0.012 * math.sin(a)))) for a in (i * math.tau / 10 for i in range(10))]
        base = [add(Vector((v.co.x * 1.15, y + 0.002, z + (v.co.z - z) * 1.15))) for v in rim_]
        dark.append(bm.faces.new(rim_))
        dark += [bm.faces.new((base[i], base[(i + 1) % 10], rim_[(i + 1) % 10], rim_[i])) for i in range(10)]
    bmesh.ops.recalc_face_normals(bm, faces=dark)
    uv = bm.loops.layers.uv.active
    bm.normal_update()
    for f in bm.faces:
        f.smooth = True
        f.material_index = 0
        flat = abs(f.normal.y) >= abs(f.normal.x)
        for l in f.loops:
            c = l.vert.co
            l[uv].uv = ((c.x if flat else c.y) / COAT['tile'], c.z / COAT['tile'])
    for f in dark:
        f.material_index = 1
    bm.to_mesh(coat.data)
    bm.free()
    color, normal = weave(COAT['color'])
    coat.data.materials.clear()
    cloth = paint('coat', 0.95, image=color, normal=normal)
    # A nyakán és a szegélyén a belseje is látszik.
    cloth.use_backface_culling = False
    coat.data.materials.append(cloth)
    coat.data.materials.append(paint('coat_button', 0.5, color=(0.02, 0.018, 0.016)))
    coat.modifiers.new('Armature', 'ARMATURE').object = rig
    return coat


def dress_mayor(rig, mesh, name):
    """Hosszú, sötét télikabát, bőrkesztyű és sötét nadrág az ing és a farmer helyett. A nyakkendője látszik."""
    folder = f'{ROOT}/{name}'
    names = {g.index: g.name for g in mesh.vertex_groups}
    hand = [sum(g.weight for g in v.groups if 'Hand' in names[g.group] or 'Finger' in names[g.group]) for v in mesh.data.vertices]
    leg = [ramp(0.98 - v.co.z, 0, 0.02) * ramp(v.co.z, 0.07, 0.09) * (hand[v.index] < 0.1) for v in mesh.data.vertices]
    body = next(i for i, m in enumerate(mesh.data.materials) if m.name.endswith('_body'))

    def edit(px):
        size = px.shape[0]
        gray = px[..., :3].mean(axis=2, keepdims=True)
        for part, tint in ((leg, (0.10, 0.10, 0.115)), (hand, (0.10, 0.075, 0.06))):
            m = mask(mesh, 'body', size, part)[..., None]
            px[..., :3] = px[..., :3] * (1 - m) + (0.55 + 0.9 * gray) * np.array(tint) * m
    def pale(px):
        # A meleg szobafényben a pirospozsgás bőr vörös volna.
        gray = px[..., :3].mean(axis=2, keepdims=True)
        px[..., :3] = (gray + (px[..., :3] - gray) * 0.62) * np.array([1.0, 1.02, 1.03])
    paints = [paint(m.name.split('_')[-1], 0.6 if m.name.endswith('_head') else 0.8, image=picture(folder, f"*_{m.name.split('_')[-1]}_color", edit if m.name.endswith('_body') else pale),
                    normal=picture(folder, f"*_{m.name.split('_')[-1]}_normal")) for m in mesh.data.materials]
    whole = mesh.copy()
    whole.data = mesh.data.copy()
    bpy.context.scene.collection.objects.link(whole)
    strip(whole, [f for f in whole.data.polygons if f.material_index != body])
    winter_coat(rig, whole, 'coat', True, LONG_COAT)
    bpy.data.objects.remove(whole)
    for i, m in enumerate(paints):
        mesh.data.materials[i] = m


def hanging_coat(rig, coat):
    """Ugyanaz a kabát a fogason: leengedett ujjal, ellapulva, csontok nélkül."""
    for side, sign in (('L', 1), ('R', -1)):
        for bone, target in ((f'Bip01 {side} UpperArm', Vector((sign * 0.16, -0.02, -1))), (f'Bip01 {side} Forearm', Vector((sign * 0.03, -0.12, -1)))):
            pb = rig.pose.bones[bone]
            bpy.context.view_layer.update()
            child = next(c for c in pb.children if any(k in c.name for k in ('Forearm', 'Hand')))
            now = (child.head - pb.head).normalized()
            turn = now.rotation_difference(target.normalized()).to_matrix().to_4x4()
            pb.matrix = Matrix.Translation(pb.head) @ turn @ Matrix.Translation(-pb.head) @ pb.matrix
    bpy.context.view_layer.update()
    data = bpy.data.meshes.new_from_object(coat.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    top = max(v.co.z for v in data.vertices)
    for v in data.vertices:
        c = v.co
        down = (top - c.z) / (top - COAT['hem'])
        # Lefelé egyre több hosszanti ránc.
        fold = 0.012 * down * math.sin(c.x * 42 + 1.3) + 0.006 * down * math.sin(c.x * 95)
        c.y = c.y * 0.5 + fold
        # A vállai leesnek a kampó két oldalán.
        c.z -= 0.55 * max(0, abs(c.x) - 0.06) * (1 - down) ** 2
        c.x *= 0.86
    o = bpy.data.objects.new('winter_coat', data)
    bpy.context.scene.collection.objects.link(o)
    return o


def export(name, objects, target):
    out = f'{ROOT}/{name}'
    os.makedirs(out, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=f'{out}/{target}.gltf', export_format='GLTF_SEPARATE', export_image_format='AUTO', export_animations=False, use_selection=True)
    print(name, {o.name: (sum(len(p.vertices) - 2 for p in o.data.polygons), [round(v, 3) for v in o.dimensions]) for o in objects if o.type == 'MESH'})


def first_person(name, source):
    """A játékos saját teste: a feje nem kell, mert a szeme helyén a kamera van. A keze sincs benne."""
    folder = f'{ROOT}/{source}'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=glob.glob(f'{folder}/*.fbx')[0])
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH')
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    upright(rig, mesh)
    for a in list(bpy.data.actions):
        bpy.data.actions.remove(a)
    body = next(i for i, m in enumerate(mesh.data.materials) if m.name.endswith('_body'))
    # A fogason lógó kabát hosszú ujjához a teljes kar kell.
    whole = mesh.copy()
    whole.data = mesh.data.copy()
    bpy.context.scene.collection.objects.link(whole)
    strip(whole, [f for f in whole.data.polygons if f.material_index != body])
    # A keze egyelőre nem látszik: az alkar és a kézfej is kimarad.
    hands = {g.index for g in mesh.vertex_groups if any(k in g.name for k in ('Forearm', 'Hand', 'Finger'))}
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    weights = bm.verts.layers.deform.active
    hand = {v for v in bm.verts if sum(w for g, w in v[weights].items() if g in hands) > 0.5}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index != body or all(v in hand for v in f.verts)], context='FACES')
    for f in bm.faces:
        f.material_index = 0
    bm.to_mesh(mesh.data)
    bm.free()
    cloth = paint('body', 0.9, image=picture(folder, '*_body_color'), normal=picture(folder, '*_body_normal'))
    mesh.data.materials.clear()
    mesh.data.materials.append(cloth)
    mesh.name = 'body'
    worn_coat = winter_coat(rig, mesh, 'coat', False)
    export(name, [rig, mesh, worn_coat], 'character')
    hung = hanging_coat(rig, winter_coat(rig, whole, 'long', True))
    export('winter_coat', [hung], 'winter_coat')


args = sys.argv[sys.argv.index('--') + 1:]
target = args[args.index('--preview') + 1] if '--preview' in args else None
if args[0] == 'dani_body':
    first_person(args[0], 'dani_bust')
else:
    convert(args[0], target)
