"""Felületi textúrák előállítása: szín, normál (OpenGL) és érdesség, varratmentesen.

Használat: python tools/generate_textures.py   (numpy és Pillow kell hozzá)
Kimenet:   public/textures/<név>_{color,normal,rough}.webp
Saját készítés, a képek szabadon cserélhetők azonos nevű fájlokra (például ambientCG, CC0).
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'public' / 'textures'
N = 1024
rng = np.random.default_rng(1986)
Y, X = np.mgrid[0:N, 0:N] / N


def noise(fx, fy=None, octaves=5, gain=0.5):
    """Ismétlődő zaj, 0..1. `fx`, `fy`: hullámok száma a kép szélességén."""
    fy = fy or fx
    out, amp, total = np.zeros((N, N)), 1.0, 0.0
    for _ in range(octaves):
        if max(fx, fy) > N // 2:
            break
        g = rng.random((fy, fx))
        x, y = X * fx, Y * fy
        x0, y0 = x.astype(int), y.astype(int)
        tx, ty = x - x0, y - y0
        tx, ty = tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)
        a, b = g[y0 % fy, x0 % fx], g[y0 % fy, (x0 + 1) % fx]
        c, d = g[(y0 + 1) % fy, x0 % fx], g[(y0 + 1) % fy, (x0 + 1) % fx]
        out += amp * ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty)
        total += amp
        amp *= gain
        fx, fy = fx * 2, fy * 2
    out /= total
    return (out - out.min()) / (out.max() - out.min())


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]


def save(name, color, height, rough, depth, size=N):
    """`height` 0..1, `depth`: a domborzat erőssége, `size`: a kész kép mérete."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * depth
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * depth
    n = np.dstack([-dx, dy, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    images = {'color': color, 'normal': n * 0.5 + 0.5, 'rough': np.repeat(np.clip(rough, 0, 1)[..., None], 3, 2)}
    for kind, data in images.items():
        image = Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8))
        if size != N:
            image = image.resize((size, size), Image.LANCZOS)
        image.save(OUT / f'{name}_{kind}.webp', quality=88, method=6)
    print(name)


def boards(count, joints, dark, light, gap, grain=1.0):
    """Deszkák az X tengely mentén: szín, magasság, hézag."""
    row = (Y * count).astype(int)
    v = Y * count - row
    shift = rng.random(count)[row]
    tone = rng.random((count, joints))
    u = (X + shift) % 1 * joints
    col = u.astype(int) % joints
    edge = np.minimum(np.minimum(v, 1 - v) / count, np.minimum(u % 1, 1 - u % 1) / joints)
    seam = 1 - smooth(gap * 0.4, gap, edge)
    fibre = noise(4, 128, 4, 0.6)
    fibre = np.take_along_axis(fibre, ((np.arange(N)[None, :] + (rng.random(count)[row] * N).astype(int)) % N), 1)
    rings = 0.5 + 0.5 * np.sin((fibre * 5 + v * 3 + noise(3, 12, 3) * 4) * 2 * np.pi)
    t = np.clip(0.2 + 0.35 * tone[row, col] + grain * (0.3 * fibre + 0.15 * rings), 0, 1)
    return mix(dark, light, t), fibre * 0.35 + rings * 0.1 + 0.55, seam


def floor():
    color, height, seam = boards(12, 2, (0.13, 0.075, 0.04), (0.40, 0.25, 0.14), 0.0022)
    wear = smooth(0.45, 0.8, noise(3, octaves=5))
    color = mix(color, color * 0.75 + 0.09, wear * 0.7)
    color = mix(color, (0.03, 0.018, 0.01), seam)
    save('floor', color, height * 0.25 * (1 - seam) + 0.1 * (1 - seam), 0.5 + 0.25 * wear + 0.1 * noise(32) + 0.3 * seam, 3.5)


def plaster():
    big, fine = noise(4, octaves=6), noise(64, octaves=4, gain=0.7)
    stain = smooth(0.55, 0.9, noise(3, octaves=6))
    crack = np.abs(noise(5, octaves=6, gain=0.55) - 0.5)
    crack = (1 - smooth(0.0, 0.004, crack)) * smooth(0.55, 0.75, noise(4, octaves=3))
    color = mix((0.70, 0.645, 0.54), (0.80, 0.755, 0.66), big)
    color = mix(color, (0.58, 0.50, 0.38), stain * 0.45)
    color = mix(color, (0.33, 0.28, 0.21), crack * 0.6)
    save('plaster', color * (0.96 + 0.06 * fine[..., None]), big * 0.5 + fine * 0.16 - crack * 0.12, 0.86 + 0.1 * fine, 5)


def tile():
    n = 8
    u, v = X * n % 1, Y * n % 1
    col, row = (X * n).astype(int), (Y * n).astype(int)
    edge = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
    grout = 1 - smooth(0.012, 0.03, edge)
    tone = rng.random((n, n))[row, col]
    checker = ((col + row) % 2).astype(float)
    dirt = noise(5, octaves=6)
    color = mix((0.56, 0.50, 0.41), (0.27, 0.105, 0.07), checker) * (0.86 + 0.2 * tone[..., None])
    color = mix(color, color * 0.62, smooth(0.5, 0.95, dirt) * 0.8)
    color = mix(color, (0.17, 0.15, 0.13), grout)
    save('tile', color, smooth(0.01, 0.06, edge) * 0.5 + noise(24) * 0.05, 0.32 + 0.3 * dirt + 0.4 * grout, 5)


