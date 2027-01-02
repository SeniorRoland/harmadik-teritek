"""Ideiglenes hangok előállítása (saját szintézis; csak a köhögés készül felvételből: assets-src/audio/cough).
Futtatás: python tools/generate_audio.py [névkezdet…]   Kell hozzá: numpy, scipy, ffmpeg.
A lépések (fa, csempe) és az ajtók Blenderrel is elkészülnek, mert csak numpy kell hozzájuk:
  blender -b --factory-startup --python tools/generate_audio.py -- steps_wood steps_tile door_
Ugyanígy a prológus hangjai: engine_loop wheel_spin car_door sms_beep
a koppanás-jeleneté: knock_ ice_crack, a rádió zenéje: radio_loop,
a 2. fejezeté: doorbell phone_ carbide_ cup_, a 3.-é: mask_ lock_turn cellar_door wardrobe ladder dial_click box_open page attic_wind roof_creak steps_plank drip tunnel_air pipe_hum steps_stone steps_mud,
a 4.-é: forest_wind mercury_hum stove_iron iron_door container_door steps_metal steps_concrete pumps_ tape_ fuse_ pencil cart_
az 5.-é: blaze_ beam_ cough breath_smoke phone_ring line_break
Név nélkül mindent újragenerál. Felülírja a public/audio azonos nevű fájljait!"""
import shutil, subprocess, sys, zlib
from pathlib import Path
import numpy as np
try: from scipy.signal import butter, sosfilt, fftconvolve
except ImportError: butter = sosfilt = fftconvolve = None

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'public' / 'audio'
rng = np.random.default_rng(1986)

def t(sec): return np.arange(int(sec * SR)) / SR
def noise(sec): return rng.standard_normal(int(sec * SR))
def filt(x, kind, freq, order=2): return sosfilt(butter(order, freq, kind, fs=SR, output='sos'), x)
def norm(x, peak): return x / (np.abs(x).max() + 1e-9) * peak
def loop(x, fade=1.5):
    """Varrat nélküli ismétlés: a vége átúszik az elejébe."""
    n = int(fade * SR); k = np.linspace(0, np.pi / 2, n); y = x[:-n].copy()
    y[:n] = y[:n] * np.sin(k) + x[-n:] * np.cos(k)
    return y
def room(x, sec, cutoff, wet):
    ir = filt(noise(sec) * np.exp(-6 * t(sec) / sec), 'low', cutoff); ir /= np.sqrt((ir ** 2).sum())
    w = fftconvolve(x, ir); d = np.zeros_like(w); d[:len(x)] = x
    return d + wet * w
def slow(sec, rate, lo, hi):
    pts = rng.uniform(lo, hi, int(sec * rate) + 3)
    return np.interp(t(sec) * rate, np.arange(len(pts)), pts)
def save(name, x, peak=0.8):
    if not shutil.which('ffmpeg'):
        import aud  # a Blender saját hangkönyvtára
        y = (norm(x, peak) * .999).astype(np.float32).reshape(-1, 1).copy()
        aud.Sound.buffer(y, SR).write(str(OUT / f'{name}.ogg'), SR, 1, aud.FORMAT_S16, aud.CONTAINER_OGG, aud.CODEC_VORBIS, 112000)
        return
    pcm = (np.clip(norm(x, peak), -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-',
                    '-map_metadata', '-1', '-fflags', '+bitexact', '-c:a', 'libvorbis', '-q:a', '4',
                    str(OUT / f'{name}.ogg')], input=pcm, check=True)

def wind(sec, hi):
    x = filt(noise(sec), 'low', hi) * slow(sec, 0.5, 0.35, 1)
    whistle = filt(noise(sec), 'band', [420, 520]) * slow(sec, 0.4, 0, 0.5)
    return loop(filt(x, 'high', 40) + whistle * (hi > 400))

def fire(sec):
    x = filt(noise(sec), 'low', 220) * slow(sec, 3, 0.5, 1) * 0.5
    for _ in range(int(sec * 9)):
        i = rng.integers(0, len(x) - 3000); n = rng.integers(200, 1800)
        x[i:i + n] += rng.standard_normal(n) * np.exp(-np.linspace(0, 9, n)) * rng.exponential(0.35)
    return loop(filt(x, 'low', 6000))

def click():
    """Billenőkapcsoló: rövid előkattanás, majd a rugó csattanása."""
    s = .25; x = np.zeros(int(s * SR))
    for at, a, f, d in [(0, .35, 2600, 320), (.028, 1, 1500, 190), (.031, .6, 3900, 420), (.05, .2, 700, 120)]:
        i = int(at * SR); k = t(s)[:len(x) - i]
        x[i:] += a * (np.sin(2 * np.pi * f * k) + .4 * np.diff(noise(s), prepend=0)[:len(k)]) * np.exp(-d * k)
    return x

def rumble():
    s = 6; env = np.minimum(t(s) / 0.4, 1) * np.exp(-0.75 * t(s))
    x = filt(noise(s), 'band', [28, 62], 3); x /= x.std()
    return (x + 0.7 * np.sin(2 * np.pi * 38 * t(s))) * env

def glasses():
    x = np.zeros(int(2.2 * SR))
    for _ in range(16):
        i = int(rng.uniform(0, 1.1) * SR); n = int(0.6 * SR); f = rng.uniform(2300, 5200)
        x[i:i + n] += (np.sin(2 * np.pi * f * t(.6)) + .4 * np.sin(2 * np.pi * f * 2.7 * t(.6))) * np.exp(-14 * t(.6)) * rng.uniform(.2, 1)
    return room(x, .5, 6000, .3)

def snow_step():
    n = .34; x = filt(noise(n), 'band', [500, 4500]) * np.interp(t(n), [0, .05, .16, .22, n], [0, .8, .35, .7, 0])
    return x * (rng.uniform(0, 1, len(x)) > .55)

# --- Fizikai modell: egy ütés vagy súrlódás rezgésbe hozza a padlót, illetve az ajtólapot. Csak numpy kell hozzá. ---

def conv(x, ir):
    n = len(x) + len(ir) - 1; size = 1 << int(np.ceil(np.log2(n)))
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:n]
def band(x, lo, hi):
    """Lágy szélű sávszűrő."""
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6
    return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (lo / f) ** 4) / np.sqrt(1 + (f / hi) ** 4), len(x))
def modes(sec, table, spread=.06):
    """Lecsengő rezgések összege: (frekvencia, erősség, lecsengés mp-ben)."""
    x = np.zeros(int(sec * SR))
    for f, a, d in table:
        x += a * rng.uniform(.7, 1.2) * np.sin(2 * np.pi * f * (1 + rng.uniform(-spread, spread)) * t(sec)) * np.exp(-t(sec) / d)
    return x
def board(sec, table, count=70):
    """Fa vagy kő: sok, sűrűn fekvő rezgés a táblázat burkolója szerint. A néhány magányos rezgés kongana."""
    f, a, d = np.array(table).T; lf = np.log(f)
    at = np.linspace(lf[0], lf[-1], count) + rng.uniform(-.5, .5, count) * (lf[-1] - lf[0]) / count
    return modes(sec, [(np.exp(k), np.interp(k, lf, a) * rng.choice((-1, 1)) * rng.uniform(.3, 1), np.interp(k, lf, d)) for k in at], 0)
def push(x, at, seconds, strength):
    """Érintkezés: harang alakú erőlökés. Minél hosszabb, annál tompább az ütés."""
    i, n = int(at * SR), max(3, int(seconds * SR)); pulse = np.hanning(n)
    x[i:i + n] += strength * pulse / pulse.sum()
def small_room(x, sec=.32, wet=.1, cutoff=2600):
    ir = band(noise(sec), 120, cutoff) * np.exp(-6.9 * t(sec) / sec); ir /= np.sqrt((ir ** 2).sum())
    y = wet * conv(x, np.concatenate([np.zeros(int(.007 * SR)), ir])); y[:len(x)] += x
    return y
def fade_out(x, sec=.05):
    n = int(sec * SR); x[-n:] *= np.linspace(1, 0, n) ** 2
    return x

WOOD_FLOOR = [(92, .22, .04), (148, .38, .034), (235, .6, .03), (370, .6, .022), (560, .5, .016), (880, .4, .011), (1400, .28, .007), (2200, .15, .004)]
TILE_FLOOR = [(125, .3, .024), (230, .4, .018), (460, .5, .013), (900, .55, .009), (1700, .5, .006), (2700, .35, .004), (3900, .2, .003)]

def step(kind):
    """Cipős lépés: a sarok koppan, utána a talp puhábban legördül, közben a gumi súrlódik."""
    wood = kind == 'wood'; sec = .42; force = np.zeros(int(sec * SR))
    roll = rng.uniform(.075, .105)
    push(force, .004, .0022 if wood else .0013, 1)
    push(force, .004 + roll, .0045 if wood else .003, rng.uniform(.4, .6))
    push(force, .004 + roll + rng.uniform(.018, .03), .007, rng.uniform(.12, .25))
    body = conv(force, board(.3, WOOD_FLOOR if wood else TILE_FLOOR))[:len(force)]
    env = np.interp(t(sec), [0, .004, .02, roll, roll + .02, roll + .09, sec], [0, 1, .25, .3, .7, 0, 0])
    sole = band(noise(sec), 500, 2200 if wood else 3800) * env
    return fade_out(small_room(norm(body, 1) + (.035 if wood else .07) * norm(sole, 1), wet=.1 if wood else .16))

