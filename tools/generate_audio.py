"""Ideiglenes hangok előállítása (saját szintézis, külső felvétel nélkül).
Futtatás: python tools/generate_audio.py   Kell hozzá: numpy, scipy, ffmpeg.
Felülírja a public/audio azonos nevű fájljait!"""
import subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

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

def knock(i):
    s = 1.6; x = np.zeros(int(s * SR))
    for f, a, d in [(196, 1, 9), (437, .7, 12), (811, .5, 17), (1370, .3, 25), (2240, .15, 38)]:
        f *= 1 + 0.012 * (i - 2); x += a * np.sin(2 * np.pi * f * t(s) + rng.uniform(0, 6)) * np.exp(-d * t(s))
    x += filt(noise(s), 'low', 1800) * np.exp(-140 * t(s)) * 1.5
    x[:40] *= np.linspace(0, 1, 40)
    return room(x, 1.8, 1100, 0.8)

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

def step(kind):
    if kind == 'snow':
        n = .34; x = filt(noise(n), 'band', [500, 4500]) * np.interp(t(n), [0, .05, .16, .22, n], [0, .8, .35, .7, 0])
        return x * (rng.uniform(0, 1, len(x)) > .55)
    n = .28; lo, hi, d = (70, 420, 28) if kind == 'wood' else (150, 1900, 48)
    x = filt(noise(n), 'band', [lo, hi]) * np.exp(-d * t(n))
    x += .25 * filt(noise(n), 'high', 2500) * np.exp(-90 * t(n))
    return room(x, .25, 2500, .35)

def creak(sec, f0, f1):
    f = np.linspace(f0, f1, int(sec * SR)) * slow(sec, 9, .9, 1.1); ph = np.cumsum(f) / SR
    grain = np.maximum(0, np.sin(2 * np.pi * ph)) ** 12
    return filt(grain * slow(sec, 7, .1, 1), 'band', [300, 3200]) * np.sin(np.linspace(0, np.pi, len(ph)))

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
    """Csendes éj (F. X. Gruber, 1818, közkincs), saját szintetizált feldolgozás."""
    G, A, E, D2, B, C2, F2, E2 = 67, 69, 64, 74, 71, 72, 77, 76; G2, F, D, C = 79, 65, 62, 60
    phrase = [(G, 1.5), (A, .5), (G, 1), (E, 3)]
    song = phrase * 2 + [(D2, 2), (D2, 1), (B, 3), (C2, 2), (C2, 1), (G, 3)]
    song += ([(A, 2), (A, 1), (C2, 1.5), (B, .5), (A, 1)] + phrase) * 2
    song += [(D2, 2), (D2, 1), (F2, 1.5), (D2, .5), (B, 1), (C2, 3), (E2, 3), (C2, 1), (G, 1), (E, 1), (G, 1.5), (F, .5), (D, 1), (C, 6)]
    beat = .78; total = sum(d for _, d in song) * beat + 3; x = np.zeros(int(total * SR)); pos = 0
    for note, dur in song:
        n = dur * beat + 1.2; i = int(pos * SR); f = 440 * 2 ** ((note - 69) / 12); y = t(n)
        tone = sum(a * np.sin(2 * np.pi * f * h * y + 1.2 * np.sin(2 * np.pi * .7 * y)) for h, a in ((1, 1), (2, .35), (3, .2), (5, .05)))
        seg = tone * np.minimum(y / .02, 1) * np.exp(-1.5 * y); seg = seg[:len(x) - i]; x[i:i + len(seg)] += seg; pos += dur * beat
    x = np.tanh(norm(filt(x, 'band', [350, 2800], 3), 1.4))
    hiss = filt(noise(len(x) / SR), 'band', [900, 5000])[:len(x)] * slow(len(x) / SR, 2, .02, .07)
    return loop(x + hiss, .5)

SOUNDS = {
    'wind_out': (lambda: wind(21.5, 900), .55), 'wind_in': (lambda: wind(21.5, 260), .4), 'fire_loop': (lambda: fire(17.5), .7),
    'clock_loop': (clock, .35), 'radio_loop': (radio, .6), 'rumble': (rumble, .9), 'glass_rattle': (glasses, .4),
    'door_open': (lambda: creak(1.3, 60, 130), .5), 'breath': (breath, .3),
    'door_close': (lambda: np.concatenate([creak(.5, 110, 70) * .3, thud()]), .8),
    'door_locked': (lambda: np.concatenate([thud(60)[:7000], thud(60)[:7000]]), .6),
    'light_switch': (click, .5),
    'align_hum': (lambda: loop(sum(np.sin(2 * np.pi * f * t(9)) for f in (110, 110.5, 165)) * slow(9, 1, .7, 1)), .3),
}
for i in range(1, 4): SOUNDS[f'knock_pipe_{i}'] = (lambda i=i: knock(i), .9)
for k in ('snow', 'wood', 'tile'):
    for i in range(1, 7): SOUNDS[f'steps_{k}_{i}'] = (lambda k=k: step(k), .5)

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name, (make, peak) in SOUNDS.items(): save(name, make(), peak)
    print(f'{len(SOUNDS)} hang kész: {OUT}', file=sys.stderr)
