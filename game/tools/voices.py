# python tools/voices.py   Cuts the patients' cries out of the free recordings in ../tai-nguyen/tieng-keu into public/voice/<patient>-<level>-<n>.ogg
# Level 1: a short sound of discomfort. Level 2: it really hurts. src/tools/cries.js holds how many of each there are.
import subprocess, sys
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parents[1]; SOURCE = HERE.parent / 'tai-nguyen' / 'tieng-keu'; OUT = HERE / 'public' / 'voice'
RATE = 48000
short = lambda n: (f'nam-2/slightscream-{n:02d}.flac', 0, None)
man = lambda a, b: ('nam-1/ManHurt.ogg', a, b)
woman = lambda a, b: ('nu-1/female_hurt_grunts_groans_1.ogg', a, b)
# Closed-mouth sounds are the mild ones, open bright ones the strong ones. Long low moans of the woman are left out on purpose.
CUTS = {
    'minh': [[short(n) for n in (1, 3, 8, 11, 14)], [short(n) for n in (4, 7, 9, 10, 13, 15)]],
    'thao': [[woman(3.60, 4.16), woman(0.40, 1.06), woman(2.02, 2.68)], [woman(4.88, 5.545), woman(5.55, 6.12), woman(11.60, 12.42)]],
    'khoa': [[man(0.14, 0.62), man(0.94, 1.62), man(3.50, 4.22)], [man(2.06, 2.92), man(4.88, 5.62), man(4.88, 6.55)]],
}

def ffmpeg(*args, data=None):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', *map(str, args)], input=data, capture_output=True, check=True).stdout

def cut(name, start, end):
    # The left channel is enough: both are the same voice, and adding them up would clip.
    x = np.frombuffer(ffmpeg('-i', SOURCE / name, '-af', 'pan=mono|c0=c0,highpass=f=70', '-ar', RATE, '-f', 'f32le', '-'), np.float32).copy()
    x = x[int(start * RATE):int(end * RATE) if end else None]
    # From just before the voice starts to where it has died away, so that the cry comes the moment it hurts.
    step = RATE // 200; loud = np.sqrt((x[:len(x) // step * step].reshape(-1, step) ** 2).mean(1)); on = np.flatnonzero(loud > 0.05 * loud.max())
    x = x[max(0, on[0] - 3) * step:(on[-1] + 8) * step]
    fade_in, fade_out = int(0.004 * RATE), int(0.05 * RATE); x[:fade_in] *= np.linspace(0, 1, fade_in); x[-fade_out:] *= np.linspace(1, 0, fade_out) ** 2
    # Equal loudness of the loudest tenth of a second. The game decides how loud each level is.
    w = RATE // 10; energy = np.convolve(x ** 2, np.ones(w) / w, 'valid' if len(x) > w else 'same').max(); x *= 0.22 / np.sqrt(energy)
    return x * min(1, 0.95 / np.abs(x).max())

OUT.mkdir(parents=True, exist_ok=True)
for old in OUT.glob('*.ogg'): old.unlink()
total = 0
for who, levels in CUTS.items():
    for level, takes in enumerate(levels, 1):
        for n, take in enumerate(takes, 1):
            x = cut(*take); target = OUT / f'{who}-{level}-{n}.ogg'
            ffmpeg('-f', 'f32le', '-ar', RATE, '-ac', 1, '-i', '-', '-c:a', 'libopus', '-b:a', '64k', '-map_metadata', -1, target, data=x.astype(np.float32).tobytes())
            total += target.stat().st_size; print(f'{target.name}  {len(x) / RATE:.2f} s  peak {np.abs(x).max():.2f}  {target.stat().st_size} bytes')
print(f'{total / 1024:.0f} KB')