def walltile():
    """Világos, kézi készítésű falicsempe: egyenetlen szélek, mázrepedés, lepattant sarkok, foltos fuga."""
    n = 8
    u, v = X * n % 1, Y * n % 1
    col, row = (X * n).astype(int), (Y * n).astype(int)
    pick = lambda: rng.random((n, n))[row, col]
    tone, warm, old, tilt_x, tilt_y = pick(), pick(), pick(), pick() - 0.5, pick() - 0.5
    fine, dirt, cloud = noise(40, octaves=4), noise(4, octaves=6), noise(14, octaves=4)
    edge = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) + (noise(36, octaves=3) - 0.5) * 0.022
    grout = 1 - smooth(0.011, 0.024, edge)
    chip = smooth(0.82, 0.86, noise(22, octaves=4) + 0.22 * (1 - smooth(0.0, 0.10, edge)) - 0.12 * (old < 0.6)) * (edge < 0.16) * (1 - grout)
    craze = (1 - smooth(0.0, 0.012, np.abs(noise(26, octaves=2) - 0.5))) * smooth(0.62, 0.7, old)
    color = mix((0.76, 0.715, 0.61), (0.88, 0.85, 0.765), np.clip(tone * 0.75 + cloud * 0.35, 0, 1))
    color = mix(color, (0.74, 0.755, 0.66), (warm > 0.86) * 0.25)
    color = mix(color, (0.80, 0.68, 0.50), (warm < 0.12) * 0.5)
    color = mix(color, color * 0.86, 1 - smooth(0.03, 0.12, edge))
    color = mix(color, (0.45, 0.37, 0.27), craze * 0.45)
    color = mix(color, (0.60, 0.40, 0.27), chip * 0.9)
    color = mix(color, color * 0.72, smooth(0.6, 0.95, dirt) * 0.6)
    color = mix(color, mix((0.66, 0.61, 0.52), (0.46, 0.40, 0.31), smooth(0.35, 0.8, dirt)), grout)
    height = smooth(0.015, 0.075, edge) * 0.55 + (u * tilt_x + v * tilt_y) * 0.35 * (1 - grout) + cloud * 0.10 - chip * 0.22
    save('walltile', color, height, 0.20 + 0.16 * dirt + 0.08 * fine + 0.55 * np.maximum(grout, chip), 5)


def snow():
    drift, fine = noise(3, octaves=5), noise(96, octaves=3, gain=0.8)
    color = mix((0.66, 0.71, 0.80), (0.86, 0.89, 0.94), np.clip(drift * 0.7 + fine * 0.35, 0, 1))
    save('snow', color, drift * 1.6 + fine * 0.14, 0.72 + 0.2 * fine, 6)


def wood():
    """Festett ajtófa: álló deszkák, a kopott éleknél kilátszik a fa."""
    base, height, seam = boards(5, 1, (0.20, 0.12, 0.065), (0.42, 0.28, 0.16), 0.004)
    paint = mix((0.40, 0.42, 0.36), (0.50, 0.51, 0.44), noise(4, octaves=4))
    chip = smooth(0.72, 0.77, noise(10, 26, 5, 0.6) + seam * 0.18)
    color = mix(paint * (0.9 + 0.12 * height[..., None]), base, chip)
    color = mix(color, (0.06, 0.045, 0.03), seam * 0.8)
    relief = height * 0.2 + (1 - chip) * 0.12 + (1 - seam) * 0.3
    # A deszkák állnak: a képet elforgatjuk.
    save('wood', np.rot90(color), np.rot90(relief), np.rot90(0.55 + 0.25 * chip), 4)


def brick():
    """Kötésben rakott, kormos-mohás tégla: 4 tégla széles, 12 sor magas."""
    cols, rows = 4, 12
    row = (Y * rows).astype(int)
    u = (X * cols + 0.5 * (row % 2)) % cols
    col = u.astype(int)
    wobble = (noise(24, octaves=3) - 0.5) * 0.004
    edge = np.minimum(np.minimum(u % 1, 1 - u % 1) / cols, np.minimum(Y * rows % 1, 1 - Y * rows % 1) / rows) + wobble
    mortar = 1 - smooth(0.004, 0.0085, edge)
    tone, fine, dirt = rng.random((rows, cols))[row, col], noise(80, octaves=3, gain=0.7), noise(4, octaves=6)
    color = mix((0.36, 0.145, 0.095), (0.62, 0.29, 0.19), np.clip(tone * 0.8 + fine * 0.25, 0, 1))
    color = mix(color, (0.17, 0.10, 0.08), smooth(0.5, 0.9, dirt) * 0.6)
    color = mix(color, (0.50, 0.46, 0.41), mortar)
    save('brick', color, smooth(0.002, 0.014, edge) * 0.6 + fine * 0.08 + tone * 0.05, 0.85 + 0.12 * fine, 6)


