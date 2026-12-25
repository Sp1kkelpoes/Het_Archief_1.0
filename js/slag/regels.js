// The rules, without a page: what a press is worth, the run, the crowd, gold and the stars.
// Points: 30 a note, 36 when perfect, 12 a beat for holding on; times 2, 3, 4 after 10, 20, 30 in a row.
export const PERFECT = .04, POINT = 30, BEST = 36, HOLD = 12, BAR = 8;
export const STARS = [.08, .18, .32, .5, .7, .95];     // share of a faultless run without extra edition; the last one is gold
const GOOD = [.13, .12, .105, .1, .095], times = run => Math.min(4, 1 + Math.floor(run / 10));

export function starsOf(share) { return STARS.filter(line => share >= line).length; }
// A faultless run without extra edition.
export function most(notes, beatLong) {
  let run = 0, sum = 0; const all = notes.flatMap(note => [[note.t, note], ...(note.lift ? [[note.end, null]] : [])]).sort((a, b) => a[0] - b[0]);
  for (const [, note] of all) { run += 1; sum += BEST * times(run); if (note?.long) sum += HOLD * note.long / beatLong(note.t) * times(run); }
  return Math.round(sum) || 1;
}
// say(kind, details): perfect, good, miss, empty, held, dropped, lift, gold, bar, extra, extra-end, times, lost.
export function createRun({ notes, golds, lanes }, { level, beatLong, say = () => {} }) {
  const wide = GOOD[level], rows = Array.from({ length: lanes }, () => []), at = Array(lanes).fill(0), held = Array(lanes).fill(null), left = [...golds], spoiled = golds.map(() => false);
  notes.forEach(note => { note.done = 0; note.off = 0; note.paid = 0; rows[note.lane].push(note); });
  const run = { score: 0, streak: 0, best: 0, perfect: 0, good: 0, miss: 0, total: notes.length + notes.filter(note => note.lift).length, crowd: .55, bars: 0, extra: 0, offs: [], held, most: most(notes, beatLong), get times() { return times(run.streak); }, get share() { return run.score / run.most; }, get stars() { return starsOf(run.share); }, get exact() { return run.total ? (run.perfect + run.good * .6) / run.total : 0; } };
  const pay = points => { run.score += points * times(run.streak) * (run.extra > 0 ? 2 : 1); };
  function hit(note, off, t, kind) {
    const was = times(run.streak), perfect = Math.abs(off) <= PERFECT; run.streak += 1; run.best = Math.max(run.best, run.streak); run[perfect ? "perfect" : "good"] += 1; run.offs.push(off);
    run.crowd = Math.min(1, run.crowd + (perfect ? .014 : .008)); pay(perfect ? BEST : POINT); say(kind === "lift" ? "lift" : perfect ? "perfect" : "good", { lane: note.lane, off, note, perfect });
    if (times(run.streak) > was) say("times", { times: times(run.streak) }); else if (run.streak % 50 === 0) say("streak", { streak: run.streak });
    if (kind !== "lift" && note.gold !== undefined && !spoiled[note.gold] && (left[note.gold] -= 1) === 0) { if (run.extra > 0) { run.extra += BAR * beatLong(t); say("bar", { bars: run.bars, longer: true }); } else if (run.bars < 4) { run.bars += 1; say("bar", { bars: run.bars }); } }
  }
  function lose(note, kind = "miss") {
    const was = run.streak; run.miss += 1; run.streak = 0; run.crowd = Math.max(0, run.crowd - .045); if (note.gold !== undefined && !spoiled[note.gold]) { spoiled[note.gold] = true; say("spoiled", { gold: note.gold }); }
    say(kind, { lane: note.lane, note, was });
  }
  const over = (note, t) => { held[note.lane] = null; note.done = t >= note.end - .12 ? 3 : 4; };
  function press(lane, t) {
    const row = rows[lane]; let i = at[lane]; while (i < row.length && row[i].done) i += 1;
    // Two close together: the nearest one, unless the first can still be had.
    const note = row[i]; if (!note || note.t - t > wide) {
      if (held[lane]) return "held";
      // Pressing at nothing. On the first two levels nobody minds.
      if (level > 1) { const was = run.streak; run.streak = 0; run.crowd = Math.max(0, run.crowd - .012); say("empty", { lane, was }); } else say("empty", { lane, was: 0 });
      return "empty";
    }
    at[lane] = i + 1; note.off = t - note.t; note.done = 1; hit(note, note.off, t);
    if (note.long) { held[lane] = note; note.done = 2; note.paid = Math.max(note.t, t); }
    return "hit";
  }
  function release(lane, t) {
    const note = held[lane]; if (!note) return;
    settle(note, t);
    if (note.lift) { if (Math.abs(t - note.end) <= wide) hit(note, t - note.end, t, "lift"); else lose(note, "early"); over(note, t); }
    else { if (t < note.end - .12) say("dropped", { lane, note }); over(note, t); }
  }
  // What somebody holds is paid as it goes.
  function settle(note, t) { const until = Math.min(t, note.end); if (until > note.paid) { pay(HOLD * (until - note.paid) / beatLong(note.t)); note.paid = until; } }
  function update(t, seconds) {
    if (run.extra > 0 && (run.extra -= seconds) <= 0) { run.extra = 0; say("extra-end"); }
    for (let lane = 0; lane < lanes; lane += 1) {
      const row = rows[lane]; while (at[lane] < row.length && (row[at[lane]].done || t - row[at[lane]].t > wide)) { const note = row[at[lane]]; at[lane] += 1; if (!note.done) { note.done = -1; lose(note); if (note.lift) lose(note, "quiet"); } }
      const note = held[lane]; if (!note) continue; settle(note, t);
      if (!note.lift && t >= note.end) { say("held", { lane, note }); over(note, t); } else if (note.lift && t > note.end + wide) { lose(note, "late"); over(note, t); }
    }
  }
  function extra(t) { if (!run.bars || run.extra > 0) return false; run.extra = run.bars * BAR * beatLong(t); run.bars = 0; say("extra", { long: run.extra }); return true; }
  return Object.assign(run, { press, release, update, activate: extra, points: () => Math.round(run.score) });
}
