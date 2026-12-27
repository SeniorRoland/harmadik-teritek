"""A letöltött hókotró szétbontása: assets-src/models/snow_plow/scene.gltf -> ugyanott prepared.gltf.

Használat: blender -b --factory-startup -P tools/convert_plow.py -- [--preview <mappa>]
Utána: npm run assets -- --webp snow_plow
A részek: `body`, a sofőr ajtaja (`door`, az origója a zsanér), a havas üveg (`glass`), a lámpák üvege (`lens`, `tail`)
és a fülke belseje (`cab`, a kormány és a műszerfal). A kész modell méterben van, a talajon áll, és az eleje +Z felé néz (glTF).
"""
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

FOLDER = 'assets-src/models/snow_plow'
LENGTH = 5.06
# A sofőr ajtajának körvonala oldalról (hossz a menetirány ellen, magasság), és ahol a zsanérja van.
DOOR = [(0.50, 0.40), (0.50, 1.22), (-0.585, 1.22), (-0.585, 0.40)], [(0.50, 1.22), (0.50, 1.835), (-0.41, 1.835), (-0.625, 1.22)]
HINGE = Vector((0.90, -0.585, 0))
# Az üvegek helye a textúrán, 1400 képpontos léptékben: szélvédő, oldalablakok.
PANES = {'front': (240, 398, 318, 652), 'side': (110, 788, 312, 864)}


def within(face, uv, box):
    x0, y0, x1, y1 = box
    return all(x0 <= l[uv].uv.x * 1400 <= x1 and y0 <= (1 - l[uv].uv.y) * 1400 <= y1 for l in face.loops)


def flat(name, color, roughness, glow=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    n.inputs['Base Color'].default_value = (*color, 1)
    n.inputs['Roughness'].default_value = roughness
    if glow:
        n.inputs['Emission Color'].default_value = (*glow, 1)
        n.inputs['Emission Strength'].default_value = 1
    return m


def snowed_glass():
    """Havas üveg. Bal fele a szélvédő két letörölt körcikkel, jobb fele oldalablak: a szélén és az alján vastagabb a hó."""
    size = 512
    rng = np.random.default_rng(11)

    def noise(w, h, cells):
        out = np.zeros((h, w))
        for i, c in enumerate(cells):
            g = rng.random((c + 1, c + 1))
            y, x = np.linspace(0, c - 1e-6, h), np.linspace(0, c - 1e-6, w)
            yi, xi = y.astype(int), x.astype(int)
            fy, fx = (y - yi)[:, None], (x - xi)[None]
            fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
            out += (g[yi][:, xi] * (1 - fy) * (1 - fx) + g[yi][:, xi + 1] * (1 - fy) * fx + g[yi + 1][:, xi] * fy * (1 - fx) + g[yi + 1][:, xi + 1] * fy * fx) / 2 ** i
        return out / sum(0.5 ** i for i in range(len(cells)))

    step = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
    v, u = np.mgrid[0:size, 0:size] / size  # v: alulról fölfelé
    rough, fine = noise(size, size, (6, 14, 40, 110)), noise(size, size, (60, 160))
    rim = np.minimum(np.minimum(u, 1 - u) * 1.3, np.minimum(v * 0.6, (1 - v) * 1.2))
    side = np.clip(step(0.17, 0.03, rim + (rough - 0.5) * 0.22) + 0.75 * step(0.6, 0.74, rough) + 0.14 + 0.22 * step(0.55, 0.9, fine), 0, 1)
    # Az ablaktörlők: két körív az alsó éltől. A szélvédő kétszer olyan széles, mint magas.
    wiped = np.zeros_like(u)
    for at in (0.27, 0.70):
        dx, dy = (u - at) * 2.3, v + 0.06
        r, a = np.hypot(dx, dy) + (rough - 0.5) * 0.05, np.arctan2(dy, dx)
        wiped = np.maximum(wiped, step(0.93, 0.86, r) * step(0.2, 0.27, r) * step(0.2, 0.3, a) * step(2.95, 2.85, a))
    front = np.clip(np.maximum(side, 0.72 + 0.28 * rough) * (1 - wiped) + wiped * (0.07 + 0.16 * step(0.6, 0.95, fine)), 0, 1)
    alpha = np.hstack([front, side])
    rgb = np.dstack([np.full_like(alpha, c) for c in (0.80, 0.85, 0.92)]) * (0.86 + 0.14 * np.hstack([rough, rough]))[..., None]
    # Ahol nincs hó, sötét üveg látszik.
    rgb = rgb * step(0.05, 0.45, alpha)[..., None] + np.array([0.05, 0.065, 0.08]) * (1 - step(0.05, 0.45, alpha)[..., None])
    image = bpy.data.images.new('plow_glass', size * 2, size, alpha=True)
    image.pixels.foreach_set(np.dstack([rgb, alpha]).astype(np.float32).ravel())
    image.update()
    image.pack()
    m = flat('glass', (1, 1, 1), 0.55)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    node, bsdf = nodes.new('ShaderNodeTexImage'), next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
    node.image = image
    links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
    links.new(node.outputs['Alpha'], bsdf.inputs['Alpha'])
    m.surface_render_method = 'BLENDED'
    return m


def take(body, faces, name, material, origin=Vector()):
    """A lapokat külön tárgyba viszi."""
    bm = bmesh.new()
    bm.from_mesh(body.data)
    picked = {f.index for f in faces}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in picked], context='FACES')
    mesh = bpy.data.meshes.new(name)
    bm.transform(Matrix.Translation(-origin))
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.clear()
    mesh.materials.append(material)
    o = bpy.data.objects.new(name, mesh)
    o.location = origin
    bpy.context.scene.collection.objects.link(o)
    return o


