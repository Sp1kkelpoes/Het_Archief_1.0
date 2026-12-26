"""Takes every song apart with Demucs, once, for Slagwerk (js/slag/).

The site gets no model and no extra sound: per song only a small file that says, for every slice of time and
every band of pitch, how much of the sound is vocals, drums and bass (the rest is lead). The browser applies
those shares to the song it plays anyway (given() in js/slag/delen.js). A song without such a file is taken
apart by the browser itself, less precisely.

New songs are done by GitHub (.github/workflows/delen.yml). By hand, only the songs that have no file yet:

    uv venv env --python 3.10
    uv pip install --python env torch torchaudio --index-url https://download.pytorch.org/whl/cu126
    uv pip install --python env demucs "numpy<2"
    env/Scripts/python tools/delen.py [part of a name ...]

A file is named after the SHA-256 of the song, so renaming a song changes nothing. The folder starts with an
underscore: GitHub Pages leaves it out, the browser fetches the files from the repository, like the songs.
"""
import gzip, hashlib, json, os, shutil, struct, subprocess, sys, time
from pathlib import Path
import numpy as np, torch
from demucs.apply import apply_model
from demucs.pretrained import get_model

SITE = Path(__file__).resolve().parent.parent; OUT = SITE / "_delen"
SR, SIZE, STEP = 44100, 4096, 1024; HALF = SIZE // 2; EVERY, LEVELS, SLACK, LONGEST = 2, 7, .75, 900
# The same bands as in js/slag/delen.js.
edges = [1]
while edges[-1] < HALF:
    at = edges[-1]; edges.append(min(HALF, at + (1 if at < 186 else max(2, int(at * .024 + .5)))))
BANDS = len(edges) - 1; FFMPEG = shutil.which("ffmpeg"); shade = torch.sin(np.pi * (torch.arange(SIZE) + .5) / SIZE)

def decode(path):
    raw = subprocess.run([FFMPEG, "-v", "error", "-i", str(path), "-vn", "-t", str(LONGEST + 5), "-ac", "2", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True, stdin=subprocess.DEVNULL).stdout
    return torch.from_numpy(np.frombuffer(raw, np.float32).reshape(-1, 2).T.copy())

def power(sound, frames, device):  # [2, n] -> [frames, bands]
    padded = torch.nn.functional.pad(sound.to(device), (HALF, SIZE + STEP)); out = []
    for i in range(0, frames, 1024):
        n = min(1024, frames - i); part = padded[:, i * STEP: (i + n - 1) * STEP + SIZE].unfold(1, SIZE, STEP) * shade.to(device)
        p = torch.fft.rfft(part).abs().square().sum(0); total = torch.cat([torch.zeros(n, 1, device=device, dtype=torch.float64), p.double().cumsum(1)], 1)
        out.append(torch.stack([total[:, edges[b + 1]] - total[:, edges[b]] for b in range(BANDS)], 1))
    return torch.cat(out)

def calm(share):  # only follow a change that is worth it, so the file stays small
    out = np.empty(share.shape, np.uint8); now = np.round(share[0])
    for i, row in enumerate(share): now = np.where(np.abs(row - now) > SLACK, np.round(row), now); out[i] = now
    return out

def pack(share):  # share: [frames, bands, 3] of 0..1 → per part, per band: the steps from one slice to the next
    frames = len(share); share = np.concatenate([share, np.repeat(share[-1:], -frames % EVERY, 0)]).reshape(-1, EVERY, BANDS, 3).mean(1); rows = len(share)
    planes = [(np.diff(calm(np.sqrt(share[:, :, part]) * LEVELS).astype(np.int16), axis=0, prepend=0) % 16).astype(np.uint8).T.tobytes() for part in range(3)]
    return gzip.compress(struct.pack("<4sIHBB", b"HAD1", rows, BANDS, LEVELS, EVERY) + b"".join(planes), 9, mtime=0)

def take(model, order, sound, device):
    n = sound.shape[1]; frames = n // STEP + 1; mean = sound.mean(0); shift, scale = mean.mean(), mean.std() + 1e-8
    with torch.no_grad(): stems = apply_model(model, ((sound - shift) / scale)[None], device=device, shifts=1 if device == "cuda" else 0, overlap=.25, split=True)[0][order] * scale
    p = torch.stack([power(s, frames, device) for s in stems], 2); total = p.sum(2, keepdim=True); share = (p / (total + 1e-9)).cpu().numpy(); share[(total[:, :, 0] < 1e-6).cpu().numpy()] = 0
    return share[:, :, :3], stems

def main():
    OUT.mkdir(exist_ok=True); names = sys.argv[1:]; songs = [SITE / s["path"] for s in json.loads((SITE / "music.json").read_text("utf-8"))]; until = time.time() + float(os.environ.get("DELEN_MINUTEN", 600)) * 60
    if names: songs = [s for s in songs if any(a.lower() in s.name.lower() for a in names)]
    model = None; device = "cuda" if torch.cuda.is_available() else "cpu"; failed = 0
    for nr, path in enumerate(songs, 1):
        if not path.exists(): continue
        target = OUT / f"{hashlib.sha256(path.read_bytes()).hexdigest()[:16]}.gz"
        if target.exists(): continue
        if time.time() > until: print("de rest komt de volgende keer", flush=True); break
        try:
            began = time.time(); sound = decode(path); long = sound.shape[1] / SR
            if not 10 <= long <= LONGEST: target.write_bytes(b""); print("overgeslagen, te lang of te kort:", path.name, flush=True); continue   # empty: do not look at it again
            if model is None: model = get_model("htdemucs").to(device).eval(); order = [model.sources.index(n) for n in ("vocals", "drums", "bass", "other")]
            data = pack(take(model, order, sound, device)[0]); target.write_bytes(data)
            print(f"{nr}/{len(songs)} {long:.0f}s {len(data) / 1000:.0f} kB in {time.time() - began:.0f}s {path.name[:60]}", flush=True)
        except subprocess.CalledProcessError: target.write_bytes(b""); print("overgeslagen, geen geluid in:", path.name, flush=True)
        except Exception as error: failed += 1; print("FOUT", path.name, repr(error)[:300], flush=True)
    (OUT / "lijst.json").write_text(json.dumps(sorted(f.stem for f in OUT.glob("*.gz") if f.stat().st_size), separators=(",", ":")), "utf-8"); return failed

if __name__ == "__main__": sys.exit(1 if main() else 0)
