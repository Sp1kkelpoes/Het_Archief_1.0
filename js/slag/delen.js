// Takes a song apart: vocals, drums, bass and lead. Demucs did that beforehand for the songs of the library;
// given() reads what it found. For a song that was added a minute ago apart() does it from the sound alone:
// no model and nothing to fetch, but less clean.
//
// Every slice of sound is split into some 280 bands, and every band is shared out over the four parts:
//   drums   wide and short: loud in many bands together, gone again in the next slices
//   bass    what goes on underneath
//   vocals  in the middle between left and right, and different from the bars around it
//   lead    everything that is left: it repeats, or it sits to the side
// The shares always add up to one, so all parts together are exactly the song again.
import { secondOf } from "./baan.js?v=editie-31";

export const SR = 44100, SIZE = 4096, STEP = 1024, HALF = SIZE / 2, PARTS = 5;          // parts: 0 everything, 1 vocals, 2 drums, 3 bass, 4 lead
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function fourier(size) {
  const bits = Math.log2(size), turned = new Uint16Array(size), cos = new Float64Array(size / 2), sin = new Float64Array(size / 2);
  for (let i = 0; i < size; i += 1) { let r = 0; for (let b = 0; b < bits; b += 1) r |= (i >> b & 1) << bits - 1 - b; turned[i] = r; }
  for (let i = 0; i < size / 2; i += 1) { cos[i] = Math.cos(2 * Math.PI * i / size); sin[i] = Math.sin(2 * Math.PI * i / size); }
  // In place; way: -1 forwards, 1 back (without dividing by the size).
  return (re, im, way) => {
    for (let i = 0; i < size; i += 1) { const j = turned[i]; if (j > i) { const a = re[i], b = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = b; } }
    for (let i = 0; i < size; i += 2) { const a = re[i + 1], b = im[i + 1]; re[i + 1] = re[i] - a; im[i + 1] = im[i] - b; re[i] += a; im[i] += b; }
    for (let len = 4; len <= size; len *= 2) { const mid = len / 2, step = size / len; for (let j = 0; j < mid; j += 1) { const c = cos[j * step], s = way * sin[j * step]; for (let a = j; a < size; a += len) { const b = a + mid, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
  };
}
const big = fourier(SIZE), small = fourier(SIZE / 4), shade = new Float64Array(SIZE), re = new Float64Array(SIZE), im = new Float64Array(SIZE);
for (let i = 0; i < SIZE; i += 1) shade[i] = Math.sin(Math.PI * (i + .5) / SIZE);
// Every bin by itself up to 2000 hertz, then in groups that grow with the pitch.
const edges = [1]; while (edges.at(-1) < HALF) { const at = edges.at(-1); edges.push(Math.min(HALF, at + (at < 186 ? 1 : Math.max(2, Math.round(at * .024))))); }
export const BANDS = edges.length - 1; const hertz = edges.map(at => at * SR / SIZE), bandOf = new Uint16Array(HALF + 1); for (let b = 0; b < BANDS; b += 1) for (let k = edges[b]; k < edges[b + 1]; k += 1) bandOf[k] = b; bandOf[HALF] = BANDS - 1;
const VOICE = 4;
const ramp = (v, a, b) => clamp((v - a) / (b - a), 0, 1);

// The slice around STEP * i: left in the real part, right in the imaginary part.
function slice(left, right, i) { const from = i * STEP - HALF, n = left.length; for (let j = 0; j < SIZE; j += 1) { const at = from + j, w = at >= 0 && at < n ? shade[j] : 0; re[j] = w ? left[at] * w : 0; im[j] = w ? right[at] * w : 0; } big(re, im, -1); }
// The middle one of a few, by sorting a small list in place.
function middle(list, n) { for (let i = 1; i < n; i += 1) { const v = list[i]; let j = i - 1; while (j >= 0 && list[j] > v) { list[j + 1] = list[j]; j -= 1; } list[j + 1] = v; } return n & 1 ? list[n >> 1] : (list[n / 2 - 1] + list[n / 2]) / 2; }

// marks: the beats of the song (baan.js). → { frames, share: four bytes for every band of every slice }
export function apart(left, right, marks) {
  const frames = Math.floor(left.length / STEP) + 1, size = frames * BANDS, V = new Float32Array(size), C = new Uint8Array(size);
  for (let i = 0; i < frames; i += 1) {
    slice(left, right, i); const row = i * BANDS;
    for (let b = 0; b < BANDS; b += 1) {
      let mid = 0, side = 0; for (let k = edges[b]; k < edges[b + 1]; k += 1) { const m = SIZE - k, lr = re[k] + re[m], li = im[k] - im[m], rr = im[k] + im[m], ri = re[m] - re[k], a = lr + rr, c = li + ri, d = lr - rr, e = li - ri; mid += a * a + c * c; side += d * d + e * e; }
      V[row + b] = Math.sqrt((mid + side) / 16 / (edges[b + 1] - edges[b])); C[row + b] = Math.round(255 * clamp(1 - 1.5 * Math.sqrt(side / (mid + 1e-9)), 0, 1));
    }
  }
  // The same place in the bars around it: what comes back is backing, what does not is somebody singing.
  const perBeat = (marks.at(-1)[1] - marks[0][1]) / (marks.at(-1)[0] - marks[0][0]), beatOf = t => { let i = 1; while (i < marks.length - 1 && marks[i][1] < t) i += 1; const [a, from] = marks[i - 1], [b, to] = marks[i]; return a + (t - from) * (b - a) / (to - from); };
  const share = new Uint8Array(size * 4), list = new Float32Array(17), lasts = new Float32Array(BANDS), backs = new Float32Array(BANDS), others = [], wide = 8, pitch = 6;
  const low = hertz.map(h => 1 - ramp(h, 190, 330)), sung = hertz.map(h => ramp(h, 130, 260) * (1 - .75 * ramp(h, 5000, 11000)));
  for (let i = 0; i < frames; i += 1) {
    const row = i * BANDS, fresh2 = !(i & 1), t = i * STEP / SR, beat = beatOf(t); others.length = 0;
    if (fresh2) for (const d of [-16, -8, -4, 4, 8, 16, -12, 12]) { const at = Math.round(secondOf(marks, beat + d) * SR / STEP); if (at >= 0 && at < frames) others.push(at * BANDS); }
    // What lasts. A voice trembles, so the bands beside it count as well.
    // Once for every two slices: that is as precise as the ear is here.
    if (fresh2) for (let b = 0; b < BANDS; b += 1) { let n = 0; for (let j = Math.max(0, i - wide); j <= Math.min(frames - 1, i + wide); j += 2) list[n++] = V[j * BANDS + b]; lasts[b] = middle(list, n); n = 0; for (const at of others) list[n++] = Math.max(V[at + b], at >= BANDS ? V[at - BANDS + b] : 0, at + BANDS < size ? V[at + BANDS + b] : 0); backs[b] = n ? middle(list, n) : -1; }
    for (let b = 0; b < BANDS; b += 1) {
      const v = V[row + b]; if (v < 1e-5) { share[(row + b) * 4 + 3] = 255; continue; }
      const long = hertz[b] > 200 ? Math.max(lasts[b], b ? lasts[b - 1] * .9 : 0, b < BANDS - 1 ? lasts[b + 1] * .9 : 0) : lasts[b];
      let n = 0; for (let j = Math.max(0, b - pitch); j <= Math.min(BANDS - 1, b + pitch); j += 1) list[n++] = V[row + j]; const broad = middle(list, n);
      const hit = broad * broad / (broad * broad + long * long * 1.1 + 1e-12);
      const back = backs[b] >= 0 ? Math.min(v, backs[b]) : v * .6;
      const fresh = clamp((v - back) / v * 1.35, 0, 1), centre = C[row + b] / 255, tone = 1 - hit, deep = low[b];
      const voice = sung[b] * centre * centre * (.1 + .9 * fresh) * VOICE, lead = (.22 + .6 * (1 - fresh) + 1.1 * (1 - centre)) * (1 - deep), under = deep * 1.2, sum = voice + lead + under + 1e-6, at = (row + b) * 4;
      share[at] = Math.round(255 * tone * voice / sum); share[at + 1] = Math.round(255 * hit); share[at + 2] = Math.round(255 * tone * under / sum); share[at + 3] = Math.max(0, 255 - share[at] - share[at + 1] - share[at + 2]);
    }
  }
  // A little rest in time: sharing out anew forty times a second sounds like water.
  const was = new Uint8Array(BANDS * 4), now = new Uint8Array(BANDS * 4);
  for (let i = 0; i < frames; i += 1) { const row = i * BANDS * 4; now.set(share.subarray(row, row + BANDS * 4)); if (i && i < frames - 1) for (let j = 0; j < BANDS * 4; j += 1) if ((j & 3) !== 1) share[row + j] = (was[j] + 2 * now[j] + share[row + BANDS * 4 + j]) >> 2; was.set(now); }
  // Drums stay sharp, so the lead takes up what no longer adds to one.
  for (let j = 0; j < share.length; j += 4) share[j + 3] = clamp(255 - share[j] - share[j + 1] - share[j + 2], 0, 255);
  return { frames, share, perBeat };
}
// The shares that Demucs worked out beforehand (tools/delen.py), unpacked. Half as many slices, seven steps loud.
// → the same as apart(), or null when the file does not belong to this song.
export function given(bytes, length) {
  const look = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), rows = look.getUint32(4, true), steps = look.getUint8(10), every = look.getUint8(11), frames = Math.floor(length / STEP) + 1;
  if (look.getUint32(0) !== 0x48414431 || look.getUint16(8, true) !== BANDS || bytes.length !== 12 + rows * BANDS * 3 || Math.abs(rows * every - frames) > 8) return null;
  const share = new Uint8Array(frames * BANDS * 4), loud = Uint8Array.from({ length: 16 }, (_, v) => Math.min(255, Math.round((v / steps) ** 2 * 255)));
  let at = 12;
  for (let part = 0; part < 3; part += 1) for (let b = 0; b < BANDS; b += 1) { let level = 0; for (let r = 0; r < rows; r += 1) { level = level + bytes[at++] & 15; for (let i = r * every; i < Math.min(frames, (r + 1) * every); i += 1) share[(i * BANDS + b) * 4 + part] = loud[level]; } }
  for (let j = 0; j < share.length; j += 4) { const sum = share[j] + share[j + 1] + share[j + 2]; if (sum > 255) { share[j] = share[j] * 255 / sum; share[j + 1] = share[j + 1] * 255 / sum; share[j + 2] = share[j + 2] * 255 / sum; } share[j + 3] = 255 - share[j] - share[j + 1] - share[j + 2]; }
  return { frames, share };
}
const gain = new Float64Array(BANDS);
function weigh(split, i, part) { const { share } = split; let at = i * BANDS * 4; for (let b = 0; b < BANDS; b += 1, at += 4) gain[b] = (part === 0 ? share[at] + share[at + 3] : share[at + part - 1]) / 255; }

// All four parts at 11025 a second in one channel, for baan.js. → [vocals, drums, bass, lead]
export function thin(left, right, split) {
  const less = SIZE / 4, step = STEP / 4, n = Math.ceil(left.length / 4), out = [1, 2, 3, 4].map(() => new Float32Array(n)), a = new Float64Array(less), b = new Float64Array(less), scale = 1 / SIZE / 4 / 2 * 2;
  for (let i = 0; i < split.frames; i += 1) {
    slice(left, right, i); const pick = new Float64Array(less), pick2 = new Float64Array(less);
    for (let k = 1; k < less / 2; k += 1) { const m = SIZE - k; pick[k] = (re[k] + re[m] + im[k] + im[m]) / 2; pick2[k] = (im[k] - im[m] + re[m] - re[k]) / 2; }
    // Two parts in one go: one in the real half, one in the imaginary half.
    for (let two = 0; two < 4; two += 2) {
      a.fill(0); b.fill(0); const at = i * BANDS * 4; for (let k = 1; k < less / 2; k += 1) { const g = split.share[at + bandOf[k] * 4 + two] / 255, h = split.share[at + bandOf[k] * 4 + two + 1] / 255, x = pick[k], y = pick2[k], m = less - k; a[k] = x * g - y * h; b[k] = y * g + x * h; a[m] = x * g + y * h; b[m] = -y * g + x * h; }
      small(a, b, 1); const from = i * step - less / 2; for (let j = Math.max(0, -from); j < less && from + j < n; j += 1) { const w = shade[j * 4] * scale; out[two][from + j] += a[j] * w; out[two + 1][from + j] += b[j] * w; }
    }
  }
  return out;
}

/* Playing it: the part you play and the rest, in pieces, at any speed --------------------------------------- */
// next(length) gives [part left, part right, rest left, rest right], one after the other from the start on.
export function stream(left, right, split, part, speed = 1, from = 0) {
  const RING = 1 << 16, MASK = RING - 1, pl = new Float32Array(RING), pr = new Float32Array(RING), n = left.length; let made = 0, frame = Math.max(0, Math.floor(from / STEP) - 4), first = frame;
  made = Math.max(0, frame * STEP - HALF);
  // Slices are laid over each other; everything before `made` is finished.
  function grow(until) {
    while (made < until) {
      const i = frame; frame += 1; const start = i * STEP - HALF; if (i < split.frames) {
        slice(left, right, i); weigh(split, i, part); re[0] = im[0] = re[HALF] = im[HALF] = 0; for (let k = 1; k < HALF; k += 1) { const g = gain[bandOf[k]], m = SIZE - k; re[k] *= g; im[k] *= g; re[m] *= g; im[m] *= g; } big(re, im, 1);
        for (let j = Math.max(0, -start); j < SIZE; j += 1) { const w = shade[j] / SIZE / 2, at = start + j & MASK; pl[at] += re[j] * w; pr[at] += im[j] * w; }
      }
      made = start + STEP;
      // Clean the place where the next slices will come.
      for (let j = 0; j < STEP; j += 1) { const at = made + SIZE - STEP + j & MASK; pl[at] = pr[at] = 0; }
    }
  }
  const taken = [0, 0, 0, 0]; function look(at) { if (at < 0 || at >= n) { taken.fill(0); return; } const a = pl[at & MASK], b = pr[at & MASK]; taken[0] = a; taken[1] = b; taken[2] = left[at] - a; taken[3] = right[at] - b; }
  let at = from; const WIN = 1764, LAP = WIN / 2, WAY = 440, over = [0, 1, 2, 3].map(() => new Float32Array(LAP)), ready = [0, 1, 2, 3].map(() => new Float32Array(LAP)); let left2 = 0, lap = 0, went = null; const wave = new Float64Array(LAP); for (let i = 0; i < LAP; i += 1) wave[i] = .5 - .5 * Math.cos(Math.PI * (i + .5) / LAP);
  const mono = i => (i >= 0 && i < n ? left[i] + right[i] : 0);
  // Slower or faster with the same pitch: short pieces laid over each other where they fit best.
  function piece() {
    const want = Math.round(from + (lap + 1) * LAP * speed - LAP); let best = want, most = -1e9;
    if (went !== null && want < n) { const next = went + LAP; for (const [step, low, high] of [[8, -WAY, WAY], [1, -8, 8]]) { const middle2 = step === 8 ? want : best; most = -1e9; for (let d = low; d <= high; d += step) { let same = 0, own = 1e-6; for (let i = 0; i < LAP; i += 6) { const v = mono(middle2 + d + i); same += v * mono(next + i); own += v * v; } const score = same / Math.sqrt(own) - Math.abs(middle2 + d - want) * 1e-5; if (score > most) { most = score; best = middle2 + d; } } } }
    grow(best + WIN); for (let i = 0; i < LAP; i += 1) { look(best + i); for (let c = 0; c < 4; c += 1) ready[c][i] = went === null ? taken[c] : over[c][i] * (1 - wave[i]) + taken[c] * wave[i]; }
    for (let i = 0; i < LAP; i += 1) { look(best + LAP + i); for (let c = 0; c < 4; c += 1) over[c][i] = taken[c]; }
    went = best; lap += 1; left2 = LAP;
  }
  return {
    next(length) {
      const out = [0, 1, 2, 3].map(() => new Float32Array(length)), end = from + (n - from) / speed;
      if (Math.abs(speed - 1) < .001) { for (let i = 0; i < length; i += 1024) { grow(at + 1024); for (let j = i; j < Math.min(length, i + 1024); j += 1, at += 1) { look(at); for (let c = 0; c < 4; c += 1) out[c][j] = taken[c]; } } }
      else for (let i = 0; i < length; i += 1) { if (!left2) piece(); const j = LAP - left2; for (let c = 0; c < 4; c += 1) out[c][i] = ready[c][j]; left2 -= 1; at += 1; }
      return { sound: out, over: at >= end };
    }
  };
}