def cut_door(bm):
    """Az ajtó vonalában kettévágja az oldalfalat, és visszaadja az ajtó lapjait."""
    side = lambda f: f.calc_center_median().x > 0.62 and -0.9 < f.calc_center_median().y < 0.75
    for outline in DOOR:
        for (y0, z0), (y1, z1) in zip(outline, outline[1:] + outline[:1]):
            faces = [f for f in bm.faces if side(f)]
            geom = faces + list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts})
            bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, y0, z0), plane_no=(0, z1 - z0, y0 - y1), dist=1e-5)

    def inside(y, z):
        for outline in DOOR:
            signs = [(y1 - y0) * (z - z0) - (z1 - z0) * (y - y0) > 0 for (y0, z0), (y1, z1) in zip(outline, outline[1:] + outline[:1])]
            if all(signs) or not any(signs):
                return True
        return False
    bm.faces.ensure_lookup_table()
    out = []
    for f in bm.faces:
        c = f.calc_center_median()
        # A tükör és a tartója is az ajtón van.
        mirror = c.x > 0.885 and -0.66 < c.y < -0.4 and 0.98 < c.z < 1.4
        if mirror or (side(f) and inside(c.y, c.z)):
            out.append(f)
    return out


def box(bm, x0, x1, y0, y1, z0, z1):
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1)))


def headlights(tree, lens):
    """A két fényszóró üvege: a lámpaház elejére simuló, lekerekített lap."""
    bm = bmesh.new()
    bm.from_mesh(lens.data)
    for side in (-1, 1):
        rows = []
        for j in range(7):
            v = j / 6 * 2 - 1
            half = 0.145 - 0.03 * max(0, abs(v) - 0.6) / 0.4
            row = []
            for i in range(9):
                x, z = side * 0.715 + half * (i / 4 - 1), 0.865 + 0.075 * v
                hit = tree.ray_cast(Vector((x, -2.02, z)), Vector((0, 1, 0)))[0]
                row.append(bm.verts.new((x, hit.y - 0.006, z)))
            rows.append(row)
        for a, b in zip(rows, rows[1:]):
            for i in range(8):
                bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bm.to_mesh(lens.data)
    bm.free()


