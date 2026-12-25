// Turns any song into something to play. Nothing is written down by hand: hear() listens to the sound
// itself (beat, hits, pitch, how long a tone lasts) and chart() lays notes on lanes for one level.
// The same sound and level always give the same chart. No page needed: runs in a worker and in Node.
import { analyse, onsets, sharpen, RATE, SIZE, HOP, FRAMES } from "../kist/maat.js?v=editie-27";

// rate: notes a second in a loud part. gap: the least time between two notes, jack: on the same lane.
// off: what a note between the beats costs, on [half a beat, a quarter]. pair: how many are two at once.
export const LEVELS = [
  { id: "easy", lanes: 4, rate: 1.5, gap: .42, jack: .42, off: [.6, 9], pair: 0, least: .34 },
  { id: "normal", lanes: 4, rate: 2.5, gap: .27, jack: .36, off: [.12, 9], pair: .04, least: .28 },
  { id: "hard", lanes: 4, rate: 4, gap: .165, jack: .3, off: [0, .34], pair: .2, least: .22, lift: 3 },
  { id: "expert", lanes: 4, rate: 6, gap: .105, jack: .22, off: [0, .1], pair: .26, least: .16, lift: 2, two: true },
  { id: "master", lanes: 5, rate: 8.4, gap: .08, jack: .19, off: [0, 0], pair: .3, least: .1, lift: 2, two: true }
];
// A new sound shows a little before its middle reaches the ear: measured on clicks at known times.
const EARLY = .0092;
const LONG = 2048, HALF = LONG / 2, BINS = 420, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* Listening ------------------------------------------------------------------------------------------------- */
const turned = new Uint16Array(LONG), cos = new Float32Array(HALF), sin = new Float32Array(HALF), shade = new Float32Array(LONG);
for (let i = 0; i < LONG; i += 1) { let r = 0; for (let b = 0; b < 11; b += 1) r |= (i >> b & 1) << 10 - b; turned[i] = r; shade[i] = .5 - .5 * Math.cos(2 * Math.PI * i / LONG); }
for (let i = 0; i < HALF; i += 1) { cos[i] = Math.cos(2 * Math.PI * i / LONG); sin[i] = Math.sin(2 * Math.PI * i / LONG); }
const re = new Float32Array(LONG), im = new Float32Array(LONG);
function tones(samples, from, out) {
  for (let i = 0; i < LONG; i += 1) { re[i] = (samples[from + turned[i]] || 0) * shade[turned[i]]; im[i] = 0; }
  for (let len = 2; len <= LONG; len *= 2) for (let at = 0, mid = len / 2, step = LONG / len; at < LONG; at += len) for (let j = 0; j < mid; j += 1) {
    const a = at + j, b = a + mid, c = cos[j * step], s = -sin[j * step], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
  }
  for (let i = 0; i < BINS; i += 1) out[i] = Math.hypot(re[i], im[i]);
}
// The second of a beat, also before the first mark and behind the last.
export function secondOf(marks, beat) {
  let i = 1; while (i < marks.length - 1 && marks[i][0] < beat) i += 1;
  const [a, from] = marks[i - 1], [b, to] = marks[i]; return from + (beat - a) * (to - from) / (b - a);
}
// samples: one channel, 11025 a second. Everything chart() needs, for all levels together.
// song: what hear() said about the whole song, when samples is one part of it (delen.js): the beat is the same,
// the notes are its own. Nothing comes back when the part is hardly there.
export function hear(samples, song = null) {
  const parts = onsets(samples), env = sharpen(parts.all), bass = sharpen(parts.low), high = sharpen(parts.high), n = env.length, long = samples.length / RATE;
  const frame = t => ((t - EARLY) * RATE - SIZE / 2) / HOP, time = i => (i * HOP + SIZE / 2) / RATE + EARLY;
  let found = song ? { marks: song.marks, mood: song.mood, steady: true } : analyse(samples, parts); const loose = song ? song.loose : !found;
  // How loud it is around every moment, against its own loud parts: a part that is silent has no notes.
  let loud = null; if (song) { const cells = Math.ceil(long * 10) + 1, sum = new Float32Array(cells); for (let i = 0; i < samples.length; i += 1) sum[Math.floor(i / RATE * 10)] += samples[i] * samples[i]; const strong = [...sum].sort((a, b) => b - a)[Math.floor(cells * .08)] || 0; if (Math.sqrt(strong / (RATE / 10)) < Math.max(.0025, (song.loud || 0) * .045)) return null; loud = t => { const i = Math.floor(t * 10); return Math.sqrt(Math.max(sum[i] || 0, sum[i + 1] || 0) / strong); }; }
  // No beat to be found in it (speech, bells, a siren): a steady count of its own, and the hits decide.
  if (!found) { if (long < 8) return null; found = { marks: [[0, 0], [Math.floor(long * 2), Math.floor(long * 2) / 2]], mood: "", steady: false }; }
  const { marks } = found, first = Math.ceil(-marks[0][1] * (marks[1][0] - marks[0][0]) / (marks[1][1] - marks[0][1]) + marks[0][0]);
  const top = (row, at, wide = 3) => { let best = 0, where = at; for (let i = Math.max(0, Math.round(at) - wide); i <= Math.min(n - 1, Math.round(at) + wide); i += 1) if (row[i] > best) { best = row[i]; where = i; } return [best, where]; };
  let end = first; while (secondOf(marks, end + 1) < long - .35) end += 1;
  // Three to a beat or four? Whatever has more in it.
  let three = 0, four = 0; for (let b = first; b < end; b += 1) { const a = secondOf(marks, b), d = secondOf(marks, b + 1) - a, at = q => top(env, frame(a + d * q), 1)[0]; three += (at(1 / 3) + at(2 / 3)) / 2; four += (at(.25) + at(.5) * 1.5 + at(.75)) / 3.5; }
  const per = song ? song.per : three > four * 1.22 ? 3 : 4, slots = [];
  for (let b = first; b < end; b += 1) for (let q = 0; q < per; q += 1) {
    const t = secondOf(marks, b + q / per); if (t < .1) continue;
    const [hit, where] = top(env, frame(t));
    slots.push({ b: b + q / per, q: q * 12 / per, t, hit, bass: top(bass, frame(t))[0], high: top(high, frame(t))[0], late: time(where) - t });
  }
  if (slots.length < 16) return null;
  // The ear is a little off everywhere in the same way: take the middle of what the clear hits say.
  const clear = slots.filter(s => s.hit > 1.6).map(s => s.late).sort((a, b) => a - b), shift = song ? 0 : clear.length > 20 ? clamp(clear[clear.length >> 1], -.03, .03) : 0;
  const sound = slots.map(() => new Float32Array(BINS)), before = new Float32Array(BINS);
  slots.forEach((s, i) => {
    s.t = song ? Math.max(.05, s.t) : Math.max(.05, found.steady ? s.t + shift : s.t + (s.hit > 1.2 ? s.late * (loose ? 1 : .75) : shift));
    const at = Math.round(s.t * RATE); tones(samples, at + 40, sound[i]); tones(samples, at - LONG, before);
    // The tone that begins here: loudest together with its overtones, minus what was already sounding.
    let best = 0, bin = 0, sum = 0; for (let k = 28; k < BINS / 2; k += 1) { const fresh = j => Math.max(0, sound[i][j] - before[j] * .6), v = fresh(k) + fresh(k * 2) * .6 + (k * 3 < BINS ? fresh(k * 3) * .35 : 0); sum += v; if (v > best) { best = v; bin = k; } }
    s.pitch = 12 * Math.log2((bin || 60) * RATE / LONG / 440); s.tonal = sum ? clamp(best / sum * 14, 0, 1) : 0; s.bin = bin || 60;
  });
  // How many slots the tone goes on after it began.
  const level = (i, k) => Math.max(sound[i][k - 1], sound[i][k], sound[i][k + 1] || 0);
  slots.forEach((s, i) => { const want = level(i, s.bin) * .34; let j = i + 1; while (j < slots.length && j - i < per * 8 && level(j, s.bin) > want) j += 1; s.last = s.tonal > .18 ? j - i - 1 : 0; });
  // Loudness of hits against their own surroundings, 0 to 1.
  const size = per * 16; slots.forEach((s, i) => { const v = s.hit + s.bass * .55 + s.high * .4; s.raw = v; });
  slots.forEach((s, i) => { let most = 1.6; for (let j = Math.max(0, i - size); j < Math.min(slots.length, i + size); j += 2) most = Math.max(most, slots[j].raw); s.size = Math.min(1, s.raw / most) * (loud ? clamp(loud(s.t + .02) * 4 - .35, 0, 1) : 1); });
  // Too little to play: a part needs more than a few notes.
  if (song && slots.filter(s => s.size > .4).length < Math.max(12, long / 6)) return null;
  let power = 0; if (!song) { for (let i = 0; i < samples.length; i += 1) power += samples[i] * samples[i]; power = Math.sqrt(power / samples.length); }
  return { long, per, loud: song ? song.loud : +power.toFixed(4), steady: song ? song.steady : found.steady, loose, bpm: 60 * (marks.at(-1)[0] - marks[0][0]) / (marks.at(-1)[1] - marks[0][1]), marks: song ? marks : marks.map(([b, t]) => [b, +(t + (found.steady ? shift : EARLY)).toFixed(4)]), mood: found.mood, slots: slots.map(({ b, q, t, size: s, bass: lo, high: hi, pitch, tonal, last }) => ({ b, q, t, size: s, lo: Math.min(1, lo / 3), hi: Math.min(1, hi / 3), pitch, tonal, last })) };
}