DOOR_PANEL = [(165, .5, .03), (290, .8, .028), (455, 1, .024), (690, .9, .02), (980, .8, .016), (1420, .55, .012), (2050, .35, .008), (2900, .18, .005)]

def creak(sec, strength=1):
    """Száraz zsanér: megtapad, majd megcsúszik. A csúszások sűrűsége adja a nyikorgás magasságát."""
    n = int(sec * SR); force = np.zeros(n + SR // 10); at = 0.
    knots = np.linspace(0, 1, 6); height = np.array([28, 95, 170, 150, 100, 34]) * rng.uniform(.8, 1.25, 6)
    grip = np.interp(np.linspace(0, 1, 60), np.linspace(0, 1, 9), [.35, 1, .8, rng.uniform(.05, .3), .9, 1, rng.uniform(.1, .4), .6, .1])
    while at < sec:
        u = at / sec; rate = np.interp(u, knots, height)
        # Lassan külön kattanások hallatszanak, gyorsan összefolynak.
        push(force, at, .0007, np.interp(u, np.linspace(0, 1, 60), grip) * rng.uniform(.6, 1) / np.sqrt(rate / 60))
        at += (1 + rng.normal(0, .07 if rate > 70 else .28)) / rate
    y = band(conv(force, board(.15, DOOR_PANEL)), 180, 3200)
    return strength * norm(y, 1)

def latch(late=.055):
    """A kilincs nyelve: két apró, tompa fémkattanás."""
    metal = [(1150, .5, .008), (1980, 1, .007), (3150, .6, .005), (4700, .3, .003)]; force = np.zeros(int(.16 * SR))
    push(force, .002, .0005, .6); push(force, .002 + late, .0005, 1)
    return norm(conv(force, modes(.05, metal)), 1)

def mix(sec, *parts):
    x = np.zeros(int(sec * SR))
    for at, y in parts:
        i = int(at * SR); y = y[:len(x) - i]; x[i:i + len(y)] += y
    return x

def door_open():
    return fade_out(small_room(mix(1.15, (0, .35 * latch()), (.1, creak(.85))), .45, .14))

def door_close():
    """Az ajtólap a tokba ér: tompa döndülés, rögtön utána a kilincs nyelve."""
    panel = [(72, .5, .065), (110, .7, .055), (170, .7, .045), (270, .6, .03), (430, .45, .02), (760, .35, .012), (1250, .2, .007)]
    force = np.zeros(int(.3 * SR)); push(force, .001, .003, 1); push(force, .032, .005, .3)
    return fade_out(small_room(mix(.45, (0, norm(conv(force, board(.4, panel)), 1)), (.012, .16 * latch(.03))), .5, .16))

def thud(d=22): return filt(noise(.5), 'low', 260) * np.exp(-d * t(.5))

def breath(sec=4):
    env = np.interp(t(sec), [0, .9, 1.4, 1.7, 2.9, sec], [0, 1, .1, .8, .15, 0])
    return filt(filt(noise(sec), 'band', [380, 1900]) * env, 'low', 1500)

def clock():
    x = np.zeros(2 * SR); n = int(.05 * SR)
    for i, f in ((0, 2100), (SR, 1700)):
        x[i:i + n] += np.sin(2 * np.pi * f * t(.05)) * np.exp(-110 * t(.05)) + .5 * rng.standard_normal(n) * np.exp(-260 * t(.05))
    return x

def radio():
    """Lassú tánczene kis zenekarra, régi rádión át. Saját szerzemény és saját szintézis: AABA, 32 ütem, F-dúr. Csak numpy kell hozzá."""
    beat = 60 / 88; lead_in = .4; x = np.zeros(int((lead_in + 128 * beat + 3.5) * SR))
    hz = lambda n: 440 * 2 ** ((n - 69) / 12)
    # Triolás lüktetés: a fél ütés a kétharmadára csúszik.
    when = lambda b: lead_in + (np.floor(b) + (2 / 3 if b % 1 else 0)) * beat
    def put(y, at, gain):
        i = max(0, int((at + rng.normal(0, .006)) * SR)); y = y[:len(x) - i]; x[i:i + len(y)] += gain * y
    def held(n, sec, parts, attack, release, vibrato, depth):
        """Kitartott hang: a rezgetés csak később erősödik fel."""
        k = t(sec + release); f = hz(n) * (1 + depth * np.sin(2 * np.pi * vibrato * k + rng.uniform(0, 6)) * np.clip((k - .15) / .4, 0, 1))
        ph = 2 * np.pi * np.cumsum(f) / SR + rng.uniform(0, 6)
        y = sum(a * np.sin(h * ph) for h, a in parts if hz(n) * h < 6000)
        return y * np.minimum(k / attack, 1) * np.clip((sec + release - k) / release, 0, 1) ** 1.5
    def clarinet(n, sec): return held(n, sec, ((1, 1), (2, .04), (3, .42), (4, .05), (5, .2), (6, .05), (7, .1), (9, .05)), .045, .09, 5, .0025)
    def strings(n, sec, attack=.16):
        return sum(held(n + d, sec, [(h, h ** -1.25) for h in range(1, 13)], attack, .28, rng.uniform(4.8, 5.8), .004) for d in (-.09, -.03, .04, .1)) / 4
    def piano(n, sec, hard=1):
        k = t(min(sec + .5, 3.5)); f = hz(n); y = 0
        for h in range(1, 11):
            fh = f * h * np.sqrt(1 + .0004 * h * h)
            if fh < 7000: y = y + hard ** (h - 1) * h ** -1.15 * np.sin(2 * np.pi * fh * k) * np.exp(-(.9 + .55 * h) * k * (f / 260) ** .5)
        return y * np.minimum(k / .004, 1) * np.where(k > sec, np.exp(-14 * (k - sec)), 1)
    def bass(n, sec):
        k = t(sec + .1); f = hz(n)
        y = sum(a * np.sin(2 * np.pi * f * h * k) * np.exp(-(1.6 + .9 * h) * k) for h, a in ((1, 1), (2, .7), (3, .4), (4, .22), (5, .1)))
        return y * np.minimum(k / .008, 1) * np.clip((sec + .1 - k) / .08, 0, 1)
    def brush(sec, lo, hi): k = t(sec); return norm(band(noise(sec), lo, hi), 1) * np.sin(np.pi * np.minimum(k / sec, 1)) ** 1.4

    chords = {  # basszus alaphang és kvint, zongora- és vonósállás
        'F': (41, 48, (57, 60, 64, 67)), 'Dm': (38, 45, (57, 60, 65, 69)), 'Gm': (43, 50, (58, 62, 65, 69)), 'C7': (36, 43, (58, 62, 64, 69)),
        'Am': (45, 40, (55, 60, 64, 67)), 'D7': (38, 45, (54, 60, 64, 69)), 'F6': (41, 48, (57, 60, 62, 67)), 'Bb': (46, 41, (57, 62, 65, 69)),
        'Bbm': (46, 41, (55, 61, 65, 70)), 'G7': (43, 50, (53, 59, 64, 69)),
    }
    A = ['F', 'Dm', 'Gm', 'C7', 'Am', 'D7', 'Gm C7']; B = ['Bb', 'Bbm', 'Am', 'D7', 'Gm', 'G7', 'Gm', 'C7']
    bars = A + ['F6 C7'] + A + ['F6'] + B + A + ['F6']
    tune_a = [(69, 1.5), (72, .5), (76, 2), (74, 1), (72, 1), (69, 2), (70, 1.5), (74, .5), (77, 2), (76, 1), (74, 1), (70, 2),
              (72, 1.5), (76, .5), (79, 2), (78, 1), (76, 1), (72, 2), (70, 1), (74, 1), (76, 1), (67, 1)]
    tune_b = [(74, 3), (77, 1), (73, 3), (77, 1), (72, 1.5), (76, .5), (79, 2), (78, 2), (72, 1), (69, 1), (70, 1.5), (74, .5), (77, 2), (71, 1.5), (74, .5), (77, 1), (76, 1),
              (74, 2), (70, 2), (72, 1), (74, 1), (76, 1), (79, 1)]
    def melody(notes, start, players):
        b = start
        for n, d in notes:
            sec = when(b + d) - when(b)
            for play, gain, shift in players: put(play(n + shift, sec * .94), when(b), gain * rng.uniform(.9, 1.05))
            b += d
    violins = lambda n, sec: strings(n, sec, .07)
    melody(tune_a + [(69, 3)], 0, [(clarinet, .3, 0)])
    melody(tune_a + [(77, 3)], 32, [(violins, .4, 0)])
    melody(tune_b, 64, [(lambda n, sec: piano(n, sec, .8), .42, 0), (lambda n, sec: piano(n, sec, .8), .22, 12)])
    melody(tune_a + [(77, 4)], 96, [(clarinet, .24, 0), (violins, .22, 0)])
    for i, bar in enumerate(bars):
        parts = bar.split(); long = 4 / len(parts)
        for j, name in enumerate(parts):
            root, fifth, voicing = chords[name]; b = i * 4 + j * long
            sec = long * beat; last = i == len(bars) - 1
            for n in voicing: put(strings(n, sec), when(b), .055)
            put(bass(root, 1.8 * beat), when(b), .6)
            if long == 4: put(bass(fifth, 1.8 * beat), when(b + 2), .5)
            for off in ((0,) if last else (1, 3) if long == 4 else (1,)):
                for v, n in enumerate(voicing): put(piano(n, 2.5 if last else .55 * beat, .6), when(b + off) + v * .007, .085)
        if i == len(bars) - 1: continue
        for q in range(4):
            put(brush(beat * .95, 1800, 6000), when(i * 4 + q), .035)
            if q % 2: put(brush(.09, 2500, 7000), when(i * 4 + q), .11); put(brush(.05, 2500, 7000), when(i * 4 + q + .5), .05)
    x = small_room(x, .9, .22, 3500)[:len(x)]
    # A rádió: kis hangszóró szűk, orrhangú sávja, hallható torzítás, alig érezhető nyávogás és lassú hullámzás, mögötte brumm, sustorgás és ritka sercegés.
    s = len(x) / SR; k = np.arange(len(x)) / SR
    x = np.interp(k + .0009 * np.sin(2 * np.pi * .55 * k) + .0002 * np.sin(2 * np.pi * 5.3 * k), k, x)
    x = band(band(x, 320, 2900), 260, 3300); x += .7 * band(x, 900, 1700); x = np.tanh(2.6 * x / np.percentile(np.abs(x), 99.5)); x = band(band(x, 300, 3200), 240, 3800); x *= slow(s + 1, .5, .8, 1)[:len(x)]
    crackle = np.zeros(len(x)); at = rng.integers(0, len(x), int(s * 5)); crackle[at] = rng.normal(0, 1, len(at)) * rng.uniform(.2, 1, len(at))
    return loop(x + .04 * band(noise(s), 600, 4200)[:len(x)] * slow(s + 1, .7, .5, 1.3)[:len(x)] + .02 * np.sin(2 * np.pi * 100 * k) + .8 * band(crackle, 900, 5000), .5)

# --- A prológus hangjai. Csak numpy kell hozzájuk. ---

def engine():
    """Négyhengeres motor alapjáraton: egyenetlen robbanások gerjesztik a kipufogót és a karosszériát. A magasságát a játék állítja."""
    s = 5.5; force = np.zeros(int((s + .2) * SR)); at = .01; i = 0
    while at < s:
        push(force, at, .0055, (1, .82, .94, .76)[i % 4] * rng.uniform(.88, 1.1)); at += (1 / 46) * (1 + rng.normal(0, .012)); i += 1
    pipe = board(.16, [(46, .9, .05), (92, 1, .04), (150, .7, .03), (260, .45, .02), (480, .25, .012), (900, .1, .008)], 46)
    body = norm(conv(force, pipe)[:int(s * SR)], 1)
    hum = sum(a * np.sin(2 * np.pi * f * t(s) + rng.uniform(0, 6)) for f, a in ((138, .5), (276, .22), (414, .1)))
    return loop(body + .1 * hum * slow(s, 3, .6, 1) + .05 * norm(band(noise(s), 200, 1500), 1) * slow(s, 5, .6, 1))

def wheel_spin():
    """Kipörgő kerék: a gumi búgva súrolja a jeget, közben havat ver a kerékjáratba."""
    s = 4.5; k = t(s); wobble = 1 + .35 * np.sin(2 * np.pi * 14 * k) * slow(s, 4, .4, 1)
    rub = norm(band(noise(s), 330, 1300), 1) * wobble; spray = norm(band(noise(s), 1800, 5200), 1) * slow(s, 9, .15, .8)
    f = 310 + 22 * (slow(s, 3, -1, 1)); whine = np.sin(2 * np.pi * np.cumsum(f) / SR) + .4 * np.sin(4 * np.pi * np.cumsum(f) / SR)
    return loop(rub + .45 * spray + .13 * whine * slow(s, 5, .2, 1), .8)

def car_door():
    """Kis autó ajtaja: lemez döndül, a zár kattan, a gumi tompít."""
    panel = [(68, .7, .07), (105, 1, .06), (165, .8, .045), (280, .5, .03), (520, .3, .018), (1100, .15, .01)]
    force = np.zeros(int(.4 * SR)); push(force, .002, .006, 1); push(force, .045, .009, .25)
    return fade_out(small_room(mix(.6, (0, norm(conv(force, board(.4, panel)), 1)), (.02, .22 * latch(.02))), .3, .05))

def sms_beep():
    """Két rövid, csilingelő hang."""
    def tone(f): return sum(a * np.sin(2 * np.pi * f * h * t(.5)) * np.exp(-(9 + 5 * h) * t(.5)) for h, a in ((1, 1), (2, .3), (3, .12))) * np.minimum(t(.5) / .004, 1)
    return fade_out(mix(.75, (0, tone(1318.5)), (.13, tone(1760))))

# --- A koppanás-jelenet hangjai. Csak numpy kell hozzájuk. ---

def knock(i):
    """Nehéz vas csapódik egy vastag, falba kötött csőhöz: éles ütés, kongó cső, a végén visszapattan."""
    s = 2.6; k = t(s); force = np.zeros(int(s * SR)); d = 1 + .015 * (i - 2)
    push(force, .003, .0005, 1); push(force, .058 + .006 * i, .0009, .16); push(force, .092 + .008 * i, .0008, .07)
    # Nem harmonikus csőmódusok; páronként kissé elhangolva, ettől lüktet és nyugtalan.
    pipe = [(f * m, a, c) for f, a, c in ((131, .55, .62), (283, .75, .5), (467, .9, .4), (742, 1, .3), (1130, 1, .2), (1790, .85, .12), (2870, .6, .06), (4300, .35, .03)) for m in (d, d * 1.013)]
    ring = norm(conv(force, modes(1.9, pipe, .004))[:len(k)], 1)
    hit = norm(conv(force, board(.12, [(180, .8, .02), (420, 1, .012), (1100, .9, .006), (2600, .6, .003), (5200, .3, .0015)]))[:len(k)], 1)
    y = np.tanh(1.7 * (.85 * hit + .8 * ring))
    return fade_out(small_room(y, 1.7, .5, 1500)[:len(k)], .3)

def knock_boom(i):
    """Az ütés a ház szerkezetén át: mély lökés, utána megzörrennek a padlódeszkák."""
    s = 1.5; k = t(s); force = np.zeros(int(s * SR)); push(force, .003, .006, 1)
    f = 44 + 34 * np.exp(-k * 16); thump = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-k * 5.2) * np.minimum(k / .004, 1)
    floor = norm(conv(force, board(.6, [(75, .7, .11), (120, 1, .09), (190, 1, .065), (300, .7, .04), (520, .35, .02)], 40))[:len(k)], 1)
    for _ in range(9): push(force, rng.uniform(.03, .28), .0014, rng.uniform(.01, .05))
    rattle = norm(conv(force, board(.12, DOOR_PANEL))[:len(k)], 1)
    return fade_out(np.tanh(1.5 * (.6 * thump + floor + .14 * rattle)), .2)