def rug():
    """Szőtt rongyszőnyeg: keresztcsíkok, a két végén rojt helyett sötét szegély. Egyszer fér ki a szőnyegre."""
    palette = np.array([(0.42, 0.14, 0.11), (0.56, 0.44, 0.29), (0.23, 0.20, 0.17), (0.34, 0.25, 0.15), (0.24, 0.29, 0.25), (0.60, 0.50, 0.36)])
    stripes = 56
    order = rng.integers(0, len(palette), stripes)
    order[:4] = order[-4:] = 2
    line = np.clip(Y * stripes + (noise(6, 40, 3) - 0.5) * 0.35, 0, stripes - 1e-3)
    color = palette[order[line.astype(int)]]
    warp, weft = 0.5 + 0.5 * np.sin(X * 2 * np.pi * 150), 0.5 + 0.5 * np.sin(Y * 2 * np.pi * 224)
    fibre, wear = noise(200, octaves=2), smooth(0.45, 0.9, noise(3, octaves=5))
    color = color * (0.72 + 0.2 * weft + 0.16 * fibre)[..., None]
    color = mix(color, color * 0.6 + 0.12, wear * 0.5)
    save('rug', color, weft * 0.4 + warp * weft * 0.3 + fibre * 0.2, 0.95 * np.ones((N, N)), 3)


def bark():
    """Barázdált fakéreg: függőleges, egymásba futó bordák."""
    warp = (noise(5, 3, 4) - 0.5) * 0.22
    ridge = np.zeros((N, N))
    for count, weight in ((9, 0.6), (17, 0.4)):
        ridge += weight * np.abs(np.sin(np.pi * count * (X + warp)))
    crack = 1 - smooth(0.12, 0.5, ridge + 0.35 * (noise(12, 5, 5) - 0.5))
    fine = noise(90, 30, 3, 0.7)
    color = mix((0.27, 0.235, 0.20), (0.44, 0.40, 0.35), np.clip(ridge * 0.7 + fine * 0.4, 0, 1))
    color = mix(color, (0.075, 0.06, 0.05), crack * 0.85)
    color = mix(color, (0.33, 0.37, 0.27), 0.35 * smooth(0.62, 0.8, noise(6, octaves=4)))
    save('bark', color, ridge * 0.7 * (1 - crack * 0.6) + fine * 0.15, 0.88 + 0.1 * fine, 7)


def needles():
    """Egy fenyőág felülnézetben, átlátszó háttérrel: balról jobbra nő."""
    from PIL import ImageDraw
    size, up = 512, 3
    image = Image.new('RGBA', (size * up, size * up), (18, 30, 20, 0))
    draw, s = ImageDraw.Draw(image), size * up

    def twig(x, y, angle, length, width):
        ex, ey = x + np.cos(angle) * length, y + np.sin(angle) * length
        steps = int(length / s * 260)
        for i in range(steps):
            t = i / steps
            px, py = x + (ex - x) * t, y + (ey - y) * t
            size_n = s * 0.034 * (1 - 0.55 * t) * rng.uniform(0.7, 1.15)
            for side in (-1, 1):
                a = angle + side * rng.uniform(0.5, 1.05)
                g = rng.uniform(0.65, 1.25)
                draw.line((px, py, px + np.cos(a) * size_n, py + np.sin(a) * size_n), fill=(int(30 * g), int(56 * g), int(36 * g), 255), width=up * 2)
        draw.line((x, y, ex, ey), fill=(58, 42, 30, 255), width=width)

    middle = s / 2
    for i in range(17):
        t = 0.05 + 0.86 * i / 17
        reach = s * 0.47 * (1 - t) ** 0.75 * (0.55 + 0.45 * min(1, t * 5))
        for side in (-1, 1):
            twig(t * s, middle, side * rng.uniform(0.75, 1.0), reach * rng.uniform(0.85, 1.1), up * 3)
    twig(0, middle, 0, s * 0.97, up * 6)
    small = image.resize((size, size), Image.LANCZOS)
    # Az átlátszó képpontok színe is zöld, hogy a szélük ne sötétedjen.
    data = np.array(small)
    data[data[..., 3] < 8, :3] = (30, 50, 34)
    Image.fromarray(data).save(OUT / 'needles.webp', quality=90, method=6, exact=True)
    print('needles')


