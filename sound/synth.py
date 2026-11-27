# sonocyte soundtrack: 96 BPM, one bar = 2.5 s, so every bar is one camera station of the 25 s loop.
# loop: the levitator hums, colour pours through the cell, six stations, the drop is walked node to node
# and back, then home. G minor, a heavy 808 under it all, glass bells for the colour, sonar pings for the steps.
#
#   python3 sound/synth.py          # writes sound/sonocyte.wav, and sound/sonocyte.mp3 if ffmpeg is there
#   python3 sound/synth.py 8        # the same with 8 dB of drive into the limiter (default 7)
#
# Every sound is made here from sines, saws and noise. Needs numpy and scipy.
import os, sys, wave, shutil, subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
from scipy.ndimage import minimum_filter1d, uniform_filter1d

HERE = os.path.dirname(os.path.abspath(__file__))

SR = 44100
BPM = 96
BEAT = 60 / BPM          # 0.625 s
BAR = 4 * BEAT           # 2.5 s
STEP = BEAT / 4          # one 16th
LOOP = 25.0
N_LOOPS = 4              # render A B A B, keep the second half, so tails wrap round the seam
DUR = LOOP * N_LOOPS
N = int(DUR * SR)
rng = np.random.default_rng(42)

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def sec(t): return int(round(t * SR))

# ---------- buses (stereo) ----------
def bus(): return np.zeros((2, N))
DRY, VERB, DELAY, SUB, DUCK = bus(), bus(), bus(), np.zeros(N), bus()

def place(buf, sig, t, pan=0.0, gain=1.0):
    """add a mono signal at time t with equal power pan into a stereo bus"""
    i = sec(t)
    if i >= N or i + len(sig) <= 0: return
    a, b = max(0, i), min(N, i + len(sig))
    s = sig[a - i:b - i] * gain
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[0, a:b] += s * l * 1.4142
    buf[1, a:b] += s * r * 1.4142

def place_mono(buf, sig, t, gain=1.0):
    i = sec(t)
    a, b = max(0, i), min(N, i + len(sig))
    if a < b: buf[a:b] += sig[a - i:b - i] * gain

def tt(d): return np.arange(int(d * SR)) / SR

def sos(kind, f, order=2, fs=SR):
    return butter(order, f, btype=kind, fs=fs, output='sos')

def filt(x, kind, f, order=2): return sosfilt(sos(kind, f, order), x)

def sweep_filter(x, kind, f_of_t, block=128, order=2):
    """time varying butterworth, coefficients changed per block, state carried over"""
    y = np.zeros_like(x)
    zi = None
    for a in range(0, len(x), block):
        f = float(np.clip(f_of_t(a / SR), 20, SR * 0.45))
        s = sos(kind, f if kind in ('lowpass', 'highpass') else [f * 0.8, f * 1.25], order)
        if zi is None: zi = np.zeros((s.shape[0], 2))
        y[a:a + block], zi = sosfilt(s, x[a:a + block], zi=zi)
    return y

def polyblep_saw(freq, dur, phase0=0.0):
    n = int(dur * SR)
    f = np.full(n, freq) if np.isscalar(freq) else freq[:n]
    dt = f / SR
    ph = (phase0 + np.cumsum(dt)) % 1.0
    y = 2 * ph - 1
    m1 = ph < dt
    x = ph[m1] / dt[m1]; y[m1] -= x + x - x * x - 1
    m2 = ph > 1 - dt
    x = (ph[m2] - 1) / dt[m2]; y[m2] -= x * x + x + x + 1
    return y

def sat(x, d): return np.tanh(d * x) / np.tanh(d)

# ---------- harmony: A minor, i VI VII V. roots in octave 1 sit between 41 and 55 Hz ----------
CH = {
    'Gm': (31, [55, 58, 62, 67]),
    'Eb': (27, [51, 55, 58, 62]),
    'Bb': (34, [53, 58, 62, 65]),
    'F':  (29, [53, 57, 60, 65]),
    'D':  (26, [50, 54, 57, 62]),
}
BARS = ['Gm', 'Gm', 'Eb', 'Bb', 'F', 'Gm', 'Eb', 'Gm', 'Bb', 'D']   # 10 bars per loop