def ice_crack():
    """Megreped a jég az ablaküvegen: szaggatott, gyorsuló pattogás, a végén egy nagy reccsenés, amelytől az üveg megcsendül."""
    s = 2.0; force = np.zeros(int(s * SR)); at = .02
    while at < .85:
        push(force, at, rng.uniform(.0002, .0005), rng.exponential(.16)); at += rng.exponential(.05) * (1.1 - at) + .002
    for n in range(26): push(force, .9 + .13 * rng.uniform() ** 2, rng.uniform(.0002, .0006), (1 if n == 0 else rng.exponential(.3)))
    push(force, .9, .0012, 1.4)
    ice = board(.07, [(650, .5, .008), (1300, .9, .007), (2400, 1, .005), (4200, .8, .003), (7600, .4, .0015)])
    pane = modes(.7, [(318, .5, .12), (742, .5, .1), (1290, .4, .08), (2130, .3, .06), (3370, .2, .04)])
    y = norm(conv(force, ice)[:len(force)], 1) + .22 * norm(conv(force, pane)[:len(force)], 1)
    return fade_out(small_room(y, .5, .2, 4500)[:len(force)], .2)

# --- A 2. fejezet hangjai (docs/SPEC-2.md 9. fejezet). ---

def doorbell():
    """Kétszólamú ajtócsengő („ding-dong”): a kalapács két hangolt fémlapot üt meg egymás után."""
    s = 3.4; y = np.zeros(int(s * SR))
    for at, f, level in ((.02, 659.3, 1), (.68, 523.3, .95)):
        hit = np.zeros(len(y)); push(hit, at, .0022, 1)
        # A lapok felhangjai gyorsan elhalnak, az alaphang zeng tovább; a két közeli frekvencia lágyan lebeg.
        bar = modes(2.6, [(f, 1, .75), (f * 1.0022, .35, .7), (f * 2.76, .2, .16), (f * 5.4, .06, .05)], 0)
        case = board(.08, [(230, .6, .018), (520, 1, .012), (1100, .5, .006)])
        y += level * norm(conv(hit, bar)[:len(y)], 1) + .1 * norm(conv(hit, case)[:len(y)], 1)
    return fade_out(small_room(band(y, 150, 6000), .5, .14, 3600)[:len(y)], .5)

