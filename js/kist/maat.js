// Finds the beat of a song. Not a guess at a tempo but a list of marks: [which beat, at which second].
// A song made by a machine needs two; one played by people gets as many as it takes.
export const RATE = 11025, SIZE = 512, HOP = 128, FRAMES = RATE / HOP;

// How much new sound begins in every slice: everything together, only the bass, only the snare and hats.
export function onsets(samples) {
  const half = SIZE / 2, bits = Math.log2(SIZE), turned = new Uint16Array(SIZE), cos = new Float32Array(half), sin = new Float32Array(half), shade = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i += 1) { let r = 0; for (let b = 0; b < bits; b += 1) r |= (i >> b & 1) << bits - 1 - b; turned[i] = r; shade[i] = .5 - .5 * Math.cos(2 * Math.PI * i / SIZE); }
  for (let i = 0; i < half; i += 1) { cos[i] = Math.cos(2 * Math.PI * i / SIZE); sin[i] = Math.sin(2 * Math.PI * i / SIZE); }
  const n = Math.max(1, Math.floor((samples.length - SIZE) / HOP)), all = new Float32Array(n), low = new Float32Array(n), high = new Float32Array(n), loud = new Float32Array(n), re = new Float32Array(SIZE), im = new Float32Array(SIZE), was = new Float32Array(half);
  for (let k = 0; k < n; k += 1) {
    for (let i = 0; i < SIZE; i += 1) { const v = samples[k * HOP + turned[i]]; re[i] = v * shade[turned[i]]; im[i] = 0; loud[k] += v * v; }
    for (let len = 2; len <= SIZE; len *= 2) for (let at = 0, mid = len / 2, step = SIZE / len; at < SIZE; at += len) for (let j = 0; j < mid; j += 1) {
      const a = at + j, b = a + mid, c = cos[j * step], s = -sin[j * step], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
    for (let i = 1; i < half; i += 1) { const now = Math.log1p(8 * Math.hypot(re[i], im[i])), more = now - was[i]; was[i] = now; if (more > 0 && k) { all[k] += more; if (i < 8) low[k] += more; else if (i > 80) high[k] += more; } }
  }
  return { all, low, high, loud };
}
// Only what sticks out above its surroundings counts.
export function sharpen(row) {
  const n = row.length, out = new Float32Array(n), wide = Math.round(FRAMES * .5); let sum = 0, square = 0;
  for (let i = 0; i < Math.min(n, wide); i += 1) sum += row[i];
  for (let i = 0; i < n; i += 1) { if (i + wide < n) sum += row[i + wide]; if (i - wide - 1 >= 0) sum -= row[i - wide - 1]; out[i] = Math.max(0, row[i] - sum / (Math.min(n, i + wide + 1) - Math.max(0, i - wide))); square += out[i] * out[i]; }
  const size = Math.sqrt(square / n) || 1; for (let i = 0; i < n; i += 1) out[i] = Math.min(4, out[i] / size);
  return out;
}
// How well a steady pulse fits between two moments, and where in the pulse the hits are.
function fit(row, period, from = 0, to = row.length) { let re = 0, im = 0; const w = 2 * Math.PI / period, c = Math.cos(w), s = Math.sin(w); let x = Math.cos(w * from), y = Math.sin(w * from); for (let i = from; i < to; i += 1) { re += row[i] * x; im += row[i] * y; const q = x * c - y * s; y = y * c + x * s; x = q; } return { size: Math.hypot(re, im), at: ((Math.atan2(im, re) / (2 * Math.PI)) % 1 + 1) % 1 * period }; }