# ---------- drums ----------
def kick(vel=1.0):
    d = tt(0.55)
    f = 46 + 120 * np.exp(-d / 0.035) + 30 * np.exp(-d / 0.006)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-d / 0.20)
    click = filt(rng.standard_normal(len(d)), 'bandpass', [1800, 7000]) * np.exp(-d / 0.0035) * 0.8
    return sat(body * 1.1 + click, 1.6) * vel

def snare(vel=1.0):
    d = tt(0.6)
    body = np.sin(2 * np.pi * 185 * d + 2.5 * np.exp(-d / 0.01)) * np.exp(-d / 0.09) * 0.7
    nz = filt(rng.standard_normal(len(d)), 'bandpass', [1200, 7500]) * np.exp(-d / 0.16)
    clap = np.zeros(len(d))
    for k, o in enumerate([0, 0.011, 0.023]):
        i = sec(o); seg = filt(rng.standard_normal(len(d) - i), 'bandpass', [900, 3500]) * np.exp(-d[:len(d) - i] / (0.012 if k < 2 else 0.07))
        clap[i:] += seg * 0.7
    return (body + nz * 0.8 + clap * 0.6) * vel

def hat(vel=1.0, open_=False):
    d = tt(0.35 if open_ else 0.08)
    x = filt(rng.standard_normal(len(d)), 'highpass', 7200, 4)
    return x * np.exp(-d / (0.11 if open_ else 0.022)) * vel

# ---------- 808: pitched sub hit, held until the next note, a little drive for small speakers ----------
def bass808(root, dur, slide_from=None):
    d = tt(dur + 0.03)
    f0 = mtof(root)
    f = f0 * (1 + 0.85 * np.exp(-d / 0.018))
    if slide_from is not None:
        f = f * (1 + (mtof(slide_from) / f0 - 1) * np.exp(-d / 0.05))
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(1, d / 0.003) * np.exp(-d / 1.6)
    env *= np.clip((dur + 0.03 - d) / 0.03, 0, 1)          # short release into the next note
    s = np.sin(ph) * env
    grit = filt(sat(s * 1.0, 3.6), 'lowpass', 1500)          # harmonics you can hear on a phone
    return s * 0.8 + grit * 0.55

# ---------- reese: two detuned saws and a sub saw, filter breathing, driven ----------
def reese(root, dur, lfo_rate=0.8, bright=1.0):
    f0 = mtof(root + 12)
    x = (polyblep_saw(f0 * 2 ** (0.14 / 12), dur, 0.1) + polyblep_saw(f0 * 2 ** (-0.14 / 12), dur, 0.6)
         + 0.6 * polyblep_saw(f0 / 2, dur, 0.3))
    x = sweep_filter(x, 'lowpass', lambda s: (260 + 700 * bright * (0.5 - 0.5 * np.cos(2 * np.pi * lfo_rate * s))), order=4)
    d = tt(dur)
    env = np.minimum(1, d / 0.02) * np.clip((dur - d) / 0.06, 0, 1)
    return sat(x * 0.6, 2.0) * env

# ---------- pad: saw stack, dark, slow filter ----------
def pad(notes, dur, cutoff=900):
    out = np.zeros(int(dur * SR))
    for m in notes:
        for det in (-0.09, 0.0, 0.11):
            out += polyblep_saw(mtof(m) * 2 ** (det / 12), dur, rng.random())
    out = sweep_filter(out, 'lowpass', lambda s: cutoff * (0.75 + 0.25 * np.sin(2 * np.pi * s / dur)), order=2)
    d = tt(dur)
    env = np.minimum(1, d / 0.35) * np.clip((dur - d) / 0.4, 0, 1)
    return out * env / (len(notes) * 3)