def telephone(x): return np.tanh(2 * band(x, 380, 2700))
def phone_line():
    """Kagyló felemelése, tárcsahang, három számjegy tárcsázása (1-1-2), kicsengés."""
    s = 5.2; k = t(s); y = np.zeros(len(k)); force = np.zeros(len(k))
    y += .32 * np.sin(2 * np.pi * 425 * k) * ((k > .35) & (k < 1.25))
    at = 1.35
    for digit in (1, 1, 2):
        push(force, at, .004, .35)
        for i in range(digit): push(force, at + .22 + i * .1, .0012, .9)
        at += .42 + .12 * digit
    push(force, .02, .004, 1); push(force, .06, .003, .5)
    clicks = norm(conv(force, board(.05, [(620, .8, .008), (1300, 1, .005), (2300, .7, .003)]))[:len(k)], .8)
    y += .3 * np.sin(2 * np.pi * 425 * k) * ((k > 3.25) & (k < 4.35))
    push(force, 4.9, .002, .7)
    return fade_out(telephone(y + clicks + .012 * noise(s)[:len(k)]), .05)

def phone_cut():
    """A túloldalon leteszik: kattanás, aztán foglalt jelzés."""
    s = 5.2; k = t(s); force = np.zeros(len(k)); push(force, .02, .002, 1)
    click_ = norm(conv(force, board(.05, [(700, .8, .008), (1500, 1, .004)]))[:len(k)], .9)
    gate = np.convolve(((k > .45) & (((k - .45) % .6) < .3)).astype(float), np.ones(90) / 90, 'same')
    return fade_out(telephone(click_ + .3 * np.sin(2 * np.pi * 425 * k) * gate + .01 * noise(s)[:len(k)]), .6)

def carbide_hiss():
    """A gázláng halk, egyenletes sziszegése, apró pattogással."""
    s = 7.5; k = t(s); y = band(noise(s), 3200, 9000) * slow(s, 3, .75, 1) + .5 * band(noise(s), 900, 2200) * slow(s, 5, .3, 1)
    force = np.zeros(len(k))
    for _ in range(16): push(force, rng.uniform(.1, s - .2), .0005, rng.exponential(.5))
    return loop(norm(y, .7) + .25 * norm(band(force, 900, 15000), 1))

def cup_down():
    """Termosz, majd zománcos bögre az asztalon."""
    s = 1.9; force = np.zeros(int(s * SR)); push(force, .01, .003, 1); push(force, .055, .003, .3)
    thud_ = norm(conv(force, board(.3, [(95, .8, .06), (170, 1, .05), (310, .7, .03), (640, .4, .015)]))[:len(force)], 1)
    tin = np.zeros(int(s * SR)); push(tin, .95, .0008, 1); push(tin, 1.0, .0008, .35); push(tin, 1.035, .0008, .15)
    ring = norm(conv(tin, modes(.5, [(1240, .8, .07), (2130, 1, .05), (3480, .6, .035), (5200, .3, .02)], .01))[:len(tin)], 1)
    wood = norm(conv(tin, board(.2, [(180, 1, .035), (420, .6, .02)]))[:len(tin)], 1)
    return fade_out(small_room(.8 * thud_ + .42 * ring + .5 * wood, .3, .08)[:len(force)], .2)

def ruler():
    """Mérőléc a havon: rövid súrlódás, aztán halk, tompa koppanás."""
    s = .9; k = t(s); rub = band(noise(s), 700, 5200)[:len(k)] * np.clip(k / .06, 0, 1) * np.exp(-((k - .16) / .13) ** 2)
    force = np.zeros(len(k)); push(force, .34, .003, 1)
    tap = norm(conv(force, board(.12, [(420, 1, .03), (980, .5, .015), (2300, .3, .008)]))[:len(k)], .6)
    return fade_out(norm(rub, .5) + tap, .2)

def plow():
    """Hókotró járó dízelmotorja: mély, kerregő alapjárat, zörgő tolólap."""
    s = 6.5; n = int(s * SR); force = np.zeros(n + SR); at = .01; i = 0
    while at < s:
        push(force, at, .004, (1, .7, .95, .62, .88, .74)[i % 6] * rng.uniform(.85, 1.12)); at += (1 / 34) * (1 + rng.normal(0, .015)); i += 1
    block = norm(conv(force, board(.22, [(38, 1, .07), (68, .9, .06), (115, .7, .04), (210, .5, .025), (430, .35, .012), (1300, .22, .005)], 60))[:n], 1)
    clatter = norm(conv(force, modes(.08, [(1700, 1, .008), (2600, .7, .006)]))[:n], 1) * slow(s, 5, .1, 1)
    blade = np.zeros(n + SR)
    for _ in range(9): push(blade, rng.uniform(.2, s - .4), .002, rng.uniform(.3, 1))
    rattle = norm(conv(blade, modes(.4, [(310, 1, .09), (720, .7, .06), (1480, .4, .03)], .02))[:n], 1)
    return loop(block + .16 * clatter + .1 * rattle + .06 * norm(band(noise(s), 150, 900), 1)[:n], 1)

def lamp_light():
    """Karbidlámpa meggyújtása: két szikra a dörzskeréken, majd a gáz halk lobbanása."""
    s = 1.4; k = t(s); scrape = sum(a * np.clip((k - at) / .008, 0, 1) * np.exp(-np.clip(k - at, 0, 9) / .03) for at, a in ((.03, .6), (.36, 1)))
    pop = np.clip((k - .42) / .02, 0, 1) * np.exp(-np.clip(k - .42, 0, 9) / .13)
    hiss = np.clip((k - .45) / .2, 0, 1) * np.clip((s - k) / .4, 0, 1)
    return fade_out(.8 * norm(band(noise(s), 2200, 9000), 1) * scrape + norm(band(noise(s), 90, 700), 1) * pop + .18 * norm(band(noise(s), 3200, 9000), 1) * hiss, .1)

def lamp_out():
    """A láng eloltása: rövid pukkanás, elhaló sziszegés."""
    s = .9; k = t(s)
    pop = np.exp(-(((k - .06) / .022) ** 2))
    return fade_out(norm(band(noise(s), 100, 900), 1) * pop + .3 * norm(band(noise(s), 2500, 8000), 1) * np.clip(k / .02, 0, 1) * np.exp(-k / .16), .1)

def tube(x):
    """Gumicső és álarc: a levegő üreges, közeli visszhanggal szól benne."""
    ir = np.zeros(int(.09 * SR)); ir[0] = 1
    for i, a in enumerate((.62, -.45, .34, -.24, .16, -.1), 1): ir[int(i * .0031 * SR)] += a
    return conv(x, ir + .5 * modes(.09, [(165, .012, .03), (410, .01, .02), (930, .006, .012)], .02))[:len(x)]

def flap(s, at, strength):
    """A szelep gumilapkája: rövid, tompa cuppanás."""
    force = np.zeros(int(s * SR)); push(force, at, .0022, strength); push(force, at + .019, .0014, strength * .45)
    return conv(force, modes(.09, [(240, .6, .02), (620, 1, .012), (1450, .5, .006)]))[:int(s * SR)]

def mask_in():
    """Szelepes belégzés: a szelep kinyílik, a levegő sípolva szűkül a szűrőn át."""
    s = 1.75 * rng.uniform(.92, 1.08); k = t(s) / s
    env = np.interp(k, [0, .07, .3, .62, .85, 1], [0, .35, .8, 1, .4, 0]) * slow(s, 14, .8, 1)
    air = norm(band(noise(s), 520, 2300), 1) + .5 * norm(band(noise(s), 1500, 1750), 1) * np.interp(k, [0, .5, .8, 1], [0, .3, 1, 0])
    return fade_out(norm(tube(air * env), 1) + .5 * norm(flap(s, .02, 1), 1), .04)

def mask_out():
    """Kilégzés: mélyebb, hosszabb, a lapka reszket a végén."""
    s = 2.3 * rng.uniform(.92, 1.08); k = t(s) / s
    env = np.interp(k, [0, .05, .16, .5, .8, 1], [0, .7, 1, .6, .22, 0])
    rate = np.interp(k, [0, 1], [34, 17]); buzz = .5 + .5 * np.sin(2 * np.pi * np.cumsum(rate) / SR)
    air = norm(band(noise(s), 190, 950), 1) * (1 - np.interp(k, [0, .4, 1], [.15, .4, .75]) * buzz)
    return fade_out(norm(tube(air * env), 1) + .55 * norm(flap(s, .015, 1), 1) + .3 * norm(flap(s, s * .93, 1), 1), .05)