def frost():
    """Jégvirág egy ablaktáblára: a szélektől befelé nőnek a tűk, alul megült hó, középen tiszta üveg."""
    n = N // 2
    pick = lambda a: a[::2, ::2]
    y, x = np.mgrid[0:n, 0:n] / n
    # Ágak: a szélekről induló, elágazó vonalak.
    ferns = np.zeros((n, n))
    def grow(px, py, angle, length, width, depth):
        steps = max(2, int(length * n))
        for i in range(steps):
            px, py = px + np.cos(angle) / n, py + np.sin(angle) / n
            angle += rng.normal(0, 0.012)
            ix, iy = int(px * n), int(py * n)
            if not (0 <= ix < n and 0 <= iy < n):
                return
            fade = 1 - i / steps
            ferns[iy, ix] = max(ferns[iy, ix], width * (0.35 + 0.65 * fade))
            if depth and i % (7 if depth == 2 else 5) == 0:
                for s in (-1, 1):
                    grow(px, py, angle + s * 1.05, length * (0.30 if depth == 2 else 0.24) * fade, width * 0.75, depth - 1)
    for _ in range(46):
        side, at = rng.integers(0, 4), rng.random()
        start = [(at, 0.0, np.pi / 2), (at, 0.999, -np.pi / 2), (0.0, at, 0.0), (0.999, at, np.pi)][side]
        grow(*start[:2], start[2] + rng.normal(0, 0.45), rng.uniform(0.10, 0.30) * (1.25 if side == 1 else 1), 1.0, 2)
    soft = ferns.copy()
    for _ in range(2):
        soft = (soft + np.roll(soft, 1, 0) + np.roll(soft, -1, 0) + np.roll(soft, 1, 1) + np.roll(soft, -1, 1)) / 5
    big, fine = pick(noise(6, octaves=5)), pick(noise(90, octaves=2))
    # A kép alja (y = 1) az üveg alja.
    corner = np.minimum(np.minimum(x, 1 - x), np.minimum(y, (1 - y) * 0.7)) + (big - 0.5) * 0.13
    haze = 1 - smooth(-0.02, 0.17, corner)
    drift = 1 - smooth(0.0, 0.03, (1 - y) - 0.035 - 0.07 * (np.abs(x - 0.5) * 2) ** 3 - (big - 0.5) * 0.05)
    alpha = np.clip(haze * (0.45 + 0.4 * fine) + np.maximum(ferns * 0.35, soft * 1.8) + 0.03 * big, 0, 0.92)
    alpha = np.maximum(alpha, drift)
    shade = 0.80 + 0.12 * fine + 0.08 * drift
    image = np.dstack([shade * 0.93, shade * 0.97, shade, alpha])
    Image.fromarray((np.clip(image, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / 'frost.webp', quality=88, method=6)
    print('frost')


def footprint():
    """Bordázott csizmanyom a hóban, feltúrt peremmel. Balra a jobb láb, jobbra a bal: annak a sarkából hiányzik egy darab."""
    wobble = noise(16, octaves=3)[::4, ::4] * 0.03
    pair = [boot(wobble, False)[:2], boot(wobble, True)[:2]]
    for i, kind in enumerate(('color', 'normal')):
        data = np.concatenate([p[i] for p in pair], axis=1)
        Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / f'footprint_{kind}.webp', quality=92, method=6)
    print('footprint')


def footprint_coal():
    """Ugyanaz a csizma szénporral a padlón: a bordák és a talp széle hagy sűrű nyomot, köztük ritkább a por."""
    wobble = noise(16, octaves=3)[::4, ::4] * 0.03
    grain = noise(64, octaves=3)[::4, ::4]
    sides = []
    for left in (False, True):
        _, _, d, inside, ribs = boot(wobble, left)
        edge = np.exp(-((d - 0.035) / 0.03) ** 2)
        dust = inside * (0.66 + 0.34 * np.maximum(ribs, edge)) * (0.84 + 0.3 * smooth(0.3, 0.6, grain))
        halo = 0.16 * smooth(-0.13, 0.02, d) * smooth(0.35, 0.65, grain)
        sides.append(np.maximum(dust, halo))
    alpha = np.concatenate(sides, axis=1)
    # A szín az anyagé: itt csak a por sűrűsége számít.
    data = np.dstack([np.ones_like(alpha)] * 3 + [alpha])
    Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / 'footprint_coal.webp', quality=92, method=6)
    print('footprint_coal')