# ---------- FM pluck and bell ----------
def fm(freq, dur, ratio=2.0, index=3.0, decay=0.22, idx_decay=0.08):
    d = tt(dur)
    mod = np.sin(2 * np.pi * freq * ratio * d) * index * np.exp(-d / idx_decay)
    return np.sin(2 * np.pi * freq * d + mod) * np.exp(-d / decay) * np.minimum(1, d / 0.002)

# ---------- effects ----------
def whoosh(dur, f0, f1, curve=2.0):
    x = rng.standard_normal(int(dur * SR))
    y = sweep_filter(x, 'bandpass', lambda s: f0 * (f1 / f0) ** ((s / dur) ** curve), block=256)
    d = tt(dur)
    return y * np.sin(np.pi * np.clip(d / dur, 0, 1)) ** 1.5

def riser(dur):
    x = rng.standard_normal(int(dur * SR))
    y = sweep_filter(x, 'bandpass', lambda s: 300 * (9000 / 300) ** ((s / dur) ** 1.6), block=256)
    d = tt(dur)
    tone = polyblep_saw(110 * 2 ** (np.linspace(0, 2, len(d))), dur) * 0.15
    tone = filt(tone, 'lowpass', 2500)
    return (y + tone) * (d / dur) ** 2.2

def ping(f, dur=1.4):
    d = tt(dur)
    x = np.sin(2 * np.pi * f * d + 0.6 * np.sin(2 * np.pi * f * 2.01 * d) * np.exp(-d / 0.05)) * np.exp(-d / 0.45)
    return x * np.minimum(1, d / 0.003)
def shimmer(dur, base=6200):
    d = tt(dur)
    x = sum(np.sin(2 * np.pi * (base * (1 + 0.013 * k)) * d + rng.random() * 6) * (0.6 + 0.4 * np.sin(2 * np.pi * (0.4 + 0.2 * k) * d)) for k in range(6))
    return filt(x, 'bandpass', [4500, 10000]) / 6
def glide(f0, f1, dur):
    d = tt(dur)
    f = f0 * (f1 / f0) ** (d / dur)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * d / dur) ** 1.5

