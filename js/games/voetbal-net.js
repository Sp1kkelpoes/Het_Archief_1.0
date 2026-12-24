// Online matches of SCHIZO VOETBAL. One browser runs the match (the runner): it hears what
// everybody presses, lets the bots think, and tells the others how things stand a few times
// a second. The others work ahead with the same engine, so your own man reacts at once, and
// slide gently to what the runner says. When the runner leaves, the next one simply goes on.
import { RATE, PHASE, IDLE, SEATS, MEN, createMatch, copy, step, freeze, thaw, valid, minute, seatTeam } from "./voetbal-engine.js?v=editie-8";
import { createMinds } from "./voetbal-bots.js?v=editie-8";

const TICK = 1000 / RATE;
// Realtime allows a limited number of messages a second, so more people means fewer each.
const pace = people => (people <= 1 ? 1e9 : people <= 3 ? 90 : people <= 5 ? 130 : 180);

// How good every man is, from what the room says. 5 is GEM, 6 a mix.
export const levelsOf = fill => Array.from({ length: MEN }, (_, i) => { const level = fill[i < 11 ? 0 : 1]; return level === 6 ? (i % 2 ? 5 : 3) : level; });
export const isGemMan = (fill, i) => levelsOf(fill)[i] === 5;

export function createFootball({ supabase, me, onState, onEvent, onGone }) {
  let state = null, seat = 0, closed = false;
  let game = null, think = null, levels = [], round = 0;
  let input = IDLE, sentInput = -1, sentAt = 0, heard = Array(SEATS).fill(IDLE), toldAt = 0, seenEvents = 0;
  let clock = 0, lastWord = 0, log = [], reported = "", toldEnd = 0, paused = false;
  let main = null, own = null, others = new Map(), beatTimer = 0, worker = null;
  let drift = [];             // how far every man and the ball still are from the truth
  let card = 0, cardFor = 0;

  const now = () => performance.now();
  const running = () => !!state && state.runner === seat;
  const people = () => state.users.map(user => (user ? 1 : 0));
  const count = () => people().reduce((a, b) => a + b, 0);

  async function call(name, args) {
    const { data, error } = await supabase.rpc(name, args);
    if (error) throw error;
    return data;
  }
  const act = (name, args) => call(name, { p_room: state.id, ...args }).then(data => { apply(data); return data; });

  function view() {
    const team = seatTeam(seat - 1);
    return {
      ...state, seat, team, host: state.host === me, me, runs: running(), humans: count(), paused,
      seats: state.users.map((user, i) => ({ seat: i + 1, team: seatTeam(i), user, me: i + 1 === seat, host: user === state.host, away: !!state.away[i], again: state.again[i] })),
      won: state.winner === team, draw: state.winner === 0, hasGem: !!state.gem,
      asker: !!state.gem && running()
    };
  }

  /* What the database says -------------------------------------------------------------- */
  function apply(next) {
    if (closed || !next) return;
    if (next.error === "not_found") { onGone(); return; }
    if (!next.id || (state && next.now < state.now)) return;
    const place = next.users.indexOf(me) + 1;
    if (!place) { onGone("removed"); return; }
    const before = state;
    if (!("code" in next)) next.code = before?.code;
    state = next;
    seat = place;
    if (state.status === "live" && round !== state.round) begin();
    if (game) {
      // Somebody came in or left: their place in the match changes along.
      if (running()) game.people = people();
      levels = levelsOf(state.fill);
    }
    if (state.status === "live" && (before?.round !== state.round || before?.runner !== state.runner || String(before?.users) !== String(state.users) || !own)) wire();
    if (before?.status === "live" && state.status === "live" && before.runner !== state.runner) { lastWord = now(); clock = now(); if (running()) onEvent({ type: "takeover" }); }
    if (state.status !== "live") unwire();
    onState(view(), before);
  }
  const rules = () => ({ ...state.rules, seed: state.seed });
  function begin() {
    round = state.round;
    game = createMatch({ ...rules(), people: people() });
    think = createMinds();
    levels = levelsOf(state.fill);
    heard = Array(SEATS).fill(IDLE);
    input = IDLE; sentInput = -1;
    log = []; reported = ""; toldEnd = 0; seenEvents = 0; drift = []; paused = false;
    clock = lastWord = now();
  }

  /* Channels ------------------------------------------------------------------------------- */
  const topic = number => `voetbal:${state.id}:${state.round}:${number}`;
  function join(number, listener) {
    const channel = supabase.channel(topic(number), { config: { private: true, broadcast: { self: false } } });
    if (listener) channel.on("broadcast", { event: "m" }, ({ payload }) => listener(payload));
    channel.subscribe();
    return channel;
  }
  // The runner listens to everybody, everybody listens to the runner.
  function wire() {
    const wanted = new Set(running() ? state.users.flatMap((user, i) => (user && i + 1 !== seat ? [i + 1] : [])) : [state.runner]);
    const name = topic(seat);
    if (own?.name !== name) { if (own) supabase.removeChannel(own.channel); own = { name, channel: join(seat) }; }
    for (const [key, channel] of others) if (!wanted.has(channel.number) || key !== topic(channel.number)) { supabase.removeChannel(channel.channel); others.delete(key); }
    for (const number of wanted) if (!others.has(topic(number))) others.set(topic(number), { number, channel: join(number, payload => hear(number, payload)) });
    sentInput = -1;
  }
  function unwire() {
    if (own) supabase.removeChannel(own.channel);
    for (const { channel } of others.values()) supabase.removeChannel(channel);
    own = null; others.clear();
  }
  const send = payload => own?.channel.send({ type: "broadcast", event: "m", payload });

  function hear(number, payload) {
    if (closed || !payload || !game) return;
    // The answer to a question of Gerrit or GEM is only for show.
    if (Number.isInteger(payload.talk) && [0, 1, 2].includes(payload.pick)) { onEvent({ type: "answer", seat: number, talk: payload.talk, pick: payload.pick }); return; }
    if (running()) { if (valid(payload.i)) heard[number - 1] = payload.i; return; }
    if (number !== state.runner || !payload.g) return;
    const next = thaw(payload.g, { ...rules() });
    if (!next || (next.tick < game.tick - 900 && next.phase !== PHASE.over && game.count > 0 && next.count < game.count - 30)) return;
    lastWord = now();
    // Work ahead: the message is as old as it took to get here, roughly half a trip.
    const seats = next.held.slice();
    seats[seat - 1] = input;
    const ahead = Math.min(16, Math.max(0, Math.round(Number(payload.l) || 5)));
    collect(next);
    for (let k = 0; k < ahead; k += 1) step(next, seats, null);
    // What was drawn and what is true may differ a bit; that difference melts away.
    const gap = (from, to, old) => { const d = [from.x + (old?.[0] || 0) - to.x, from.y + (old?.[1] || 0) - to.y, from.z + (old?.[2] || 0) - to.z]; return Math.hypot(...d) > 5 ? [0, 0, 0] : d; };
    drift = [gap(game.ball, next.ball, drift[0]), ...next.men.map((m, i) => gap(game.men[i], m, drift[i + 1]))];
    game = next;
    clock = now();
  }
  // Every event exactly once, also when several arrive in one message.
  function collect(from) {
    for (const [number, , type, by, value] of from.events) {
      if (number <= seenEvents) continue;
      seenEvents = number;
      note(from, type, by, value);
      onEvent({ type, by, value, game: from });
    }
  }
  function note(from, type, by, value) {
    const at = from.so.on ? 90 : minute(from);
    if (type === "goal") log.push([at, by >= 0 && (by < 11 ? 1 : 2) !== value ? "own" : "goal", by, value]);
    else if (type === "yellow" || type === "red") log.push([at, type, by, value]);
    else if (type === "penalty") log.push([at, type, by, value]);
    else if (type === "wiki") log.push([at, value === 1 ? "joker" : "wiki", -1, value]);
    if (log.length > 60) log.splice(0, log.length - 60);
  }

  /* The match ----------------------------------------------------------------------------------- */
  function report() {
    const done = game.phase === PHASE.over, at = minute(game), key = [game.s1, game.s2, game.so.a, game.so.b, log.length, Math.floor(at / 15), done].join();
    // The end is told until the database agrees that enough time has passed.
    if (key === reported && !(done && now() - toldEnd > 1500)) return;
    reported = key;
    if (done) toldEnd = now();
    const round4 = state.round, body = { s1: game.s1, s2: game.s2, p1: game.so.a, p2: game.so.b, minute: at, log, over: done };
    const again = tries => act("voetbal_score", { p_round: round4, p: body })
      .catch(() => { if (tries && !closed && state.round === round4) setTimeout(() => again(tries - 1), 900); });
    again(done ? 0 : 2);
  }
  // Also runs when the tab is hidden, so the others can play on.
  function advance() {
    if (!game || closed || state.status !== "live") return;
    const time = now();
    if (paused) { clock = time; return; }
    if (running()) {
      let steps = Math.min(90, Math.floor((time - clock) / TICK));
      if (steps <= 0) return;
      clock += steps * TICK;
      if (time - clock > 1500) clock = time;
      while (steps-- > 0 && game.phase !== PHASE.over) {
        const plan = state.gem?.plan, bots = think(game, levels, plan ? [null, plan, plan] : []);
        const seats = heard.map((value, i) => (bots.seats[i] ?? value));
        seats[seat - 1] = steady();
        step(game, seats, bots.men);
        collect(game);
      }
      report();
      if (count() > 1 && time - toldAt >= pace(count())) { toldAt = time; send({ g: freeze(game) }); }
    } else {
      // Not further than a second without news: then everything stands still.
      if (time - lastWord > 1100) { clock = time; return; }
      let steps = Math.min(30, Math.floor((time - clock) / TICK));
      if (steps <= 0) return;
      clock += steps * TICK;
      const seats = game.held.slice();
      while (steps-- > 0) { seats[seat - 1] = steady(); step(game, seats, null); }
      const value = steady();
      if (value !== sentInput && time - sentAt > (count() > 4 ? 150 : 90)) { sentInput = value; sentAt = time; send({ i: value }); } else if (time - sentAt > 1000) { sentAt = time; send({ i: value }); }
    }
  }
  // A card is held down long enough to survive the network.
  const steady = () => (cardFor > now() ? (input & 4095) | card << 12 : input & 4095);

  // A worker keeps time when the browser puts a hidden tab to sleep.
  function timer() {
    try {
      const url = URL.createObjectURL(new Blob(["setInterval(() => postMessage(0), 40)"], { type: "text/javascript" }));
      worker = new Worker(url);
      worker.onmessage = () => { if (document.hidden) advance(); };
      URL.revokeObjectURL(url);
    } catch { worker = null; }
  }

  async function beat() {
    clearTimeout(beatTimer);
    if (closed) return;
    try { await act("voetbal_beat"); } catch { if (!closed) onEvent({ type: "offline" }); }
    if (!closed) beatTimer = setTimeout(beat, state.status === "live" && !running() && now() - lastWord > 2500 ? 1200 : 3000);
  }

  // One screen frame: where everything is right now, for drawing.
  function frame(seconds, pressed) {
    if (Number.isInteger(pressed)) input = pressed;
    advance();
    const fade = Math.exp(-seconds * 9);
    drift.forEach(d => { d[0] *= fade; d[1] *= fade; d[2] *= fade; });
    return { game, drift, stale: !running() && now() - lastWord > 1100, seat: seat - 1 };
  }

  return {
    async start(first) {
      apply(first);
      if (closed) return;
      timer();
      try { await supabase.realtime?.setAuth?.(); } catch { /* the heartbeat also works alone */ }
      if (closed) return;
      main = supabase.channel(`voetbal:${first.id}`, { config: { private: true } }).on("broadcast", { event: "state" }, message => apply(message.payload)).subscribe();
      beat();
    },
    frame, view, game: () => game, log: () => log, copy: () => copy(game),
    side: team => act("voetbal_side", { p_team: team }),
    kick: number => act("voetbal_kick", { p_seat: number }),
    setup: (nextRules, fill, open) => act("voetbal_setup", { p_rules: nextRules, p_fill: fill, p_open: open }),
    begin: () => act("voetbal_start"),
    again: () => act("voetbal_again"),
    lobby: () => act("voetbal_lobby"),
    card(which) { card = which; cardFor = now() + 260; },
    // Alone against bots there is nobody to keep waiting.
    pause(value) { if (count() === 1 && state.status === "live") { paused = value; clock = now(); onState(view(), state); } },
    tell: (talk, pick) => send({ talk, pick }),
    async leave() {
      const id = state?.id;
      closed = true;
      clearTimeout(beatTimer);
      worker?.terminate();
      unwire();
      if (main) supabase.removeChannel(main);
      if (id) await supabase.rpc("voetbal_leave", { p_room: id }).then(() => {}, () => {});
    }
  };
}