/* Laying notes ---------------------------------------------------------------------------------------------- */
// → { notes: [{ t, lane, long, end, lift, gold }], golds, lanes, rating }. Two notes at one time are a chord.
export function chart(heard, level) {
  const plan = LEVELS[level], { slots, per, mood } = heard, bars = new Map(), one = per * 4;
  slots.forEach((s, i) => { const bar = Math.floor(s.b / 4 + 1e-6); if (!bars.has(bar)) bars.set(bar, []); s.i = i; s.at = Math.round((s.b - bar * 4) * per); bars.get(bar).push(s); });
  const wild = bar => (mood ? Number(mood[clamp(Math.floor(bar / 4), 0, mood.length - 1)]) : 6), cost = s => (s.q === 0 ? 0 : s.q === 6 ? plan.off[0] : per === 3 ? (plan.off[0] + Math.min(1, plan.off[1])) / 2 : plan.off[1]);
  const value = s => s.size + (s.at === 0 ? .22 : s.q === 0 ? .14 : 0) - cost(s), beat = i => (slots[Math.min(slots.length - 1, i + per)].t - slots[i].t) || .5;
  // Which hits. A bar that sounds like an earlier one gets the same notes: that is what makes it learnable.
  const kinds = [], chosen = []; let last = -9;
  for (const [bar, list] of bars) {
    const row = new Float32Array(one), tone = new Float32Array(one); list.forEach(s => { row[s.at] = s.size; tone[s.at] = s.pitch; }); const own = Math.hypot(...row) || 1, many = Math.round(plan.rate * (list.at(-1).t - list[0].t + beat(list[0].i) / per) * (.42 + .075 * wild(bar)));
    const twin = list.length === one && kinds.find(k => { if (Math.abs(k.wild - wild(bar)) > 1) return false; let same = 0, away = 0, sum = 0; for (let i = 0; i < one; i += 1) { same += row[i] * k.row[i]; const w = row[i] * k.row[i]; away += w * Math.min(12, Math.abs(tone[i] - k.tone[i])); sum += w; } return same / own / k.own > .955 && away / (sum || 1) < 3.2; });
    let picks;
    if (twin) picks = twin.picks.map(at => list[at]).filter(s => s.t - last > plan.gap * .98);
    else {
      picks = [];
      for (const s of [...list].filter(item => item.size > plan.least && value(item) > .12).sort((a, b) => value(b) - value(a))) { if (picks.length >= many) break; if (s.t - last > plan.gap && picks.every(p => Math.abs(p.t - s.t) > plan.gap)) picks.push(s); }
      picks.sort((a, b) => a.t - b.t); if (list.length === one) kinds.push({ row, tone, own, wild: wild(bar), picks: picks.map(s => s.at), id: kinds.length });
    }
    if (picks.length) last = picks.at(-1).t; picks.forEach(s => chosen.push({ s, kind: twin ? twin.id : list.length === one ? kinds.length - 1 : -1, bar }));
  }
  // Which lane: high tones to the right, low ones and drums to the left, measured against the last two dozen.
  const lanes = plan.lanes, notes = [], recent = [], known = new Map(), pairs = chosen.map(({ s }) => (s.q === 0 ? s.size * .6 + s.lo * .5 + s.hi * .3 : 0)).sort((a, b) => b - a), enough = plan.pair ? pairs[Math.floor(pairs.length * plan.pair)] || 9 : 9;
  let before = null, same = 0, way = 1, busy = null, sinceHold = 0;
  chosen.forEach(({ s, kind }, i) => {
    const next = chosen[i + 1]?.s, gap = before ? s.t - before.t : 9, room = next ? next.t - s.t : 4, tick = beat(s.i), key = `${kind}:${s.at}`;
    const p = s.tonal > .2 ? s.pitch : -14 + 26 * (s.hi - s.lo + .5); recent.push(p); if (recent.length > 24) recent.shift();
    let lane; const old = kind >= 0 ? known.get(key) : undefined;
    if (old !== undefined) lane = old; else { let under = 0, equal = 0; for (const v of recent) if (v < p - .4) under += 1; else if (v < p + .4) equal += 1; lane = Math.min(lanes - 1, Math.floor((under + equal / 2) / recent.length * lanes)); }
    // One hand is holding a long one: the other plays on.
    if (busy && s.t > busy.end + .03) busy = null;
    if (busy) { const left = busy.lane < lanes / 2, list = [...Array(lanes).keys()].filter(l => (left ? l >= lanes / 2 : l < Math.floor(lanes / 2))); if (!list.includes(lane)) lane = list[lane % list.length]; if (before && gap < plan.jack && lane === before.lane) lane = list[(list.indexOf(lane) + 1) % list.length]; }
    else if (before && lane === before.lane && (gap < plan.jack || (same > 1 && gap < .5))) { const d = p - before.p; way = Math.abs(d) > .5 ? Math.sign(d) : -way; lane += way; if (lane < 0 || lane >= lanes) { way = -way; lane += way * 2; } }
    if (old === undefined && kind >= 0) known.set(key, lane);
    same = before && lane === before.lane ? same + 1 : 0;
    const note = { t: s.t, lane, long: 0, b: s.b }; notes.push(note);
    const sings = s.last / per; sinceHold += 1;
    if (!busy && sings >= .9 && room > tick * .95) { const l = Math.min(sings, room / tick - (level < 2 ? .5 : .25), 8), cells = Math.floor(l * per + .01) / per; if (cells >= .75) note.long = cells; }
    else if (!busy && plan.two && sings >= 1.5 && s.q === 0 && sinceHold > 10 && s.at % (per * 2) === 0) { note.long = Math.min(4, Math.max(1, Math.floor(sings))); sinceHold = 0; }
    if (note.long) { const a = slots[Math.min(slots.length - 1, s.i + Math.round(note.long * per))]; note.end = a.t; note.long = note.end - note.t; if (note.long < .3) { note.long = 0; delete note.end; } else { if (plan.lift && Math.round(s.b * 7) % plan.lift === 0) note.lift = true; if (room < note.long) busy = note; } }
    if (!busy && s.q === 0 && gap > plan.gap * 1.5 && room > plan.gap * 1.3 && s.size * .6 + s.lo * .5 + s.hi * .3 >= enough) {
      const half = lanes / 2, other = lane < half - .5 ? (Math.round(s.pitch) & 1 ? lanes - 1 : lanes - 2) : lane >= half + .5 || lanes === 4 ? (Math.round(s.pitch) & 1 ? 0 : 1) : (Math.round(s.pitch) & 1 ? 0 : lanes - 1);
      notes.push({ ...note, lane: other });
      if (level === 4 && s.at === 0 && s.size > .9 && !note.long) { const third = [...Array(lanes).keys()].find(l => l !== lane && l !== other && Math.abs(l - lane) > 1); if (third !== undefined) notes.push({ ...note, lane: third }); }
    }
    before = { t: s.t, lane, p };
  });
  // Fingers have to be able to do it: time to let go before the same lane comes again.
  notes.sort((a, b) => a.t - b.t || a.lane - b.lane); const ends = Array(lanes).fill(null), least = Math.min(.24, plan.jack * .72), keep = [];
  for (const note of notes) {
    const free = l => !ends[l] || note.t - (ends[l].end || ends[l].t) >= least || (ends[l].end && ends[l].end - ends[l].t > .45 && note.t - ends[l].t > .45 + least), with2 = keep.filter(o => o.t === note.t).map(o => o.lane);
    if (!free(note.lane)) { const other = [1, -1, 2, -2, 3, -3].map(d => note.lane + d).find(l => l >= 0 && l < lanes && free(l) && !with2.includes(l) && !(ends[l]?.end > note.t)); if (other === undefined) continue; note.lane = other; }
    const was = ends[note.lane]; if (was?.end && note.t - was.end < least) { was.end = note.t - least; was.long = was.end - was.t; delete was.lift; }
    ends[note.lane] = note; keep.push(note);
  }
  notes.splice(0, notes.length, ...keep);
  // Gold: the fullest two bars of every eight. Hit all of it and there is a piece of extra edition.
  const golds = [], groups = new Map(); notes.forEach(note => { const two = Math.floor(note.b / 8 + 1e-6), block = Math.floor(two / 4); if (!groups.has(block)) groups.set(block, new Map()); const g = groups.get(block); g.set(two, (g.get(two) || 0) + 1); });
  for (const [, g] of groups) { const [two, many] = [...g].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]; if (many >= 4) { const id = golds.length, mine = notes.filter(note => Math.floor(note.b / 8 + 1e-6) === two); mine.forEach(note => { note.gold = id; }); golds.push(mine.length); } }
  notes.forEach(note => { note.t = +note.t.toFixed(4); if (note.end) note.end = +note.end.toFixed(4); delete note.b; });
  return { notes, golds, lanes, rating: rate(notes) };
}
// The same notes slower or faster. Twice on one lane within a tenth of a second is for nobody.
export function atSpeed(made, speed) {
  if (Math.abs(speed - 1) < .001) return made; const ends = [], notes = [];
  for (const note of made.notes) { const t = note.t / speed, was = ends[note.lane]; if (speed > 1 && was !== undefined && t - was < .1) continue; const next = { ...note, t: +t.toFixed(4), long: note.long / speed }; if (note.end) next.end = +(note.end / speed).toFixed(4); ends[note.lane] = next.end || t; notes.push(next); }
  return { ...made, notes, golds: made.golds.map((_, id) => notes.filter(note => note.gold === id).length), rating: rate(notes) };
}
// How hard it is, 1 to 10, the same yardstick for every song and level: the busiest seconds count most.
export function rate(notes) {
  if (notes.length < 4) return 1;
  let work = []; for (let i = 0, was = null; i < notes.length; i += 1) { const note = notes[i], gap = was ? note.t - was.t : 1; work.push([note.t, gap < .01 ? .45 : 1 + (was && was.lane === note.lane && gap < .3 ? .35 : 0) + (note.lift ? .3 : 0)]); was = note; }
  const windows = []; for (let t = notes[0].t, j = 0; t < notes.at(-1).t; t += 1) { let sum = 0; for (let i = j; i < work.length && work[i][0] < t + 4; i += 1) { if (work[i][0] < t) j = i + 1; else sum += work[i][1]; } windows.push(sum / 4); }
  windows.sort((a, b) => b - a); const at = q => windows[Math.min(windows.length - 1, Math.floor(windows.length * q))] || 0;
  return +clamp((at(.06) * .55 + at(.4) * .45) * 1.06, 1, 10).toFixed(1);
}