def boot(wobble, left):
    n = 256
    y, x = np.mgrid[0:n, 0:n] / n
    # A kép teteje a cipő orra. A valós méret: szélesség × 1,6 és hossz × 1,25.
    u, v = (x - 0.5) * 1.6, (y - 0.5) * 1.25
    half = 0.40 + 0.10 * smooth(0.1, -0.25, v) - 0.13 * np.exp(-((v - 0.08) / 0.12) ** 2)
    end = np.sqrt(np.clip(1 - (np.abs(v) / 0.5) ** 4, 0, 1))
    d = half * end - np.abs(u) - 1.5 * np.clip(np.abs(v) - 0.49, 0, 1)  # pozitív a talpon belül
    if left:
        # Csorba a bal sarok külső felén: ott a hó magasan marad, éles, szabálytalan széllel.
        d = np.minimum(d, 1.2 * np.maximum(u + 0.13 + 0.25 * (v - 0.385), np.abs(v - 0.385) - 0.065))
    inside = smooth(-0.02, 0.07, d + wobble - 0.015)
    rim = np.exp(-((d + 0.05) / 0.045) ** 2)
    ribs = 0.5 + 0.5 * np.sin(v * 2 * np.pi * 13)
    ribs *= smooth(0.03, 0.1, d) * (1 - np.exp(-((v - 0.10) / 0.05) ** 2))
    height = -inside + 0.35 * rim + 0.22 * ribs
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 5
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 5
    normal = np.dstack([-dx, dy, np.ones_like(dx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    shade = np.clip(0.80 - 0.42 * inside + 0.16 * ribs + 0.12 * rim, 0, 1)
    alpha = np.clip(inside + rim * 0.6, 0, 1) * smooth(0, 0.06, np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)))
    return np.dstack([shade * 0.86, shade * 0.92, shade, alpha]), normal * 0.5 + 0.5, d, inside, ribs


def footprint_dani():
    """Dani városi téli cipője: karcsúbb, a talp és a sarok külön mélyed be, elöl nyílhegyes, hátul kockás minta."""
    n = 256
    y, x = np.mgrid[0:n, 0:n] / n
    u, v = (x - 0.5) * 1.6, (y - 0.5) * 1.25
    wobble = noise(16, octaves=3)[::4, ::4] * 0.03 - 0.015
    # Két külön folt: elöl a talp, hátul a sarok, köztük a boltív alig ér a hóhoz.
    front = 0.40 * (1 - np.sqrt((u / 0.41) ** 2 + ((v + 0.19) / 0.31) ** 2))
    heel = 0.30 * (1 - ((np.abs(u) / 0.30) ** 3 + (np.abs(v - 0.345) / 0.155) ** 3) ** (1 / 3))
    waist = np.minimum(0.17 - np.abs(u), 0.22 - np.abs(v - 0.14))
    d = np.maximum(front, heel)
    deep = smooth(-0.01, 0.05, d + wobble)
    faint = 0.35 * smooth(0, 0.08, waist + wobble)
    inside = np.maximum(deep, faint)
    rim = np.exp(-((d + 0.035) / 0.035) ** 2) * (1 - faint)
    chevrons = smooth(-0.1, 0.5, np.sin((v + 0.55 * np.abs(u)) * 2 * np.pi * 9)) * (v < 0.14)
    blocks = smooth(-0.1, 0.4, np.minimum(np.sin(u * 2 * np.pi * 5 + np.pi / 2), np.sin(v * 2 * np.pi * 9))) * (v >= 0.14)
    tread = (chevrons + blocks) * smooth(0.03, 0.07, d)
    height = -inside + 0.35 * rim + 0.4 * tread
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 5
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 5
    normal = np.dstack([-dx, dy, np.ones_like(dx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    shade = np.clip(0.80 - 0.42 * inside + 0.26 * tread + 0.12 * rim, 0, 1)
    alpha = np.clip(inside + rim * 0.6, 0, 1) * smooth(0, 0.06, np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)))
    color = np.dstack([shade * 0.86, shade * 0.92, shade, alpha])
    for kind, data in (('color', color), ('normal', normal * 0.5 + 0.5)):
        Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / f'footprint_dani_{kind}.webp', quality=92, method=6)
    print('footprint_dani')


def footprint_gabor():
    """Gábor városi félcipője: keskeny, hegyes orrú, sima talp és külön, szögletes sarok."""
    n = 256
    y, x = np.mgrid[0:n, 0:n] / n
    u, v = (x - 0.5) * 1.6, (y - 0.5) * 1.25
    wobble = noise(16, octaves=3)[::4, ::4] * 0.03 - 0.015
    # Elöl a talp csúcsban végződik, a boltív alatt elkeskenyedik.
    half = 0.40 * np.sqrt(np.clip(1 - np.clip((-0.2 - v) / 0.3, 0, 1) ** 2, 0, 1)) - 0.19 * smooth(-0.12, 0.12, v)
    front = np.minimum(half - np.abs(u), np.minimum(v + 0.5, 0.15 - v))
    heel = np.minimum(0.29 - np.abs(u) - 0.5 * np.clip(v - 0.40, 0, 1), np.minimum(v - 0.23, 0.5 - v - 0.6 * u * u))
    d = np.maximum(front, heel)
    deep = np.maximum(0.8 * smooth(-0.01, 0.05, front + wobble), smooth(-0.01, 0.04, heel + wobble))
    faint = 0.3 * smooth(0, 0.08, np.minimum(0.15 - np.abs(u), 0.2 - np.abs(v - 0.18)) + wobble)
    inside = np.maximum(deep, faint)
    rim = np.exp(-((d + 0.035) / 0.035) ** 2) * (1 - faint)
    height = -inside + 0.35 * rim
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 5
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 5
    normal = np.dstack([-dx, dy, np.ones_like(dx)])
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    shade = np.clip(0.80 - 0.42 * inside + 0.12 * rim, 0, 1)
    alpha = np.clip(inside + rim * 0.6, 0, 1) * smooth(0, 0.06, np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)))
    color = np.dstack([shade * 0.86, shade * 0.92, shade, alpha])
    for kind, data in (('color', color), ('normal', normal * 0.5 + 0.5)):
        Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / f'footprint_gabor_{kind}.webp', quality=92, method=6)
    print('footprint_gabor')


def rock():
    """Vágott kőzet a táróban: réteges homokkő, éles törésekkel, vájatnyomokkal."""
    bend = 0.05 * noise(3, octaves=3)
    strata = noise(3, 26, 4)
    cells = np.abs(noise(9, 14, 3) - 0.5) * 2
    cracks = (1 - smooth(0.0, 0.03, cells + 0.02 * noise(40, octaves=2))) * smooth(0.45, 0.7, noise(5, octaves=3))
    chips = np.floor(noise(12, 18, 3) * 7 + bend * 20) / 7
    grain = noise(128, octaves=3, gain=0.7)
    height = np.clip(0.45 * chips + 0.3 * strata + 0.14 * grain + 0.2 * noise(5, octaves=4) - 0.4 * cracks, 0, 1)
    tone = 0.55 * strata + 0.45 * noise(6, octaves=5)
    color = mix((0.17, 0.155, 0.14), (0.40, 0.365, 0.325), tone)
    color = mix(color, (0.30, 0.20, 0.12), smooth(0.62, 0.85, noise(4, octaves=5)) * 0.55)
    color *= (0.72 + 0.4 * height + 0.2 * (grain - 0.5))[..., None]
    save('rock', color * (1 - 0.35 * cracks)[..., None], height, 0.78 + 0.18 * grain - 0.12 * smooth(0.6, 0.8, noise(4)), 26)