def lock_turn():
    """Nagy kulcs öreg zárban: bekotor, kétszer fordul."""
    s = 2.3; iron = [(210, .5, .05), (460, .9, .04), (930, 1, .025), (1750, .6, .014), (3100, .35, .007)]; force = np.zeros(int(s * SR))
    for at, a in ((.05, .12), (.13, .2), (.21, .1), (.34, .16)): push(force, at, .0008, a)
    for turn in (.72, 1.55):
        for i in range(7): push(force, turn - .26 + i * .036 + rng.uniform(-.006, .006), .0007, .1 + .02 * i)
        push(force, turn, .0018, 1); push(force, turn + .042, .003, .6)
    return fade_out(small_room(norm(conv(force, board(.3, iron, 40))[:int(s * SR)], 1), .6, .2), .1)

def cellar_door():
    """Nehéz pinceajtó: mély, hosszú nyikorgás, a végén a falnak koppan."""
    s = 3.4; slowed = creak(1.5, 1); deep = np.interp(np.arange(int(2.6 * SR)) * len(slowed) / int(2.6 * SR), np.arange(len(slowed)), slowed)
    force = np.zeros(int(.3 * SR)); push(force, .002, .006, 1)
    bump = norm(conv(force, board(.5, [(48, 1, .12), (86, .8, .09), (150, .6, .06), (300, .35, .035)])), 1)
    return fade_out(small_room(mix(s, (0, .5 * latch(.09)), (.18, .8 * deep), (2.7, .7 * bump)), .9, .28, 1800), .2)

def wardrobe():
    """Szekrényajtó: rövid, vékony nyikordulás, puha koppanás."""
    force = np.zeros(int(.3 * SR)); push(force, .002, .005, 1)
    shut = norm(conv(force, board(.25, [(140, .8, .04), (260, 1, .03), (520, .6, .018), (980, .3, .01)])), 1)
    return fade_out(small_room(mix(1.05, (0, .28 * creak(.5)), (.62, .6 * shut)), .25, .12), .06)

def ladder():
    """Padláslétra: a lap nyikorogva lefordul, a tagok kicsúsznak, a vége a padlóra koppan."""
    s = 2.7; slide = np.zeros(int(s * SR)); k = t(s)
    rub = band(noise(s), 240, 2400)[:len(k)] * np.clip((k - .95) / .08, 0, 1) * np.clip((1.78 - k) / .06, 0, 1) * slow(s, 9, .35, 1)[:len(k)]
    for at in (1.22, 1.5, 1.76): push(slide, at, .002, rng.uniform(.4, .7))
    push(slide, 1.86, .004, 1); push(slide, 1.95, .005, .35); push(slide, .86, .005, .5)
    knocks = norm(conv(slide, board(.4, [(105, .7, .06), (190, 1, .05), (340, .8, .035), (720, .5, .018), (1500, .25, .008)]))[:len(k)], 1)
    return fade_out(small_room(mix(s, (0, .3 * latch(.06)), (.06, .5 * creak(.85))) + .11 * norm(rub, 1) + .9 * knocks, .45, .14)[:len(k)], .2)

def dial_click():
    """Számtárcsa egy fogat fordul: apró, száraz rézkattanás."""
    force = np.zeros(int(.16 * SR)); push(force, .003, .0005, 1); push(force, .019, .0007, .45)
    return fade_out(norm(conv(force, board(.09, [(880, .5, .012), (1700, 1, .009), (3100, .8, .006), (5200, .35, .004)], 40))[:len(force)], 1), .03)

def box_open():
    """A zár nyelve hátraugrik, a bádogfedél halkan nyikordul, és a zsanéron megáll."""
    s = 1.5; force = np.zeros(int(s * SR)); push(force, .01, .0011, 1); push(force, .052, .0016, .5); push(force, 1.12, .004, .4)
    tin = norm(conv(force, board(.35, [(230, .5, .05), (480, .9, .045), (1050, 1, .03), (2100, .5, .015), (3600, .25, .008)], 50))[:len(force)], 1)
    return fade_out(small_room(tin + mix(s, (.24, .22 * creak(.8)))[:len(force)], .25, .1)[:len(force)], .2)

def page():
    """Papírlap fordul: suhogás, a közepén megroppan, a végén elfekszik."""
    s = .62; k = t(s); env = np.interp(k, [0, .05, .16, .27, .36, .46, s], [0, .55, .3, 1, .4, .5, 0])
    air = band(noise(s), 900, 6500) * env * slow(s, 28, .35, 1)[:len(k)]
    crackle = np.zeros(len(k))
    for _ in range(26): push(crackle, rng.uniform(.03, .48), .0004, rng.exponential(.5))
    return fade_out(norm(air, .8) + .5 * norm(band(crackle, 1200, 7000), 1), .1)

def attic_wind():
    """Szél a cserép alatt: mély morajlás, a réseken fütyülő áramlat."""
    s = 21.5; low = band(noise(s), 45, 240) * slow(s, .5, .3, 1)
    gusts = slow(s, .45, 0, 1) ** 2; x = norm(low, 1)
    for f, a in ((365, .3), (505, .22), (760, .1)): x += a * norm(band(band(noise(s), f * .93, f * 1.07), f * .95, f * 1.05), 1) * gusts * slow(s, .8, .3, 1)
    return loop(x + .1 * norm(band(noise(s), 900, 3200), 1) * gusts)

def roof_creak():
    """A gerendák a szélben: lassú, mély, szaggatott reccsenés."""
    s = rng.uniform(1.1, 1.9); n = int(s * SR); force = np.zeros(n + SR); at = .03
    while at < s * .7:
        push(force, at, .0016, rng.uniform(.25, 1) * np.sin(np.pi * at / (s * .75))); at += 1 / rng.uniform(22, 60) * (1 + abs(rng.normal(0, .5)))
    return fade_out(small_room(norm(conv(force, board(.4, [(75, .6, .08), (140, 1, .06), (260, .9, .045), (480, .6, .025), (900, .3, .012)]))[:n], 1), .5, .16), .2)

def drip():
    """Vízcsepp álló vízbe: rövid koccanás, utána a buborék felfelé csúszó hangja. Szárazon, visszhang és második csepp nélkül."""
    s = .32; k = t(s); f = rng.uniform(700, 1500); rise = rng.uniform(.25, .7)
    x = np.zeros(int(s * SR)); push(x, .004, .0007, .6)
    x = band(x, 900, 9000) * 6
    i = int(rng.uniform(.012, .03) * SR); q = k[:len(x) - i]
    x[i:] += np.sin(2 * np.pi * f * (q + rise * q ** 2 * 6)) * np.exp(-q / rng.uniform(.02, .045)) * np.minimum(q / .002, 1)
    return fade_out(x, .1)

def tunnel_air():
    """A táró levegője: mély, lassan hullámzó zúgás, amelyben egy-egy sáv alig hallhatóan felerősödik."""
    s = 23.5; x = norm(band(noise(s), 30, 130), 1) * slow(s, .3, .55, 1)
    for f, a in ((92, .5), (147, .3), (236, .16)): x += a * norm(band(band(noise(s), f * .96, f * 1.04), f * .97, f * 1.03), 1) * slow(s, .25, 0, 1) ** 2
    return loop(x + .05 * norm(band(noise(s), 500, 1800), 1) * slow(s, .4, .3, 1))

def pipe_hum():
    """A hegy zúgása a hosszú csőben: a cső saját hangjai lassan erősödnek és halnak el, közben mély morajlás."""
    s = 19.5; x = .8 * norm(band(noise(s), 28, 95), 1) * slow(s, .25, .5, 1)
    for f, a in ((58, .8), (87, .7), (116.5, .5), (175, .28), (262, .1)): x += a * norm(band(band(noise(s), f * .985, f * 1.015), f * .985, f * 1.015), 1) * slow(s, .2, .15, 1)
    return loop(x + .03 * norm(band(noise(s), 400, 900), 1) * slow(s, .3, .2, 1))

def grit(x, count, first, last, low, high):
    """Apró kavicsok a talp alatt."""
    for _ in range(count): push(x, rng.uniform(first, last), .0005, rng.uniform(low, high) * rng.choice((-1, 1)))
    return x

def stone_step():
    """Csizma téglán: tompa, rövid ütés, kevés csikorgással."""
    s = .5; force = np.zeros(int(s * SR)); push(force, .01, rng.uniform(.007, .01), 1); push(force, rng.uniform(.085, .12), .013, rng.uniform(.35, .55))
    body = conv(force, board(.12, [(110, .9, .02), (240, 1, .014), (600, .5, .009), (1500, .25, .005), (3600, .1, .003)]))[:len(force)]
    sand = band(grit(np.zeros(len(force)), 60, .01, .17, .05, .3), 1800, 7500)
    return fade_out(small_room(norm(body, 1) + .16 * norm(sand, 1), .55, .22, 2400), .15)

def mud_step():
    """Csizma nyirkos sárban: puha ütés, aztán a cuppanás, ahogy a talp elválik."""
    s = .62; force = np.zeros(int(s * SR)); push(force, .015, .022, 1)
    body = norm(conv(force, board(.1, [(65, 1, .035), (130, .8, .024), (300, .35, .012)]))[:len(force)], 1)
    press = band(noise(s), 250, 1700) * np.interp(t(s), [0, .02, .06, .16, .22, s], [0, .25, .7, .3, 0, 0]) * slow(s, 60, .1, 1)
    at = rng.uniform(.25, .31); q = np.maximum(t(s) - at, 0); wide = rng.uniform(.03, .05)
    suck = np.sin(2 * np.pi * (170 * q + rng.uniform(1100, 2000) * q ** 2)) * np.minimum(q / .006, 1) * np.exp(-q / wide) * (t(s) > at)
    pops = band(grit(np.zeros(len(force)), 26, .03, at + .06, .1, .8), 500, 3200)
    return fade_out(small_room(body + .45 * norm(press, 1) + .22 * suck * slow(s, 90, .3, 1) + .16 * norm(pops, 1), .5, .16, 1800), .15)