def back_window(bm, pane, half=0.6, low=1.36, high=1.72):
    """A fülke hátfalán ablakot vág, és üveget tesz bele: hátulról is átdereng rajta a fény."""
    wall = lambda f: 0.4 < f.calc_center_median().y < 0.62 and f.calc_center_median().z > 1.0 and abs(f.normal.y) > 0.8 and abs(f.calc_center_median().x) < 0.8
    for co, no in (((half, 0, 0), (1, 0, 0)), ((-half, 0, 0), (1, 0, 0)), ((0, 0, low), (0, 0, 1)), ((0, 0, high), (0, 0, 1))):
        faces = [f for f in bm.faces if wall(f)]
        bmesh.ops.bisect_plane(bm, geom=faces + list({e for f in faces for e in f.edges}) + list({v for f in faces for v in f.verts}), plane_co=co, plane_no=no, dist=1e-5)
    hole = [f for f in bm.faces if wall(f) and abs(f.calc_center_median().x) < half and low < f.calc_center_median().z < high]
    print('hátsó ablak', len(hole), {round(f.calc_center_median().y, 2) for f in hole})
    y = sum(f.calc_center_median().y for f in hole) / len(hole)
    bmesh.ops.delete(bm, geom=hole, context='FACES')
    glass = bmesh.new()
    glass.loops.layers.uv.new('UVMap')
    glass.faces.new([glass.verts.new(p) for p in ((half, y, low), (-half, y, low), (-half, y, high), (half, y, high))])
    mesh = bpy.data.meshes.new('back-glass')
    glass.to_mesh(mesh)
    glass.free()
    mesh.materials.append(pane)
    o = bpy.data.objects.new('back-glass', mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


def cabin():
    """Ülés, padló, műszerfal és kormány."""
    made = []
    for name, color, roughness, glow in (('cab', (0.028, 0.026, 0.025), 0.85, None), ('dash', (0.02, 0.02, 0.02), 0.6, (1.0, 0.45, 0.12))):
        bm = bmesh.new()
        if name == 'cab':
            box(bm, -0.78, 0.78, -0.57, 0.5, 0.41, 0.44)
            box(bm, -0.74, 0.74, -0.18, 0.36, 0.42, 0.82)
            box(bm, -0.74, 0.74, 0.34, 0.47, 0.42, 1.36)
            for x in (-0.38, 0.38):
                box(bm, x - 0.13, x + 0.13, 0.36, 0.44, 1.36, 1.56)
            box(bm, -0.76, 0.76, -0.8, -0.56, 0.93, 1.2)
            box(bm, -0.76, 0.76, -0.6, -0.56, 0.44, 0.93)
            tilt = Matrix.Translation((0.38, -0.32, 1.13)) @ Matrix.Rotation(math.radians(62), 4, 'X')
            ring = [[tilt @ Vector(((0.185 + 0.016 * math.cos(b)) * math.cos(a), (0.185 + 0.016 * math.cos(b)) * math.sin(a), 0.016 * math.sin(b))) for b in (i * math.tau / 8 for i in range(8))] for a in (i * math.tau / 28 for i in range(28))]
            rows = [[bm.verts.new(p) for p in row] for row in ring]
            for i, row in enumerate(rows):
                nxt = rows[(i + 1) % len(rows)]
                for k in range(8):
                    bm.faces.new((row[k], nxt[k], nxt[(k + 1) % 8], row[(k + 1) % 8]))
            bmesh.ops.create_cube(bm, size=1, matrix=tilt @ Matrix.Diagonal((0.34, 0.045, 0.02, 1)))
            bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.028, radius2=0.028, depth=0.3, matrix=tilt @ Matrix.Translation((0, 0, -0.16)))
        else:
            box(bm, 0.26, 0.5, -0.558, -0.552, 1.1, 1.17)
            box(bm, -0.1, 0.12, -0.558, -0.552, 0.98, 1.03)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(flat(name, color, roughness, glow))
        o = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(o)
        made.append(o)
    return made