def mud():
    """Agyagos járatfenék: tömör, nyirkos, kavicsos."""
    lumps, fine, wet = noise(10, octaves=5), noise(110, octaves=3, gain=0.65), noise(4, octaves=4)
    stones = smooth(0.80, 0.87, noise(60, octaves=2))
    height = np.clip(0.6 * lumps + 0.16 * fine + 0.4 * stones, 0, 1)
    color = mix((0.125, 0.095, 0.07), (0.30, 0.24, 0.18), 0.5 * lumps + 0.5 * fine)
    color = mix(color, (0.33, 0.31, 0.28), stones * 0.7) * (0.75 + 0.35 * wet)[..., None]
    save('mud', color, height, 0.5 + 0.35 * wet + 0.12 * fine, 16)


def footprint_antal():
    """Papa csizmája a sárban: éles perem, sűrű, keresztben futó bordák."""
    mud_print('footprint_antal', 0.02, 11, 0)


def footprint_mud():
    """A másik ember nyoma: a sár visszafolyt, a szélei elmosódtak, minta nem látszik benne."""
    mud_print('footprint_mud', 0.13, 0, 9)


def mud_print(name, wobble, bars, blur):
    from PIL import ImageFilter
    n, rough, grain, pair = 256, noise(9, octaves=4)[::4, ::4], noise(64, octaves=3)[::4, ::4], []
    y, x = np.mgrid[0:n, 0:n] / n
    for left in (False, True):
        u, v = (x - 0.5) * 1.6 * (-1 if left else 1), (y - 0.5) * 1.25
        half = 0.37 + 0.09 * smooth(0.1, -0.28, v) - 0.12 * np.exp(-((v - 0.1) / 0.13) ** 2)
        d = half * np.sqrt(np.clip(1 - (np.abs(v) / 0.5) ** 4, 0, 1)) - np.abs(u + 0.05 * np.sin(v * 3)) + wobble * (rough - 0.5) * 2
        inside, rim = smooth(-0.02, 0.05, d), np.exp(-((d + 0.05) / 0.045) ** 2)
        tread = np.zeros_like(d)
        if bars:
            tread = smooth(0.25, 0.6, 0.5 + 0.5 * np.sin(v * 2 * np.pi * bars)) * smooth(0.03, 0.09, d) * smooth(0.02, 0.05, np.abs(u))
            # A sarok külön áll.
            tread *= 1 - np.exp(-((v - 0.17) / 0.028) ** 2)
        height = -inside + 0.45 * rim * (0.6 + 0.8 * grain) + 0.4 * tread + 0.12 * (grain - 0.5)
        if blur:
            soft = Image.fromarray((np.clip(height * 0.4 + 0.5, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
            height = (np.asarray(soft) / 255.0 - 0.5) / 0.4
        dx, dy = [(np.roll(height, -1, a) - np.roll(height, 1, a)) * (7 if bars else 9) for a in (1, 0)]
        normal = np.dstack([-dx, dy, np.ones_like(dx)])
        normal /= np.linalg.norm(normal, axis=2, keepdims=True)
        shade = np.clip(0.21 + 0.11 * height + 0.05 * (grain - 0.5), 0.03, 1)
        edge = smooth(0, 0.08, np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y)))
        alpha = np.clip(np.maximum(-height, 0) * 1.5 + rim * 0.75 + inside * (0.9 if bars else 0.45), 0, 1 if bars else 0.8) * edge
        pair.append((np.dstack([shade, shade * 0.8, shade * 0.62, alpha]), normal * 0.5 + 0.5))
    for i, kind in enumerate(('color', 'normal')):
        data = np.concatenate([p[i] for p in pair], axis=1)
        Image.fromarray((np.clip(data, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT / f'{name}_{kind}.webp', quality=92, method=6)
    print(name)


def dots(count, low, high):
    """Szétszórt kerek foltok (szúlyukak, szegek), 0..1; varratmentes."""
    out = np.zeros((N, N))
    for _ in range(count):
        cx, cy, r = rng.random(), rng.random(), rng.uniform(low, high)
        dx, dy = np.abs(X - cx), np.abs(Y - cy)
        d = np.hypot(np.minimum(dx, 1 - dx), np.minimum(dy, 1 - dy))
        out = np.maximum(out, 1 - smooth(r * 0.6, r, d))
    return out


def checks(rows, width, share):
    """Száradási repedések az X tengely mentén: hosszúak, vékonyak, helyenként elhalnak."""
    line = np.abs(noise(3, rows, 3, 0.45) - 0.5)
    return (1 - smooth(width * 0.3, width, line)) * smooth(1 - share, 1.12 - share, noise(5, rows // 3, 3))


def timber():
    """Százéves, bárdolt gerenda: szürkésre száradt, repedezett, szúrágta fa, füsttől sötét foltokkal."""
    fibre, fine, broad = noise(3, 90, 5, 0.65), noise(6, 256, 2, 0.6), noise(2, 7, 4)
    rings = 0.5 + 0.5 * np.sin((noise(2, 9, 3) * 7 + fibre * 0.8) * 2 * np.pi)
    crack = np.maximum(checks(26, 0.020, 0.52), 0.75 * checks(60, 0.022, 0.42))
    holes = dots(150, 0.0012, 0.0024)
    hewn = noise(11, 3, 2)
    t = np.clip(0.10 + 0.55 * fibre + 0.22 * rings + 0.2 * (fine - 0.5) + 0.2 * (broad - 0.5), 0, 1)
    color = mix((0.17, 0.12, 0.085), (0.56, 0.46, 0.36), t)
    grey = color.mean(2, keepdims=True) * np.array([1.07, 1.02, 0.95])
    color = color + (grey - color) * (0.25 + 0.6 * smooth(0.35, 0.8, noise(3, 10, 4)))[..., None]
    color = mix(color, (0.10, 0.07, 0.05), smooth(0.62, 0.92, noise(3, 5, 5)) * 0.65)
    color = mix(color, (0.035, 0.026, 0.02), np.clip(crack * 0.92 + holes * 0.9, 0, 1))
    height = 0.45 * fibre + 0.08 * rings + 0.08 * fine + 0.35 * hewn - 0.55 * crack - 0.4 * holes
    save('timber', color, height, 0.84 + 0.14 * fine, 5)


def planks():
    """Durva padlásdeszka: tizenkét szál két méteren, szöggel, vízfolttal, rozsdafolyással."""
    base, height, seam = boards(12, 1, (0.15, 0.11, 0.08), (0.47, 0.39, 0.31), 0.0022)
    row, v = (Y * 12).astype(int), Y * 12 % 1
    crack = checks(70, 0.02, 0.45)
    grey = base.mean(2, keepdims=True) * np.array([1.06, 1.02, 0.95])
    color = base + (grey - base) * (0.35 + 0.5 * noise(4, 24, 4))[..., None]
    stain = noise(4, octaves=5)
    ring = np.exp(-((stain - 0.62) / 0.018) ** 2)
    color = color * (1 - 0.35 * smooth(0.6, 0.72, stain) - 0.22 * ring)[..., None]
    nails, rust = np.zeros((N, N)), np.zeros((N, N))
    for at in (0.21, 0.71):
        jog = rng.uniform(-0.004, 0.004, 12)[row]
        for across in (0.24, 0.76):
            dx, dy = X - at - jog, (v - across) / 12
            nails = np.maximum(nails, 1 - smooth(0.0018, 0.003, np.hypot(dx, dy)))
            rust = np.maximum(rust, np.exp(-(np.abs(dx) / 0.016) - (dy / 0.0035) ** 2))
    color = mix(color, (0.17, 0.075, 0.035), rust * 0.6)
    color = mix(color, (0.05, 0.043, 0.038), nails)
    color = mix(color, (0.03, 0.023, 0.018), np.clip(seam * 0.95 + crack * 0.8, 0, 1))
    save('planks', color, height * 0.35 + 0.3 * (1 - seam) - 0.3 * crack + 0.12 * nails, 0.82 + 0.14 * noise(40), 4.5)


def linen():
    """Megsárgult vászonlepel: szövés, gyűrődés, beázásfoltok. Világos, a színét a tárgy adja."""
    n = 128
    warp, weft = np.abs(np.sin(np.pi * n * X)), np.abs(np.sin(np.pi * n * Y))
    over = ((X * n).astype(int) + (Y * n).astype(int)) % 2
    weave = np.where(over, warp, weft) * (0.75 + 0.5 * noise(8, 128, 2) * noise(128, 8, 2))
    fold, stain = noise(4, 3, 4), noise(3, octaves=6)
    color = np.ones((N, N, 3)) * (0.66 + 0.2 * weave + 0.12 * (fold - 0.5))[..., None]
    color = mix(color, color * np.array([0.84, 0.71, 0.5]), smooth(0.55, 0.9, stain) * 0.75)
    color = mix(color, color * np.array([0.6, 0.5, 0.38]), np.exp(-((stain - 0.6) / 0.02) ** 2) * 0.25)
    color = mix(color, color * 0.5, smooth(0.68, 0.95, noise(12, octaves=5)) * 0.5)
    save('linen', color, 0.22 * weave + 0.8 * fold, 0.93 + 0.06 * weave, 3.5, 512)


def iron():
    """Rozsdás vasalás: sötét, gödrös vas, a foltokban vörösbarna rozsdával."""
    pits, rust = noise(48, octaves=4, gain=0.7), smooth(0.40, 0.66, noise(7, octaves=6, gain=0.6))
    color = mix((0.27, 0.26, 0.25), (0.42, 0.41, 0.39), noise(20, octaves=4))
    color = mix(color, mix((0.20, 0.10, 0.055), (0.42, 0.23, 0.12), noise(40, octaves=4)), rust * 0.8)
    save('iron', color, 0.4 * pits + 0.25 * rust * noise(90, octaves=2), 0.45 + 0.45 * rust + 0.1 * pits, 5, 512)


def card():
    """Régi karton és papír: hullámos szerkezet, gyűrődés, vízfolt. Világos, a színét a tárgy adja."""
    flute, crease, stain = 0.5 + 0.5 * np.sin(2 * np.pi * 90 * X), np.abs(noise(4, octaves=3) - 0.5), noise(3, octaves=6)
    fold = 1 - smooth(0.0, 0.014, crease)
    color = np.ones((N, N, 3)) * (0.74 + 0.04 * flute + 0.16 * (noise(60, octaves=4) - 0.5))[..., None]
    color = mix(color, color * np.array([0.72, 0.62, 0.48]), smooth(0.58, 0.9, stain) * 0.6)
    color = mix(color, color * 0.55, np.exp(-((stain - 0.58) / 0.016) ** 2) * 0.25)
    color = mix(color, color * 1.18, fold * 0.6)
    save('card', color, 0.12 * flute + 0.35 * fold + 0.2 * noise(30), 0.92 + 0.06 * stain, 2.5, 512)


def leather():
    """Kiszáradt bőr: apró repedéshálóval, a kopott részeken világosabb."""
    cell = np.minimum(np.abs(noise(26, octaves=3) - 0.5), np.abs(noise(34, octaves=3) - 0.5))
    crack, worn = 1 - smooth(0.0, 0.018, cell), smooth(0.55, 0.85, noise(5, octaves=6, gain=0.6))
    color = np.ones((N, N, 3)) * (0.58 + 0.2 * noise(9, octaves=5))[..., None]
    color = mix(color, (0.93, 0.80, 0.62), worn * 0.6)
    color = mix(color, color * 0.35, crack * 0.8)
    save('leather', color, 0.5 * (1 - crack) + 0.2 * noise(90, octaves=2), 0.55 + 0.35 * worn + 0.1 * crack, 4, 512)


def cobweb():
    """Pókhálók, átlátszó háttérrel. Bal fél: sarokháló, a sarok a bal alsó pont. Jobb fél: porlepte, lelógó foszlány."""
    size, scale = 512, 2
    s = size * scale
    from PIL import ImageDraw, ImageFilter
    corner = Image.new('L', (s, s), 0)
    draw = ImageDraw.Draw(corner)
    spokes = 13
    angles = np.radians(np.linspace(0, 90, spokes) + np.r_[0, rng.uniform(-2.4, 2.4, spokes - 2), 0])
    reach = np.r_[0.98, rng.uniform(0.62, 0.95, spokes - 2), 0.98] * s
    at = lambda i, r: (np.cos(angles[i]) * r, s - 1 - np.sin(angles[i]) * r)
    for i in range(spokes):
        draw.line([at(i, 0), at(i, reach[i])], fill=235, width=3)
    for r in np.cumsum(rng.uniform(0.026, 0.052, 24)) * s + 0.04 * s:
        for i in range(spokes - 1):
            # Itt-ott elszakadt.
            if r > min(reach[i], reach[i + 1]) or rng.random() < 0.10 + 0.25 * r / s:
                continue
            a, b = at(i, r * rng.uniform(0.985, 1.015)), at(i + 1, r * rng.uniform(0.985, 1.015))
            half = (angles[i] + angles[i + 1]) / 2
            sag = r * rng.uniform(0.86, 0.95)
            c = (np.cos(half) * sag, s - 1 - np.sin(half) * sag)
            draw.line([tuple((1 - t) ** 2 * np.array(a) + 2 * t * (1 - t) * np.array(c) + t ** 2 * np.array(b)) for t in np.linspace(0, 1, 9)], fill=int(rng.uniform(120, 215)), width=2)
    veil = Image.new('L', (s, s), 0)
    draw = ImageDraw.Draw(veil)
    # Vékony, egymásba kapaszkodó szálak: a felső élről lógnak, a legtöbb visszahajlik egy másik ponthoz.
    k = np.linspace(0, 1, 30)
    for _ in range(170):
        x, wide = rng.uniform(0.02, 0.9) * s, rng.uniform(0.04, 0.42) * s
        deep = rng.beta(1.3, 3.4) * 0.95 * s
        lean = rng.uniform(0.7, 1.4)
        bow = np.sin(np.pi * k ** lean) ** 0.8
        draw.line(list(zip(np.minimum(x + wide * k, s * 0.98), deep * bow + rng.uniform(0, 0.03) * s)), fill=int(rng.uniform(50, 150)), width=2)
    for _ in range(26):
        x, end = rng.uniform(0.06, 0.94) * s, rng.beta(1.4, 2.6) * 0.95 * s
        draw.line(list(zip(x + rng.uniform(-0.05, 0.05) * s * k ** 2 + 5 * np.sin(k * rng.uniform(2, 6)), k * end)), fill=int(rng.uniform(60, 140)), width=2)
    out = np.zeros((size, size * 2))
    for i, image in enumerate((corner, veil)):
        sharp = np.asarray(image.resize((size, size), Image.LANCZOS)) / 255.0
        haze = np.asarray(image.filter(ImageFilter.GaussianBlur(9)).resize((size, size), Image.LANCZOS)) / 255.0
        clump = noise(9, octaves=5)[::2, ::2]
        # A foszlányt porlepte fátyol tölti ki, rongyos alsó széllel.
        v, u = np.mgrid[0:size, 0:size] / size
        film = smooth(0.0, 0.25, 0.30 + 0.45 * noise(5, octaves=5)[::2, ::2] - v) * smooth(0, 0.12, u) * smooth(0, 0.12, 1 - u) * (0.1 + 0.32 * clump * noise(40, 14, 3)[::2, ::2]) if i else 0
        out[:, i * size:(i + 1) * size] = np.clip(sharp * (0.7 + 0.4 * clump) + haze * smooth(0.35, 0.8, clump) * 0.9 + film, 0, 1)
    rgba = np.dstack([np.full_like(out, 0.66), np.full_like(out, 0.64), np.full_like(out, 0.60), out])
    Image.fromarray((rgba * 255 + 0.5).astype(np.uint8)).save(OUT / 'cobweb.webp', quality=88, method=6, exact=True)
    print('cobweb')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    # Név szerint is futtatható: python tools/generate_textures.py brick frost
    every = {f.__name__: f for f in (floor, plaster, tile, walltile, snow, wood, footprint, footprint_coal, footprint_dani, footprint_gabor, brick, rug, frost, bark, needles, timber, planks, linen, iron, card, leather, cobweb, rock, mud, footprint_antal, footprint_mud)}
    for name in sys.argv[1:] or every:
        every[name]()