def plank_step():
    """Lépés a padlás laza deszkáin: üregesebb a szobáénál, és meg-megnyikordul."""
    s = .55; force = np.zeros(int(s * SR)); roll = rng.uniform(.08, .11)
    push(force, .004, .003, 1); push(force, .004 + roll, .006, rng.uniform(.45, .65)); push(force, .03 + roll, .003, rng.uniform(.1, .25))
    hollow = norm(conv(force, board(.4, [(68, .7, .08), (112, 1, .065), (190, .85, .05), (330, .6, .032), (620, .4, .018), (1200, .2, .008)]))[:len(force)], 1)
    squeak = mix(s, (.07, creak(.22)))[:len(force)]
    return fade_out(small_room(hollow + rng.uniform(.03, .2) * squeak, .28, .1)[:len(force)], .08)

def forest_wind():
    """Szél a fenyvesben: mély, hosszan felzúgó morajlás, a tűlevelek sziszegésével."""
    s = 25.5; gust = slow(s, .22, .25, 1); x = norm(band(noise(s), 35, 190), 1) * gust
    x += .5 * norm(band(noise(s), 220, 900), 1) * gust ** 2 * slow(s, .9, .5, 1)
    return loop(x + .2 * norm(band(noise(s), 1800, 5200), 1) * gust ** 3 * slow(s, 1.4, .4, 1))

def mercury_hum():
    """Higanygőzlámpa előtéte: a hálózat száz hertze és a felharmonikusai, alig hullámzó erővel, halk sercegéssel."""
    s = 11.5; k = t(s); x = sum(a * np.sin(2 * np.pi * f * k + p) for f, a, p in ((100, 1, 0), (200, .55, .7), (300, .34, 1.9), (400, .2, .4), (600, .12, 2.2), (900, .05, 1.1)))
    return loop(x * slow(s, 1.1, .82, 1) + .1 * norm(band(noise(s), 2400, 6000), 1) * slow(s, 6, 0, 1) ** 3)

def stove_iron():
    """Vaskályha: duruzsol a huzata, benne ropog a fa, néha megkoppan a táguló lemez."""
    s = 19.5; n = int(s * SR); x = .55 * norm(band(noise(s), 45, 260), 1)[:n] * slow(s, 1.6, .55, 1)[:n]; force = np.zeros(n); tick = np.zeros(n)
    for _ in range(70): push(force, rng.uniform(.1, s - 2.2), rng.uniform(.0006, .0025), rng.exponential(.35))
    for _ in range(6): push(tick, rng.uniform(.1, s - 2.2), .0012, rng.uniform(.4, 1))
    crack = conv(force, board(.12, [(420, 1, .012), (900, .9, .008), (1900, .6, .005), (3600, .3, .003)]))[:n]
    plate = conv(tick, board(.6, [(610, 1, .09), (1370, .6, .06), (2310, .35, .04), (3840, .15, .02)]))[:n]
    return loop(x + .5 * norm(crack, 1) + .16 * norm(plate, 1))

def sheet(sec, base, ring): return board(sec, [(base, 1, ring), (base * 1.62, .8, ring * .8), (base * 2.71, .55, ring * .6), (base * 4.3, .3, ring * .4), (base * 7.1, .14, ring * .25)])

def iron_door():
    """Vasajtó: a nyelv kattan, a rozsdás pánt fölvisít, a lemez utána döngve lecseng."""
    s = 2.6; force = np.zeros(int(.5 * SR)); push(force, .002, .003, 1); push(force, .05, .004, .4)
    groan = creak(1.2, 1); low = np.interp(np.arange(int(1.6 * SR)) * len(groan) / int(1.6 * SR), np.arange(len(groan)), groan)
    return fade_out(small_room(mix(s, (0, .45 * norm(conv(force, sheet(.5, 310, .05)), 1)), (.12, .6 * low), (.2, .28 * creak(1)), (1.5, .55 * norm(conv(force, sheet(.9, 78, .2)), 1))), .8, .25, 3000), .25)

def container_door():
    """A konténer vékony lemezajtaja: kilincs, rövid nyikkanás, bádogos csattanás."""
    s = 1.25; force = np.zeros(int(.3 * SR)); push(force, .002, .002, 1)
    return fade_out(small_room(mix(s, (0, .5 * latch(.05)), (.1, .3 * creak(.45)), (.55, .6 * norm(conv(force, sheet(.5, 165, .07)), 1))), .3, .14, 3400), .1)

def metal_step():
    """Lépés a konténer lemezpadlóján: üreges, bádogos döndülés."""
    s = .5; force = np.zeros(int(s * SR)); push(force, .006, .004, 1); push(force, rng.uniform(.09, .12), .008, rng.uniform(.4, .6))
    return fade_out(small_room(norm(conv(force, sheet(.35, rng.uniform(92, 104), .045))[:len(force)], 1), .3, .14, 2400)[:len(force)], .08)

def concrete_step():
    """Lépés betonon, üres épületben: kemény koppanás, por és vakolat csikordul, a falak visszaverik."""
    s = .55; force = np.zeros(int(s * SR)); push(force, .008, rng.uniform(.004, .006), 1); push(force, rng.uniform(.085, .115), .009, rng.uniform(.4, .6))
    body = conv(force, board(.12, [(130, 1, .018), (310, .8, .012), (820, .45, .008), (2100, .22, .004)]))[:len(force)]
    dust = band(grit(np.zeros(len(force)), 85, .01, .2, .05, .35), 1500, 6500)
    return fade_out(small_room(norm(body, 1) + .2 * norm(dust, 1), .9, .3, 2800), .2)

def pumps(far):
    """Nagy szivattyúk: lassan lüktető, mély morajlás. Közelről a motorok zúgása és a szelepek csattogása is hallatszik."""
    s = 13.5; k = t(s); beat = .72 + .28 * np.sin(2 * np.pi * 2.25 * k) * slow(s, .8, .6, 1)
    x = norm(band(noise(s), 30, 66), 1) + .7 * np.sin(2 * np.pi * 36 * k) + .45 * np.sin(2 * np.pi * 48.5 * k + .6) + .3 * np.sin(2 * np.pi * 72 * k)
    x = norm(x * beat, 1)
    if far: return loop(band(x, 0, 130) + .12 * norm(band(noise(s), 90, 240), 1) * slow(s, 1.2, .3, 1))
    force = np.zeros(len(k))
    for i in range(int(s * 4.5) - 3): push(force, .05 + i / 4.5 + rng.uniform(-.006, .006), .004, rng.uniform(.5, 1))
    valve = conv(force, board(.2, [(190, 1, .03), (420, .7, .02), (930, .4, .012), (1800, .15, .006)]))[:len(k)]
    motor = sum(a * np.sin(2 * np.pi * f * k + p) for f, a, p in ((99, 1, 0), (148, .5, .8), (297, .4, 1.7), (594, .16, .3)))
    return loop(x + .3 * norm(valve, 1) + .16 * motor * slow(s, 1, .8, 1) + .14 * norm(band(noise(s), 300, 1600), 1) * beat)

def tape_noise():
    """Régi szalag alapzaja: sziszegés, hálózati brumm, apró recsegések."""
    s = 9.5; k = t(s); x = .6 * norm(band(noise(s), 500, 5200), 1) * slow(s, 5, .75, 1) + .13 * np.sin(2 * np.pi * 50 * k) + .16 * np.sin(2 * np.pi * 100 * k + .4)
    pops = band(grit(np.zeros(len(k)), 60, .1, s - .4, .3, 1), 700, 6000)
    return loop(x + .35 * norm(pops, 1))

def tape_wind():
    """Tekerés: a gyorsított beszéd magas, egymásba érő csipogása és a tekercsek surrogása."""
    s = 7.5; k = t(s); pitch = slow(s, 21, 900, 2500); talk = np.clip(slow(s, 17, -.7, 1), 0, 1) * np.clip(slow(s, 3.1, -.2, 1.2), 0, 1); phase = 2 * np.pi * np.cumsum(pitch) / SR
    chirp = (np.sin(phase) + .5 * np.sin(2.02 * phase) + .22 * np.sin(3.1 * phase)) * talk
    return loop(.6 * norm(band(chirp, 0, 4800), 1) + .3 * norm(band(noise(s), 700, 3800), 1) * (.75 + .25 * np.sin(2 * np.pi * 13 * k)))

def tape_click():
    """A magnó nagy gombja: benyomódik, és a szerkezet utánakattan."""
    s = .4; force = np.zeros(int(s * SR)); push(force, .004, .003, .5); push(force, .05, .0022, 1); push(force, .085, .002, .35)
    return fade_out(conv(force, board(.12, [(240, 1, .016), (690, .8, .01), (1650, .55, .006), (3300, .25, .004)]))[:len(force)], .08)