kicks = []
def build_loop(L, variant):
    global rng
    rng = np.random.default_rng(200 + variant)      # the same pass sounds the same every time, so the seam is exact
    T = L * LOOP
    # the levitator's hum under the whole loop: a high shimmer and a soft drone on G
    sh = shimmer(LOOP + 0.5); place(DRY, sh, T, -0.2, 0.05); place(DRY, sh[::-1].copy(), T, 0.2, 0.05)
    # bar 0: colour pours through the cell, a fall of glass bells into the drop at 2.5 s
    root, notes = CH['Gm']
    p0 = pad([n - 12 for n in notes[:3]] + [notes[3]], 2.7, 700); place(DUCK, p0, T, 0, 0.55); place(VERB, p0, T, 0, 0.16)
    place_mono(SUB, bass808(root, 2.4), T + 0.05, 0.55)
    bells = [79, 74, 70, 67, 74, 70, 67, 62, 70, 67, 62, 58]
    for k, m in enumerate(bells):
        tb = T + 0.45 + k * 0.16
        bl = fm(mtof(m), 1.2, 3.5, 2.4, 0.55, 0.12)
        pan = -0.7 + 1.4 * k / len(bells)
        place(DRY, bl, tb, pan, 0.11); place(VERB, bl, tb, pan, 0.1); place(DELAY, bl, tb, pan, 0.05)
    sw = whoosh(2.1, 6000, 500, 1.2); place(DRY, sw, T + 0.4, 0, 0.18); place(VERB, sw, T + 0.4, 0, 0.12)
    r = riser(1.2); place(DRY, r, T + 1.3, 0, 0.2)

    for b in range(1, 10):
        t0 = T + b * BAR
        name = BARS[b]
        root, notes = CH[name]
        run = b in (7, 8)
        ret = b == 9
        pd = pad([n - 12 for n in notes[:3]] + [notes[3]], BAR + 0.25, 1500 if run else 1000)
        place(DUCK, pd, t0, 0, 0.62); place(VERB, pd, t0, 0, 0.16)
        # a sonar ping on every station change
        if b <= 7:
            pg = ping(mtof(notes[3] + 12)); place(DRY, pg, t0, 0.5 if b % 2 else -0.5, 0.1); place(VERB, pg, t0, 0, 0.14)
        if ret:
            place_mono(SUB, bass808(root, BAR - 0.1), t0, 0.7)
            dl = whoosh(1.4, 5000, 200, 0.7); place(DRY, dl, t0, 0, 0.16); place(VERB, dl, t0, 0, 0.18)
            for k, m in enumerate([62, 66, 69, 74]):
                bl = fm(mtof(m), 1.6, 3.5, 2.0, 0.8, 0.15); place(DRY, bl, t0 + 0.6 + k * 0.3, -0.3 + 0.2 * k, 0.07); place(VERB, bl, t0 + 0.6 + k * 0.3, 0, 0.1)
            continue
        # drums: a broken half time on the stations, busier on the run
        kpat = [0, 6, 10] if not run else [0, 3, 6, 10, 13]
        spat = [8] if not run else [4, 12]
        for s_ in kpat:
            kicks.append(t0 + s_ * STEP)
            place(DRY, kick(1.0 if s_ == 0 else 0.82), t0 + s_ * STEP, 0, 0.9)
        for s_ in spat:
            sn = snare(1.0); place(DRY, sn, t0 + s_ * STEP, 0, 0.72); place(VERB, sn, t0 + s_ * STEP, 0, 0.3)
        if not run and b % 2 == 1: place(DRY, snare(0.3), t0 + 15 * STEP, -0.1, 0.4)
        for s_ in range(16):
            v = [0.55, 0.22, 0.38, 0.28][s_ % 4] * rng.uniform(0.85, 1.1)
            place(DRY, hat(v), t0 + s_ * STEP + rng.uniform(-0.003, 0.003), 0.3 * np.sin(s_ * 0.7), 0.5)
            if (run or b in (4, 6)) and s_ % 8 == 6:          # triplet roll into the next beat
                for q in range(3): place(DRY, hat(0.22 + 0.08 * q), t0 + (s_ + 1 + q / 3) * STEP, -0.25, 0.45)
        if b in (2, 5) or run: place(DRY, hat(0.35, True), t0 + 14 * STEP, 0.35, 0.4)
        # 808 on the kicks; a slide up an octave into the last hit of every other bar
        hits = [0, 6, 10]
        for k, s_ in enumerate(hits):
            nxt = hits[k + 1] if k + 1 < len(hits) else 16
            dur = (nxt - s_) * STEP
            note = root + 12 if (s_ == 10 and b % 2 == 0) else root
            place_mono(SUB, bass808(note, dur, root if note != root else None), t0 + s_ * STEP, 0.8)
        # the run: the drop is walked one node right, two left, one right; each step a glide and a growl
        if run or (variant == 1 and b == 6):
            rz = reese(root, BAR, 0.8 if run else 0.5, 1.0 if run else 0.6)
            place(DUCK, rz, t0, -0.15, 0.24); place(DUCK, rz, t0 + 0.012, 0.15, 0.24)
        # the arp: glass bells on the chord, eighths first, sixteenths from bar 3, an octave up on the run
        arp = notes + [notes[1] + 12, notes[2] + 12]
        order = [0, 3, 1, 4, 2, 5, 3, 1]
        div = 2 if (b <= 2 and variant == 0) else 1
        for s_ in range(0, 16, div):
            m = arp[order[(s_ // div) % len(order)]] + 12 + (12 if run and s_ % 4 == 2 else 0)
            pl = fm(mtof(m), 0.5, 3.5, 1.6 if not run else 2.4, 0.2, 0.06)
            pan = 0.5 * np.sin(s_ * 0.9 + b)
            g = 0.1 * (1.15 if s_ % 4 == 0 else 0.85)
            place(DUCK, pl, t0 + s_ * STEP, pan, g); place(DELAY, pl, t0 + s_ * STEP, pan, g * 0.7)
        # second pass: a slow lead over the middle stations
        if variant == 1 and b in (3, 4, 5, 6):
            mel = {3: [74, 72], 4: [77, 74], 5: [79, 74], 6: [75, 74]}[b]
            for k, mn in enumerate(mel):
                bl = fm(mtof(mn), 1.8, 2.0, 1.4, 1.0, 0.3)
                place(DRY, bl, t0 + k * 2 * BEAT, -0.2 + 0.4 * k, 0.07); place(VERB, bl, t0 + k * 2 * BEAT, 0, 0.09)
        # telemetry blips while the camera reads each part
        if not run:
            for s_ in range(16):
                if rng.random() < 0.09:
                    f = mtof(rng.choice([86, 89, 91, 94, 98])); d = tt(0.05)
                    place(DRY, np.sin(2 * np.pi * f * d) * np.exp(-d / 0.01), t0 + s_ * STEP, rng.uniform(-0.8, 0.8), 0.05)
    # the steps of the drop, on the times the picture uses: a glide, a ping and a thump for each
    for (ta, tb, up) in [(18.3, 19.2, 1), (19.7, 20.8, -1), (21.3, 22.3, 1)]:
        gl = glide(mtof(79 if up > 0 else 86), mtof(86 if up > 0 else 79), tb - ta)
        place(DRY, gl, T + ta, 0.4 * up, 0.07); place(VERB, gl, T + ta, 0, 0.1)
        pg = ping(mtof(86 if up > 0 else 81), 1.0); place(DRY, pg, T + tb, 0.5 * up, 0.08)
    # a band of light again as the run begins
    sw2 = whoosh(1.5, 5000, 600, 1.2); place(DRY, sw2, T + 17.4, 0, 0.12)
    # the scan line crosses the panel every five seconds, left to right: a soft hiss that pans with it
    for k in range(5):
        ts = T + 1.1 + 5 * k
        d = tt(3.4)
        x = sweep_filter(rng.standard_normal(len(d)), 'bandpass', lambda s_: 2500 + 1500 * s_ / 3.4, block=512)
        env = np.sin(np.pi * np.clip(d / 3.4, 0, 1)) ** 2 * 0.04
        u = np.clip(-0.06 + 1.4 * d / 3.4, 0, 1)
        i = sec(ts); j = min(N, i + len(d))
        if i < N:
            seg = (x * env)[:j - i]
            DRY[0, i:j] += seg * np.cos(u[:j - i] * np.pi / 2) * 1.4
            DRY[1, i:j] += seg * np.sin(u[:j - i] * np.pi / 2) * 1.4

for L in range(N_LOOPS):
    build_loop(L, L % 2)

# ---------- sidechain: everything melodic breathes with the kick ----------
t = np.arange(N) / SR
gain = np.ones(N)
for k in kicks:
    i = sec(k); j = min(N, i + sec(0.5))
    d = t[i:j] - k
    g = 1 - 0.65 * np.exp(-d / 0.13) * np.minimum(1, d / 0.004 + 0.3)
    gain[i:j] = np.minimum(gain[i:j], g)

# ---------- space ----------
def ir(rt60, seed, pre=0.02):
    r = np.random.default_rng(seed)
    d = tt(rt60 * 1.2)
    n = r.standard_normal(len(d)) * np.exp(-d * 6.9 / rt60)
    n = filt(n, 'lowpass', 6500)
    n = filt(n, 'highpass', 180)
    out = np.zeros(sec(pre) + len(n)); out[sec(pre):] = n
    return out / np.sqrt(np.sum(out ** 2))

verb = np.stack([fftconvolve(VERB[0], ir(2.4, 1))[:N], fftconvolve(VERB[1], ir(2.4, 2))[:N]])
# ping pong dotted eighth for the arp
dly = np.zeros((2, N))
dt_ = sec(BEAT * 0.75)
src = filt(DELAY[0] + DELAY[1], 'lowpass', 4500) * 0.5
fb = 0.38
buf = src.copy()
for k in range(1, 7):
    sh = np.zeros(N); sh[dt_ * k:] = src[:N - dt_ * k] * fb ** (k - 1)
    dly[(k - 1) % 2] += sh
dly = filt(dly, 'highpass', 300)

sub = filt(SUB, 'highpass', 28, 2)
mix = DRY + DUCK * gain + verb * 0.55 + dly * 0.35 * gain
mix += np.stack([sub, sub]) * 0.62

# ---------- master: low cut, glue, soft clip, limiter ----------
mix = sosfilt(sos('highpass', 24, 2), mix, axis=1)
def env_follow(x, att, rel):
    # one pole on a decimated control signal, then upsampled
    dec = 32
    a = np.max(np.abs(x[:, :len(x[0]) // dec * dec]).reshape(2, -1, dec), axis=2).max(axis=0)
    ga, gr = np.exp(-1 / (att * SR / dec)), np.exp(-1 / (rel * SR / dec))
    e = np.zeros_like(a); s = 0.0
    for i, v in enumerate(a):
        s = ga * s + (1 - ga) * v if v > s else gr * s + (1 - gr) * v
        e[i] = s
    e = np.repeat(e, dec)
    return np.pad(e, (0, len(x[0]) - len(e)), mode='edge')

def compress(x, thr, ratio, att, rel):
    e = env_follow(x, att, rel)
    lvl = 20 * np.log10(e + 1e-9)
    over = np.maximum(0, lvl - thr)
    g = 10 ** (-(over * (1 - 1 / ratio)) / 20)
    return x * g

pk = np.max(np.abs(mix)); mix /= pk
mix = compress(mix, -10, 2.2, 0.012, 0.18)
DRIVE = float(sys.argv[1]) if len(sys.argv) > 1 else 7.0
mix *= 10 ** (DRIVE / 20)
ax = np.abs(mix)                                                      # soft knee clip above 0.7
mix = np.sign(mix) * np.where(ax < 0.7, ax, 0.7 + 0.3 * np.tanh((ax - 0.7) / 0.3))
# lookahead limiter, peaks read at 4x so the true peak stays under the ceiling
ceil = 10 ** (-1.2 / 20)
look = sec(0.005)
pk = np.zeros(N)
CH_ = SR * 5
for a0 in range(0, N, CH_):
    lo, hi = max(0, a0 - 64), min(N, a0 + CH_ + 64)
    up = np.abs(resample_poly(mix[:, lo:hi], 4, 1, axis=1)).max(axis=0)
    up = up[:(hi - lo) * 4].reshape(-1, 4).max(axis=1)
    pk[a0:min(N, a0 + CH_)] = up[a0 - lo:a0 - lo + min(CH_, N - a0)]
need = np.minimum(1, ceil / np.maximum(pk, 1e-9))
g = minimum_filter1d(need, 2 * look + 1)
rel = np.exp(-1 / (0.08 * SR))
gs = np.empty(N); v = 1.0
for i in range(N):                       # release: the gain comes back slowly
    v = g[i] if g[i] < v else 1 - (1 - v) * rel
    gs[i] = v
gs = uniform_filter1d(gs, look)
mix = mix * np.minimum(gs, need)

# keep the second half: loops 3 and 4, with the tails of loop 2 already sounding at the start
a, b = sec(2 * LOOP), sec(4 * LOOP)
out = mix[:, a:b]
pcm = (np.clip(out.T, -1, 1) * 32767).astype(np.int16)
wav = os.path.join(HERE, 'sonocyte.wav')
with wave.open(wav, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', wav, f'{out.shape[1] / SR:.1f} s')
if shutil.which('ffmpeg'):
    mp3 = os.path.join(HERE, 'sonocyte.mp3')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '320k', '-metadata', 'title=sonocyte', mp3], check=True)
    print('wrote', mp3)