// samples: one channel at 11025 a second. Returns { marks, mood, sure } or nothing when there is no beat in it.
export function analyse(samples, parts = onsets(samples)) {
  const { all, low, high, loud } = parts, env = sharpen(all), n = env.length, second = i => (i * HOP + SIZE / 2) / RATE;
  if (n < FRAMES * 6) return null;
  // The tempo: the pulse whose halves and quarters are in there as well, with a liking for what you can dance to.
  const piece = Math.round(FRAMES * 12), pieces = []; for (let at = 0; at + piece <= n; at += piece) pieces.push(at);
  if (!pieces.length) pieces.push(0);
  const local = p => pieces.reduce((sum, at) => sum + fit(env, p, at, Math.min(n, at + piece)).size, 0), whole = p => fit(env, p).size;
  let best = 0, period = FRAMES / 2;
  const strength = new Map(), at2 = bpm => { const key = Math.round(bpm * 4) / 4; if (!strength.has(key)) strength.set(key, local(FRAMES * 60 / key)); return strength.get(key); };
  for (let bpm = 78; bpm <= 178; bpm += .5) { const score = (at2(bpm) + at2(bpm * 2) + .6 * at2(bpm * 4)) * Math.exp(-.5 * (Math.log2(bpm / 125) / .7) ** 2); if (score > best) { best = score; period = FRAMES * 60 / bpm; } }
  // Exactly: the pulse that still fits after minutes. Half a beat counts as well, for songs that lean on it.
  let top = 0, exact = period; for (let k = -500; k <= 500; k += 1) { const p = period * (1 + k * .00005), size = whole(p) + whole(p / 2); if (size > top) { top = size; exact = p; } }
  const steady = Math.max(whole(exact) / (local(exact) || 1), whole(exact / 2) / (local(exact / 2) || 1)) > .7;
  let beats = [];
  if (steady) {
    // Where in the pulse most begins, with some extra for the bass.
    const bins = 60, fold = new Float32Array(bins), deep = sharpen(low); for (let i = 0; i < n; i += 1) fold[Math.floor(i / exact % 1 * bins)] += env[i] + deep[i] * .8;
    let at = 0, most = 0; for (let i = 0; i < bins; i += 1) { const v = fold[(i + bins - 1) % bins] * .6 + fold[i] + fold[(i + 1) % bins] * .6; if (v > most) { most = v; at = i; } }
    for (let i = (at + .5) / bins * exact; i < n; i += exact) beats.push(i);
  }
  else {
    // Follow it from beat to beat: every slice looks back about one beat for the best place to have come from.
    const smooth = new Float32Array(n); for (let i = 2; i < n - 2; i += 1) smooth[i] = (env[i - 2] + env[i + 2]) * .25 + (env[i - 1] + env[i + 1]) * .7 + env[i];
    const score = new Float32Array(n), back = new Int32Array(n).fill(-1), near = Math.round(period * .6), far = Math.round(period * 1.7);
    for (let i = 0; i < n; i += 1) { let most = 0; for (let d = near; d <= far && i - d >= 0; d += 1) { const v = score[i - d] - 90 * Math.log(d / period) ** 2; if (v > most) { most = v; back[i] = i - d; } } score[i] = smooth[i] + most; }
    let at = n - 1; for (let i = n - Math.round(period * 1.5); i < n; i += 1) if (score[i] > score[at]) at = i;
    for (; at >= 0; at = back[at]) beats.unshift(at);
    // Nobody dances with a stutter: the line between them, not every single one.
    for (let round = 0; round < 3; round += 1) beats = beats.map((v, i) => (i && i < beats.length - 1 ? (beats[i - 1] + 2 * v + beats[i + 1]) / 4 : v));
  }
  if (beats.length < 12) return null;
  // The first beat of the bar is where the bass is; the snare sits on the second and the fourth.
  const peak = (row, at) => { let v = 0; for (let i = Math.max(0, Math.round(at) - 3); i <= Math.min(n - 1, Math.round(at) + 4); i += 1) v = Math.max(v, row[i]); return v; }, bass = sharpen(low), snare = sharpen(high), four = [0, 0, 0, 0];
  beats.forEach((at, i) => { four[i % 4] += peak(bass, at); four[(i + 3) % 4] += peak(snare, at) * .5; four[(i + 1) % 4] += peak(snare, at) * .5; });
  const one = four.indexOf(Math.max(...four));
  // On the beat, against halfway between two: is there a beat at all?
  let on = 0, off = 0; beats.forEach((at, i) => { on += peak(env, at); if (i) off += peak(env, (at + beats[i - 1]) / 2); });
  // Marks: as few as possible, never more than a fiftieth of a second off.
  const marks = [], point = i => [i - one, second(beats[i])];
  const keep = (a, b) => { let worst = .02, at = 0; for (let i = a + 1; i < b; i += 1) { const line = beats[a] + (beats[b] - beats[a]) * (i - a) / (b - a), off2 = Math.abs(line - beats[i]) / FRAMES; if (off2 > worst) { worst = off2; at = i; } } if (at) { keep(a, at); keep(at, b); } else marks.push(point(b)); };
  marks.push(point(0)); keep(0, beats.length - 1);
  // How wild it is, per sixteen beats: 0 to 9 against the loudest part.
  const wild = []; beats.forEach((at, i) => { const part = Math.floor(Math.max(0, i - one) / 16); let v = 0; for (let j = Math.round(at); j < Math.min(n, at + period); j += 1) v += loud[j]; wild[part] = (wild[part] || 0) + v; });
  const most = [...wild].sort((a, b) => b - a)[Math.floor(wild.length * .15)] || 1;
  return { marks: marks.map(([i, t]) => [i, +t.toFixed(3)]), mood: wild.map(v => Math.min(9, Math.floor(Math.sqrt(v / most) * 9))).join(""), sure: +(on / (off || 1)).toFixed(2), steady };
}
// How many beats into the song, with everything after the comma.
export function beatAt(marks, time) {
  let i = 1; while (i < marks.length - 1 && marks[i][1] < time) i += 1;
  const [a, from] = marks[i - 1], [b, to] = marks[i];
  return a + (time - from) * (b - a) / (to - from);
}
// A song nobody has listened to yet (js/kist/maten.js holds the others).
export async function listenTo(url) {
  const data = await (await fetch(url)).arrayBuffer(), sound = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(data), mono = sound.getChannelData(0).slice();
  for (let c = 1; c < sound.numberOfChannels; c += 1) { const other = sound.getChannelData(c); for (let i = 0; i < mono.length; i += 1) mono[i] += other[i]; }
  return analyse(mono);
}