def fuse_switch():
    """A kapcsolótábla karja: súlyos rugós csattanás a lemezszekrényen."""
    s = .6; force = np.zeros(int(s * SR)); push(force, .004, .003, .4); push(force, .045, .002, 1); push(force, .07, .002, .3)
    return fade_out(small_room(norm(conv(force, board(.12, [(330, 1, .014), (1100, .8, .008), (2600, .4, .005)]))[:len(force)], 1) + .4 * norm(conv(force, sheet(.4, 210, .05))[:len(force)], 1), .5, .2, 3200), .15)

def fuse_trip():
    """Lecsapódó főbiztosíték: ívhúzás sercegése, nagy csattanás, a lemez utánadöng."""
    s = 1.1; force = np.zeros(int(s * SR)); push(force, .06, .002, 1); push(force, .085, .003, .55)
    arc = band(noise(s), 1500, 9000) * np.exp(-((t(s) - .045) / .022) ** 2)
    return fade_out(small_room(norm(conv(force, board(.2, [(150, 1, .03), (470, .8, .015), (1500, .5, .008)]))[:len(force)], 1) + .6 * norm(conv(force, sheet(.7, 118, .1))[:len(force)], 1) + .45 * norm(arc, 1), .8, .28, 3400), .25)

def pencil():
    """Ceruza a falra feszített térképen: egy hosszú, körbefutó vonás."""
    s = .85; k = t(s); stroke = np.interp(k, [0, .04, .3, .5, .72, .8, s], [0, 1, .7, 1, .8, 0, 0])
    return fade_out(band(noise(s), 1300, 5200) * stroke * slow(s, 55, .35, 1) + .12 * band(noise(s), 180, 520) * stroke, .05)

def cart_roll():
    """Elszabadult csille: a kerék koccan, egyre gyorsabban dübörög a sínen, a teknő zörög rajta."""
    s = 1.7; k = t(s); n = len(k); speed = (k / s) ** .8; force = np.zeros(n); at = .02; step = .3
    while at < s - .02:
        push(force, at, .003, .3 + .7 * at / s); push(force, min(at + step * .35, s - .02), .003, .2 + .5 * at / s)
        at += step; step = max(.055, step * .8)
    wheels = norm(conv(force, sheet(.5, 128, .07))[:n], 1); low = norm(band(noise(s), 32, 190), 1)[:n] * speed; rattle = norm(band(noise(s), 900, 4200), 1)[:n] * speed ** 2 * slow(s, 24, .1, 1)[:n]
    return small_room(.8 * wheels * (.35 + .65 * speed) + .6 * low + .2 * rattle, .9, .2, 3200)[:n]

def cart_crash():
    """A csille az ütközőbaknak csapódik: mély ütés, hosszan kongó vasteknő, utána szétguruló, csörrenő darabok."""
    s = 4.2; n = int(s * SR); hit = np.zeros(n); bits = np.zeros(n)
    push(hit, .004, .004, 1); push(hit, .11, .006, .5); push(hit, .29, .008, .25)
    for i in range(14): push(bits, .3 + 1.5 * (i / 14) ** 1.3 + rng.uniform(0, .05), .002, rng.uniform(.3, 1) * (1 - i / 16))
    body = norm(conv(hit, sheet(2.6, 71, .75))[:n], 1); clang = norm(conv(hit, sheet(1.6, 233, .42))[:n], 1); thud = np.sin(2 * np.pi * 42 * t(s)) * np.exp(-t(s) / .16)
    tinkle = norm(conv(bits, sheet(.5, 540, .06))[:n], 1)
    return fade_out(small_room(.75 * body + .5 * clang + .7 * thud + .16 * tinkle, 1.8, .3, 3600), .8)

def crackle(sec, rate, gain, lo=900, hi=7000):
    """Pattogás: sűrű, apró csattanások, néha egy-egy nagyobb."""
    x = np.zeros(int(sec * SR))
    for _ in range(int(sec * rate)):
        n = rng.integers(60, 900); i = rng.integers(0, len(x) - n)
        x[i:i + n] += rng.standard_normal(n) * np.exp(-np.linspace(0, rng.uniform(6, 12), n)) * min(3, rng.exponential(gain))
    return band(x, lo, hi)

def blaze(near):
    """Égő ház: a huzat mély morajlása, fölötte a lángok lobogása és a pattogás. Messziről csak a mélye hallatszik."""
    sec = 15.5; low = band(noise(sec), 32, 130); low /= low.std()
    roar = band(noise(sec), 130, 620); roar /= roar.std()
    hiss = band(noise(sec), 1500, 5200); hiss /= hiss.std()
    flap = slow(sec, 7, .45, 1) * slow(sec, 1.1, .6, 1)
    x = low * slow(sec, 1.5, .55, 1) + (.55 if near else .22) * roar * flap + (.1 if near else .015) * hiss * flap ** 2
    return loop(x + (crackle(sec, 26, .8) * 2.2 if near else crackle(sec, 7, .5, 300, 1500) * 1.2))

def beam_crack():
    """Gerenda: recsegés, ahogy enged, majd a törés tompa ütése."""
    s = 2.4; x = np.zeros(int(s * SR)); at = .05
    while at < .75:
        push(x, at, rng.uniform(.0006, .002), rng.uniform(.15, .5)); at += rng.exponential(.07)
    for k in range(3): push(x, .8 + k * rng.uniform(.012, .03), .0012 + .002 * k, rng.uniform(.8, 1.5))
    push(x, .9, .012, 2.2)
    body = board(.5, [(70, .9, .12), (160, .8, .08), (420, .6, .04), (1100, .45, .018), (2800, .2, .008)])
    y = conv(x, body)[:len(x)]
    fall = crackle(s, 30, .5, 500, 5000) * np.interp(t(s), [0, .8, .95, s], [0, .1, .6, 0])
    return fade_out(small_room(y / (np.abs(y).max() + 1e-9) + .25 * fall, .6, .18, 1800), .2)

def beam_fall():
    """Leszakadó födém: nagy törés, zuhanó deszkák és gerendák, lent tompa dobbanás, utána pergő törmelék és felcsapó láng."""
    s = 4.6; n = int(s * SR); k = t(s); snap = np.zeros(n); wood = np.zeros(n); deep = np.zeros(n)
    for i in range(7): push(snap, .03 + i * rng.uniform(.012, .035), .001 + .0008 * i, rng.uniform(.7, 1.6))
    push(snap, .2, .01, 2.4)
    for i in range(22): push(wood, .3 + 1.5 * (i / 22) ** 1.2 + rng.uniform(0, .07), rng.uniform(.0015, .006), rng.uniform(.25, 1) * (1 - i / 30))
    for at, g in ((.62, 1), (.78, .7), (1.05, .45), (1.42, .25)): push(deep, at, .02, g)
    crack = norm(conv(snap, board(.6, [(62, .9, .16), (150, .9, .09), (410, .7, .045), (1150, .5, .02), (2900, .25, .009)]))[:n], 1)
    planks = norm(conv(wood, board(.35, [(185, .9, .06), (460, .8, .035), (980, .5, .02), (2100, .25, .01)]))[:n], 1)
    thud = norm(conv(deep, board(.9, [(38, 1, .3), (64, .8, .2), (112, .4, .1)]))[:n], 1)
    dust = norm(band(noise(s), 300, 3200), 1)[:n] * np.interp(k, [0, .5, .8, 1.6, s], [0, .1, 1, .35, 0])
    whoosh = norm(band(noise(s), 50, 420), 1)[:n] * np.interp(k, [0, .6, 1.3, 2.4, s], [0, .1, 1, .5, 0])
    grit = crackle(s, 34, .6, 700, 6500)[:n] * np.interp(k, [0, .7, 1.1, 2.6, s], [0, .3, 1, .35, 0])
    return fade_out(small_room(.85 * crack + .6 * planks + .95 * thud + .16 * dust + .4 * whoosh + .3 * norm(grit, 1), 1.2, .22, 2600)[:n], .7)

RECORDED = Path(__file__).resolve().parent.parent / 'assets-src' / 'audio'
def recording(folder):
    """Az `assets-src/audio/<folder>` egyetlen felvétele, egy csatornán."""
    import aud  # a Blender saját hangkönyvtára
    found = sorted(f for f in (RECORDED / folder).glob('*') if f.suffix.lower() in ('.wav', '.flac', '.ogg', '.mp3', '.aif', '.aiff')) if (RECORDED / folder).is_dir() else []
    if not found: return None
    if len(found) > 1: print(f'{folder}: több felvétel is van, ezt használom: {found[0].name}', file=sys.stderr)
    x = np.asarray(aud.Sound.file(str(found[0])).resample(SR, 3).data(), dtype=np.float64)
    return x.mean(axis=1) if x.ndim > 1 else x

