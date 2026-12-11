"""Synthesises Bloop's reminder sounds into android/app/src/main/res/raw.

python3 scripts/make-sounds.py

Every sound is generated, so there is nothing to license. Mono 16-bit 22.05 kHz WAV.
"""
import math, os, struct, wave, random

RATE = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'android', 'app', 'src', 'main', 'res', 'raw')


def note(freq, dur, start, vol=0.5, decay=6.0, harmonics=((1, 1.0), (2, 0.35), (3, 0.12)), attack=0.005):
    return (freq, dur, start, vol, decay, harmonics, attack)


def render(notes, total):
    buf = [0.0] * int(total * RATE)
    for freq, dur, start, vol, decay, harm, attack in notes:
        s0 = int(start * RATE)
        n = int(dur * RATE)
        for i in range(n):
            if s0 + i >= len(buf):
                break
            t = i / RATE
            env = min(1.0, t / attack) * math.exp(-decay * t)
            v = sum(a * math.sin(2 * math.pi * freq * k * t) for k, a in harm)
            buf[s0 + i] += vol * env * v
    peak = max(1e-9, max(abs(x) for x in buf))
    return [x / peak * 0.85 for x in buf]


def save(name, samples):
    # 20 ms fade out so nothing clicks
    fade = int(0.02 * RATE)
    for i in range(fade):
        samples[-1 - i] *= i / fade
    with wave.open(os.path.join(OUT, name + '.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x)) * 32767)) for x in samples))


C5, E5, G5, A5, C6, D6, E6, G6 = 523.25, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98

os.makedirs(OUT, exist_ok=True)

# chime: soft three-note bell, rising
bell = ((1, 1.0), (2.76, 0.25), (5.4, 0.08))
save('bloop_chime', render([note(C6, 1.4, 0.0, decay=3.2, harmonics=bell), note(E6, 1.4, 0.18, decay=3.2, harmonics=bell), note(G6, 1.6, 0.36, decay=2.6, harmonics=bell)], 2.0))

# pop: two quick bubbly pops (pitch drop)
def pop(start, f0):
    out = []
    return [(f0 * (1 - 0.02 * k), 0.05, start + k * 0.004, 0.25, 30.0, ((1, 1.0), (2, 0.2)), 0.001) for k in range(10)]
save('bloop_pop', render(pop(0.0, 900) + pop(0.16, 1250) + [note(G6, 0.5, 0.32, vol=0.3, decay=8)], 0.85))

# twinkle: sparkly arpeggio up and a little back
seq = [C6, E6, G6, C6 * 2, G6, C6 * 2]
save('bloop_twinkle', render([note(f, 0.7, i * 0.09, vol=0.4, decay=7, harmonics=bell) for i, f in enumerate(seq)], 1.3))

# party: happy marimba-ish "da-da-da-daa" (short, original motif)
mar = ((1, 1.0), (4, 0.18), (10, 0.04))
motif = [(G5, 0.0), (G5, 0.14), (A5, 0.28), (C6, 0.42), (E6, 0.70), (D6, 0.84), (C6, 0.98)]
save('bloop_party', render([note(f, 0.6, t, vol=0.5, decay=6.5, harmonics=mar) for f, t in motif], 1.8))

# ring: phone-style double trill, twice (for people who sleep through soft sounds)
ring = []
for burst in (0.0, 0.9):
    for k in range(10):
        ring.append(note(E6 if k % 2 == 0 else C6 * 1.12, 0.05, burst + k * 0.045, vol=0.4, decay=4, harmonics=((1, 1.0), (3, 0.3)), attack=0.002))
save('bloop_ring', render(ring, 1.7))
print('ok')