def project(o, half):
    """Az üveg képét rávetíti: tartományonként a tábla saját határai közé."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    uv, seen = bm.loops.layers.uv.active, set()
    for start in bm.faces:
        if start in seen:
            continue
        group, todo = [], [start]
        seen.add(start)
        while todo:
            f = todo.pop()
            group.append(f)
            near = [g for g in bm.faces if g not in seen and any((a.co - b.co).length < 1e-3 for a in f.verts for b in g.verts)]
            seen.update(near)
            todo += near
        points = [v.co for f in group for v in f.verts]
        lo, hi = [Vector([fn(p[i] for p in points) for i in range(3)]) for fn in (min, max)]
        wide = 0 if hi.x - lo.x > hi.y - lo.y else 1
        for f in group:
            for l in f.loops:
                a, b = ((l.vert.co[i] - lo[i]) / max(hi[i] - lo[i], 1e-6) for i in (wide, 2))
                l[uv].uv = (half * 0.5 + 0.002 + 0.496 * a, 0.002 + 0.996 * b)
    bm.to_mesh(o.data)
    bm.free()


def main(shots):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f'{FOLDER}/scene.gltf')
    body = next(o for o in bpy.data.objects if o.type == 'MESH')
    world = body.matrix_world.copy()
    body.parent = None
    body.matrix_world = Matrix()
    body.data.transform(world)
    for o in [o for o in bpy.data.objects if o is not body]:
        bpy.data.objects.remove(o)
    points = [v.co for v in body.data.vertices]
    lo, hi = [Vector([fn(p[i] for p in points) for i in range(3)]) for fn in (min, max)]
    center = Vector(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, lo.z))
    body.data.transform(Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Scale(LENGTH / (hi.y - lo.y), 4) @ Matrix.Translation(-center))
    body.name = body.data.name = 'body'
    paint = body.data.materials[0]
    paint.name = 'plow'

    bm = bmesh.new()
    bm.from_mesh(body.data)
    uv = bm.loops.layers.uv.active
    glass = {k: [f for f in bm.faces if within(f, uv, b)] for k, b in PANES.items()}
    panes = {f for g in glass.values() for f in g}
    front = lambda f: f.normal.y < -0.5
    lens = [f for f in bm.faces if front(f) and f.calc_center_median().z > 2.12 and within(f, uv, (0, 1050, 345, 1400))]
    tail = [f for f in bm.faces if within(f, uv, (180, 915, 305, 1000)) and f.calc_center_median().y > 2]
    print('üveg', {k: len(v) for k, v in glass.items()}, 'lámpa', len(lens), 'hátsó', len(tail))
    bm.faces.index_update()
    parts = [take(body, glass['front'], 'windshield', snowed_glass()), take(body, lens, 'lens', flat('lens', (1, 1, 1), 0.3)), take(body, tail, 'tail', flat('tail', (0.6, 0.02, 0.01), 0.4))]
    pane = parts[0].data.materials[0]
    left = take(body, [f for f in glass['side'] if f.calc_center_median().x > 0], 'door-glass', pane, HINGE)
    right = take(body, [f for f in glass['side'] if f.calc_center_median().x < 0], 'side-glass', pane)
    bmesh.ops.delete(bm, geom=list(panes | set(lens) | set(tail)), context='FACES')
    headlights(BVHTree.FromBMesh(bm), parts[1])
    rear = back_window(bm, pane)
    door_faces = cut_door(bm)
    bm.faces.index_update()
    picked = [f.index for f in door_faces]
    bm.to_mesh(body.data)

    class Index:
        def __init__(self, index):
            self.index = index
    # A fülke lemezei külön anyagot kapnak: a játék csak ezek belső oldalát sötétíti el.
    shell = paint.copy()
    shell.name = 'shell'
    door = take(body, [Index(i) for i in picked], 'door', shell, HINGE)
    bmesh.ops.delete(bm, geom=door_faces, context='FACES')
    for f in bm.faces:
        c = f.calc_center_median()
        if -0.75 < c.y < 0.6 and c.z > 0.4 and abs(c.x) < 0.93:
            f.material_index = 1
    body.data.materials.append(shell)
    bm.to_mesh(body.data)
    bm.free()
    # Az ajtó belső kárpitja: ugyanaz a lap sötéten, beljebb.
    lining = door.copy()
    lining.data = door.data.copy()
    lining.name = lining.data.name = 'door-lining'
    bpy.context.scene.collection.objects.link(lining)
    bm = bmesh.new()
    bm.from_mesh(lining.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().x > 0.03], context='FACES')
    bmesh.ops.transform(bm, matrix=Matrix.Translation((-0.045, 0.5, 1)) @ Matrix.Diagonal((1, 0.95, 0.97, 1)) @ Matrix.Translation((0, -0.5, -1)), verts=bm.verts)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(lining.data)
    bm.free()
    made = cabin()
    lining.data.materials.clear()
    lining.data.materials.append(made[0].data.materials[0])
    project(parts[0], 0)
    for o in (left, right, rear):
        project(o, 1)
    for child in (left, lining):
        child.parent = door
        child.location = (0, 0, 0)

    if shots:
        preview(shots, door)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=f'{FOLDER}/prepared.gltf', export_format='GLTF_SEPARATE', export_image_format='AUTO', use_selection=False)
    print(f'snow_plow: {sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)} háromszög')


def preview(folder, door):
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('w')
    scene.world.use_nodes = True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.6, 0.65, 0.75, 1)
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x, scene.render.resolution_y = 960, 640
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    scene.collection.objects.link(cam)
    scene.camera = cam
    for name, at, to, angle in (('p-elol', (2.2, -5.2, 1.7), (0, -0.4, 1.1), 0), ('p-ajto', (4.2, -1.2, 1.7), (0.5, 0, 1), -62), ('p-oldal', (5, 0, 1.2), (0, 0, 1.1), 0), ('p-hatul', (3, 5, 2), (0, 0, 1), 0)):
        door.rotation_euler.z = math.radians(angle)
        cam.location = at
        cam.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        cam.data.lens = 40
        scene.render.filepath = f'{folder}/{name}.png'
        bpy.ops.render.render(write_still=True)
    door.rotation_euler.z = 0
    bpy.data.objects.remove(cam)


args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
main(args[args.index('--preview') + 1] if '--preview' in args else None)