def bouts(x, count, shortest=.3, longest=2.2, gap=.3):
    """A felvétel `count` leghangosabb rohama, a csendeknél elvágva; a túl hosszú a leghalkabb pontján válik ketté."""
    hop = SR // 100; level = np.sqrt(np.convolve(x ** 2, np.ones(hop * 3) / (hop * 3), 'same')[::hop])
    loud = np.flatnonzero(level > level.max() * .06); parts = [[loud[0], loud[0]]]
    for i in loud:
        if i - parts[-1][1] > gap * 100: parts.append([i, i])
        parts[-1][1] = i
    done = []
    while parts:
        a, b = parts.pop(0)
        if b - a <= longest * 100: done.append((a, b)); continue
        lo, hi = a + int(.9 * 100), min(a + int(longest * 100), b - int(shortest * 100)); cut = lo + int(np.argmin(level[lo:hi])) if hi > lo else (a + b) // 2
        done.append((a, cut)); parts.insert(0, [cut, b])
    done = [p for p in done if p[1] - p[0] >= shortest * 100]
    best = sorted(sorted(done, key=lambda p: -level[p[0]:p[1]].max())[:count])
    return [fade_out(x[max(0, a - 2) * hop:(b + 8) * hop] * np.minimum(np.arange(len(x[max(0, a - 2) * hop:(b + 8) * hop])) / (.008 * SR), 1), .06) for a, b in best]

def cough(which):
    """Valódi köhögés: a letöltött felvétel rohamai. Felvétel nélkül a meglévő fájl marad."""
    x = recording('cough')
    if x is None: return None
    found = bouts(band(x, 70, 16000), 4)
    return found[which % len(found)]

def breath_smoke():
    """Ziháló, sípoló lélegzet a füstben, folyamatosan."""
    sec = 12; n = int(sec * SR); k = t(sec); cycle = 2.0; ph = (k % cycle) / cycle
    into = np.interp(ph, [0, .06, .3, .4, 1], [0, 1, .75, 0, 0]); out = np.interp(ph, [0, .44, .54, .85, 1], [0, 0, 1, .2, 0])
    x = band(noise(sec), 700, 3000) * into * 1.1 + band(noise(sec), 350, 1700) * out
    return (x + .12 * np.sin(2 * np.pi * np.cumsum(620 + 60 * slow(sec, 3, -1, 1)) / SR) * into * slow(sec, 2, .2, 1) * np.abs(x).max() * .3)[:n]

def phone_ring():
    """Régi, mechanikus telefoncsengő: a kalapács másodpercenként 25-ször, felváltva üt két harangot, aztán a harangok kizengenek."""
    s = 2.9; y = np.zeros(int(s * SR)); box = np.zeros(len(y))
    for f, shift in ((1180, 0), (1415, .02)):
        hit = np.zeros(len(y)); at = .02 + shift
        while at < 1.35:
            push(hit, at, .0005, rng.uniform(.75, 1)); push(box, at, .0008, .5); at += .04 * rng.uniform(.985, 1.015)
        bell = modes(1.6, [(f, 1, .42), (f * 1.004, .4, .36), (f * 2.41, .55, .16), (f * 3.9, .3, .08), (f * 5.7, .14, .04)], 0)
        y += norm(conv(hit, bell)[:len(y)], 1)
    case = norm(conv(box, board(.07, [(310, .8, .014), (780, 1, .009), (1650, .5, .005)]))[:len(y)], 1)
    return fade_out(small_room(y + .22 * case, .4, .14, 4200)[:len(y)], .5)

def line_break():
    """A vonal recsegve megszakad: sűrűsödő sercegés, két kattanás, aztán süket csend."""
    s = 2.6; k = t(s); force = np.zeros(len(k)); at = .02
    while at < 1.25:
        push(force, at, rng.uniform(.0002, .0009), rng.exponential(.5)); at += rng.exponential(.03) * (1.5 - at) + .001
    for at, v in ((1.27, 1.6), (1.36, 1)): push(force, at, .0016, v)
    hiss = band(noise(s)[:len(k)], 500, 2600) * np.interp(k, [0, .8, 1.25, 1.3, s], [.15, .5, 1, 0, 0]) * (.4 + .6 * (slow(s, 18, 0, 1)[:len(k)] > .5))
    return fade_out(telephone(norm(conv(force, board(.05, [(700, .8, .007), (1500, 1, .004)]))[:len(k)], 1) + .3 * norm(hiss, 1)), .1)

SOUNDS = {
    'phone_ring': (phone_ring, .7), 'line_break': (line_break, .55),
    'blaze_far': (lambda: blaze(False), .75), 'blaze_near': (lambda: blaze(True), .8), 'breath_smoke': (breath_smoke, .4),
    'cart_roll': (cart_roll, .7), 'cart_crash': (cart_crash, .95),
    'pumps_near': (lambda: pumps(False), .75), 'pumps_far': (lambda: pumps(True), .7), 'tape_noise': (tape_noise, .4), 'tape_wind': (tape_wind, .5), 'tape_click': (tape_click, .6), 'fuse_switch': (fuse_switch, .65), 'fuse_trip': (fuse_trip, .85), 'pencil': (pencil, .4),
    'forest_wind': (forest_wind, .5), 'mercury_hum': (mercury_hum, .35), 'stove_iron': (stove_iron, .55), 'iron_door': (iron_door, .7), 'container_door': (container_door, .6),
    'ladder': (ladder, .65), 'dial_click': (dial_click, .4), 'box_open': (box_open, .55), 'attic_wind': (attic_wind, .5),
    'lock_turn': (lock_turn, .7), 'cellar_door': (cellar_door, .75), 'wardrobe': (wardrobe, .45),
    'plow_loop': (plow, .7), 'lamp_light': (lamp_light, .5), 'lamp_out': (lamp_out, .5),
    'ruler': (ruler, .4),
    'doorbell': (doorbell, .7), 'phone_line': (phone_line, .5), 'phone_cut': (phone_cut, .5), 'carbide_hiss': (carbide_hiss, .4), 'cup_down': (cup_down, .6),
    'engine_loop': (engine, .6), 'wheel_spin': (wheel_spin, .55), 'car_door': (car_door, .8), 'sms_beep': (sms_beep, .5),
    'wind_out': (lambda: wind(21.5, 900), .55), 'wind_in': (lambda: wind(21.5, 260), .4), 'fire_loop': (lambda: fire(17.5), .7),
    'clock_loop': (clock, .35), 'radio_loop': (radio, .4), 'rumble': (rumble, .9), 'glass_rattle': (glasses, .4),
    'breath': (breath, .3), 'ice_crack': (ice_crack, .75),
    'door_close': (door_close, .8),
    'door_locked': (lambda: np.concatenate([thud(60)[:7000], thud(60)[:7000]]), .6),
    'light_switch': (click, .5),
    'align_hum': (lambda: loop(sum(np.sin(2 * np.pi * f * t(9)) for f in (110, 110.5, 165)) * slow(9, 1, .7, 1)), .3),
}
for i in range(1, 4): SOUNDS[f'knock_pipe_{i}'] = (lambda i=i: knock(i), .95)
for i in range(1, 4): SOUNDS[f'knock_boom_{i}'] = (lambda i=i: knock_boom(i), .9)
for i in range(1, 7):
    SOUNDS[f'steps_snow_{i}'] = (snow_step, .5)
    SOUNDS[f'steps_wood_{i}'] = (lambda: step('wood'), .5)
    SOUNDS[f'steps_stone_{i}'], SOUNDS[f'steps_mud_{i}'] = (stone_step, .5), (mud_step, .5)
    SOUNDS[f'steps_tile_{i}'] = (lambda: step('tile'), .5)
for i in range(1, 4): SOUNDS[f'page_{i}'], SOUNDS[f'roof_creak_{i}'] = (page, .35), (roof_creak, .5)
for i in range(1, 5): SOUNDS[f'steps_metal_{i}'] = (metal_step, .5)
for i in range(1, 7): SOUNDS[f'steps_concrete_{i}'] = (concrete_step, .5)
for i in range(1, 5): SOUNDS[f'steps_plank_{i}'], SOUNDS[f'drip_{i}'] = (plank_step, .5), (drip, .5)
SOUNDS['tunnel_air'], SOUNDS['pipe_hum'] = (tunnel_air, .5), (pipe_hum, .6)
for i in range(1, 4): SOUNDS[f'mask_in_{i}'], SOUNDS[f'mask_out_{i}'] = (mask_in, .5), (mask_out, .5)
for i in range(1, 4): SOUNDS[f'door_open_{i}'] = (door_open, .5)
for i in range(1, 4): SOUNDS[f'beam_crack_{i}'] = (beam_crack, .85)
SOUNDS['beam_fall'] = (beam_fall, .9)
for i in range(1, 5): SOUNDS[f'cough_{i}'] = (lambda i=i: cough(i - 1), .8)

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    wanted = tuple(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:])
    chosen = [n for n in SOUNDS if not wanted or n.startswith(wanted)]
    for name in chosen:
        rng = np.random.default_rng(zlib.crc32(name.encode()))  # hangonként kötött véletlen: külön is ugyanaz lesz
        make, peak = SOUNDS[name]; x = make()
        if x is None: print(f'{name}: nincs hozzá felvétel (ASSETS.md), a meglévő fájl marad', file=sys.stderr)
        else: save(name, x, peak)
    print(f'{len(chosen)} hang kész: {OUT}', file=sys.stderr)
