// Online games of TEGENSLAG: a room with two or four seats, people and bots mixed.
// The database decides every hit, point and result (see supabase/games-kamers.sql).
// This file predicts what the answer will be, so that the ball never waits for the
// network, and corrects itself when it was wrong.
//
// Seats 1 and 2 are the left team, 3 and 4 the right team; one against one uses 1 and 3.
// On screen your own team is always on the left.
import { FIELD, PLATE_SPEED, MAX_SPEED, COUNTER_SPEED, reflect } from "./tegenslag-engine.js?v=editie-32";

const LEFT = FIELD.plane + FIELD.r;
const RIGHT = FIELD.w - LEFT;
const PLATES = [0, 40, 56, 76];
const GROWTH = [1, 1.045, 1.09];
const teamOf = seat => (seat < 3 ? 1 : 2);
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const planeOf = leg => (leg.vx < 0 ? LEFT : RIGHT);
const arrivalOf = leg => leg.t0 + Math.abs(planeOf(leg) - leg.bx) / Math.abs(leg.vx) * 1000;

export function createParty({ supabase, me, onState, onEvent, onGone }) {
  let state = null;
  let seat = 0;
  let cur = null;             // the leg on screen: confirmed or predicted
  let offset = null;          // server clock minus local clock
  let bestTrip = Infinity;
  const plates = [1, 2, 3, 4].map(number => ({ seat: number, y: FIELD.h / 2, target: FIELD.h / 2 }));
  let armedUntil = 0;
  let answered = -1;          // last leg this client reported
  let claimAt = 0;            // when a silent player or a bot's miss may be reported again
  let gap = { x: 0, y: 0 };   // visual correction, fades out
  let channel = null, live = null, online = false;
  let beatTimer = 0, closed = false, sentTarget = null, sentAt = 0;
  const ballKey = {};
  let hitters = [0, 0, 0];    // who touched the ball last, per team
  let told = new Set();       // sabotage that has been announced
  let presses = { n: 0 };     // the button mash: how far the others are
  let reported = 0;
  let lastPoint = 0;          // server time of the last point, to recognise GEM's last word

  const clock = () => performance.now() + performance.timeOrigin;
  const now = () => clock() + (offset || 0);
  const flip = value => (teamOf(seat) === 2 ? FIELD.w - value : value);

  async function call(name, args) {
    const started = clock();
    const { data, error } = await supabase.rpc(name, args);
    const ended = clock();
    if (error) throw error;
    if (data?.now) {
      // The fastest round trip gives the most honest clock; old samples slowly expire.
      const trip = ended - started;
      bestTrip = Math.min(bestTrip * 1.04, 4000);
      if (offset === null || trip <= bestTrip) { bestTrip = trip; offset = data.now - (started + ended) / 2; }
    }
    return data;
  }
  const act = (name, args) => call(name, { p_room: state.id, ...args }).then(data => { apply(data); return data; });

  function place(leg, time) {
    const seconds = Math.max(0, time - leg.t0) / 1000;
    return { x: leg.bx + leg.vx * seconds, y: reflect(leg.by + leg.vy * seconds) };
  }
  function range(number, half) {
    if (state.size === 2 && state.rules.split === "half") return number % 2 ? [half, FIELD.h / 2] : [FIELD.h / 2, FIELD.h - half];
    return [half, FIELD.h - half];
  }

  // Everybody starts in the middle of the part they cover.
  const homeOf = number => FIELD.h * (state.size === 2 && state.rules.split === "half" ? (number % 2 ? .25 : .75) : .5);

  /* What the server says ------------------------------------------------------------ */
  // Shows another leg; the ball glides from where it was drawn to where it really is.
  function show(leg, glide) {
    const time = now();
    if (glide && cur) {
      const was = place(cur, time), real = place(leg, time);
      gap = { x: was.x + gap.x - real.x, y: was.y + gap.y - real.y };
      if (Math.hypot(gap.x, gap.y) > 260) gap = { x: 0, y: 0 };
    } else gap = { x: 0, y: 0 };
    cur = leg;
    claimAt = 0;
  }
  const hitBy = (leg, next) => {
    hitters[teamOf(leg.turn)] = leg.turn;
    onEvent({ type: next.hot ? "counter" : "hit", seat: leg.turn, rally: next.rally, mine: leg.turn === seat, ours: teamOf(leg.turn) === teamOf(seat), x: flip(next.bx), y: next.by, speed: next.speed });
  };

  function apply(next) {
    if (closed || !next) return;
    if (next.error === "not_found") { onGone(); return; }
    if (!next.id || (state && next.now < state.now)) return;
    const place4 = next.users.indexOf(me) + 1;
    if (!place4) { onGone("removed"); return; }
    const before = state;
    if (!("code" in next)) next.code = before?.code;
    state = next;
    seat = place4;
    const points = `${next.round}:${next.s1 + next.s2}`;
    const legs = next.status === "live" ? next.legs : [];
    legs.forEach(leg => { leg.points = points; leg.sure = true; });
    if (!before || before.round !== next.round) { answered = -1; armedUntil = 0; hitters = [0, 0, 0]; told = new Set(); presses = { n: 0 }; reported = 0; plates.forEach(plate => { plate.y = plate.target = homeOf(plate.seat); }); }
    if (!legs.length) cur = next.status === "live" ? null : cur;
    else {
      const time = now();
      const latest = () => legs.filter(leg => leg.t0 <= time).pop() || legs[0];
      if (!cur || cur.points !== points) show(latest(), false);
      else if (!cur.sure) {
        const real = legs.find(leg => leg.n === cur.n);
        if (real) show(real, true); else if (legs[0].n > cur.n) show(latest(), true);
      } else if (legs[0].n > cur.n + 1) show(latest(), true);
      else cur = legs.find(leg => leg.n === cur.n) || cur;
    }
    if (before?.status === "live" && before.round === next.round && before.s1 + before.s2 !== next.s1 + next.s2) {
      lastPoint = next.now - 50;
      const mine = teamOf(seat) === 1 ? next.s1 > before.s1 : next.s2 > before.s2;
      const team = mine ? teamOf(seat) : 3 - teamOf(seat);
      const own = team === 1 ? next.s1 : next.s2, other = team === 1 ? next.s2 : next.s1;
      onEvent({ type: mine ? "point" : "miss", seat: hitters[team] || team * 2 - 1, hot: !!before.legs.at(-1)?.hot, own, other, over: next.status !== "live", target: next.rules.points });
    }
    if (before?.status === "live" && next.status === "live") next.users.forEach((user, i) => { if (!user && before.users[i]) onEvent({ type: "takeover" }); });
    onState(view(), before);
  }

  // What is going on right now. Bots play their cards ahead of time, hence the check.
  const hexes = () => (state.hex || []).filter(hex => hex.from <= now() && hex.until > now()).map(hex => ({ ...hex, ours: hex.team === teamOf(seat) }));
  // The average number of presses per team, with your own count from your own keyboard.
  function pushes(own) {
    const mash = state.mash, part = clamp((now() - mash.from) / (mash.to - mash.from), 0, 1), sum = [0, 0, 0], many = [0, 0, 0];
    for (const number of [1, 2, 3, 4]) {
      if (state.size === 1 && number % 2 === 0) continue;
      const i = number - 1;
      sum[teamOf(number)] += number === seat ? Math.min(60, own) : !state.users[i] ? Math.floor(mash.b[i] * part) : mash.c[i] ?? (presses.n === mash.n ? presses[number] || 0 : 0);
      many[teamOf(number)] += 1;
    }
    const mine = teamOf(seat);
    return [sum[mine] / many[mine], sum[3 - mine] / many[3 - mine]];
  }
  async function hammered(n, count) {
    if (reported === n) return;
    reported = n;
    for (let i = 0; i < 4 && !closed && state.mash?.n === n && state.mash.won === undefined; i += 1) {
      try { await act("party_mash", { p_n: n, p_count: count }); break; } catch { await new Promise(done => setTimeout(done, 250)); }
    }
    // Somebody stays silent: after a moment the referee decides without them.
    await new Promise(done => setTimeout(done, Math.max(0, (state.mash?.to || 0) + 1650 - now())));
    if (!closed && state.mash?.n === n && state.mash.won === undefined) act("party_beat").catch(() => {});
  }

  // The room from this player's point of view.
  function view() {
    const left = teamOf(seat) === 1;
    const seats = [1, 2, 3, 4].filter(number => state.size === 2 || number % 2).map(number => ({
      seat: number, team: teamOf(number), ours: teamOf(number) === teamOf(seat), me: number === seat,
      user: state.users[number - 1], bot: state.bots[number - 1], host: state.users[number - 1] === state.host,
      away: !!state.away[number - 1], again: state.again[number - 1]
    }));
    return {
      id: state.id, kind: state.kind, status: state.status, code: state.code, open: state.open, round: state.round,
      size: state.size, rules: state.rules, ranked: state.ranked, seat, seats, host: state.host === me, paused: state.paused,
      humans: seats.filter(place => place.user).length,
      score: left ? state.s1 : state.s2, foeScore: left ? state.s2 : state.s1, points: state.s1 + state.s2,
      charge: state.charge[seat - 1], need: state.rules.charge, turn: cur?.turn || 0, rally: cur?.rally || 0,
      cards: state.cards?.[seat - 1] || [], hexes: hexes(), mash: state.mash ? { n: state.mash.n, from: state.mash.from, to: state.mash.to, won: state.mash.won === undefined ? undefined : !state.mash.won ? 0 : state.mash.won === teamOf(seat) ? 1 : -1 } : null,
      away: seats.some(place => place.away && !place.me),
      // One browser asks GEM to think: that of the first player who is really there.
      asker: state.bots.includes(5) && !!seats.find(place => place.user && !place.away)?.me,
      gem: state.gem && { ...state.gem, last: state.gem.n > lastPoint },
      won: state.winner === teamOf(seat), reason: state.reason, bestRally: state.best_rally,
      startsIn: cur ? cur.t0 - now() : 0
    };
  }

  /* Connection ------------------------------------------------------------------------- */
  async function connect(id) {
    try { await supabase.realtime?.setAuth?.(); } catch { /* the heartbeat also works alone */ }
    if (closed) return;
    channel = supabase.channel(`party:${id}`, { config: { private: true } })
      .on("broadcast", { event: "state" }, message => apply(message.payload))
      .subscribe(status => { online = status === "SUBSCRIBED"; });
    live = supabase.channel(`party:${id}:live`, { config: { private: true, broadcast: { self: false } } })
      .on("broadcast", { event: "plate" }, ({ payload }) => {
        // Only for show: hits are decided by what each player reports to the server.
        const plate = plates[payload?.seat - 1];
        if (plate && plate.seat !== seat && state.users[plate.seat - 1] && Number.isFinite(payload.y)) plate.target = clamp(payload.y, 0, FIELD.h);
      })
      .on("broadcast", { event: "mash" }, ({ payload }) => {
        // For show too: the count that matters is reported to the server.
        const from = payload?.seat;
        if (![1, 2, 3, 4].includes(from) || from === seat || payload.n !== state.mash?.n || !Number.isFinite(payload.count)) return;
        if (presses.n !== payload.n) presses = { n: payload.n };
        presses[from] = clamp(payload.count, 0, 60);
      })
      .on("broadcast", { event: "answer" }, ({ payload }) => {
        // Only for show as well: what somebody told the pigeon.
        const from = payload?.seat;
        if ([1, 2, 3, 4].includes(from) && from !== seat && state.users[from - 1] && Number.isInteger(payload.talk) && [0, 1, 2].includes(payload.pick)) onEvent({ type: "answer", seat: from, talk: payload.talk, pick: payload.pick });
      })
      .subscribe();
    beat();
  }
  function disconnect() {
    clearTimeout(beatTimer);
    if (channel) supabase.removeChannel(channel);
    if (live) supabase.removeChannel(live);
    channel = live = null;
  }
  async function beat() {
    clearTimeout(beatTimer);
    if (closed) return;
    try { await act("party_beat"); } catch { if (!closed) onEvent({ type: "offline" }); }
    if (closed) return;
    clearTimeout(beatTimer);
    beatTimer = setTimeout(beat, state.status !== "live" ? 2500 : online ? 3000 : 700);
  }

  async function answer(number, y, counter, deadline) {
    while (!closed && now() < deadline) {
      try {
        const next = await act("party_hit", { p_leg: number, p_y: y, p_counter: counter });
        if (next?.error !== "too_early") return;
        await new Promise(done => setTimeout(done, 120));
      } catch { await new Promise(done => setTimeout(done, 150)); }
    }
  }
  function claim(number, time) {
    if (time < claimAt) return;
    claimAt = time + 700;
    act("party_miss", { p_leg: number }).catch(() => {});
  }

  /* One screen frame ---------------------------------------------------------------------- */
  // The same sum as party__return and party__leg in SQL.
  function predict(ball, y, counter, arrival, own) {
    const slope = clamp((ball.y - y) / (cur.half + FIELD.r), -1, 1) * (counter ? -1.15 : 1);
    const speed = Math.min(MAX_SPEED, cur.speed * GROWTH[state.rules.growth]);
    const vx = speed * (counter ? COUNTER_SPEED : 1) / Math.sqrt(1 + slope * slope);
    const rally = cur.rally + 1;
    const base = PLATES[state.rules.plate];
    const team = 3 - teamOf(cur.turn);
    const next = {
      n: cur.n + 1, points: cur.points, bx: planeOf(cur), by: ball.y, vx: cur.vx < 0 ? vx : -vx, vy: vx * slope, t0: arrival, speed, hot: counter,
      half: state.rules.shrink ? Math.max(28, base - 2 * rally) : base, rally, sure: false, guess: !own
    };
    next.turn = team * 2 - 1;
    if (state.size === 2) next.turn += state.rules.split === "half" ? Number(place(next, arrivalOf(next)).y >= FIELD.h / 2) : state.turns[team - 1] % 2;
    hitBy(cur, next);
    if (own && counter) armedUntil = 0;
    show(next, false);
  }

  function move(seconds, input, time) {
    const half = cur?.half || PLATES[state.rules.plate];
    for (const plate of plates) {
      const bot = state.bots[plate.seat - 1];
      const [low, high] = range(plate.seat, half);
      let speed = PLATE_SPEED;
      if (plate.seat === seat) plate.target = input.target;
      else if (bot) {
        // A bot's answer is already known; it walks there at an unhurried pace.
        const leg = cur && (cur.turn === plate.seat ? cur : null);
        if (leg && leg.y !== null && leg.y !== undefined && time > leg.t0) {
          plate.target = leg.y;
          speed = Math.min(PLATE_SPEED, Math.abs(leg.y - plate.y) / Math.max(.03, (arrivalOf(leg) - time) / 1000 * .7));
        } else if (!cur || teamOf(cur.turn) !== teamOf(plate.seat) || state.rules.split === "half") {
          plate.target = homeOf(plate.seat);
          speed = 190;
        } else plate.target = plate.y;
      }
      const goal = clamp(plate.target, low, high), step = speed * seconds;
      plate.y = clamp(plate.y + clamp(goal - plate.y, -step, step), low, high);
    }
    return half;
  }

  function frame(seconds, input) {
    const time = now();
    const half = move(seconds, input, time);
    const mine = plates[seat - 1];
    const need = state.rules.charge, charge = state.charge[seat - 1];
    const loaded = need > 0 && charge >= need;
    if (input.arm && loaded && time > armedUntil) { armedUntil = time + 350; onEvent({ type: "arm" }); }
    if (live && input.target !== sentTarget && time - sentAt > 125) {
      sentTarget = input.target; sentAt = time;
      live.send({ type: "broadcast", event: "plate", payload: { seat, y: input.target } });
    }

    const active = hexes();
    for (const hex of active) {
      const key = `${hex.card}${hex.from}`;
      if (!told.has(key)) { told.add(key); onEvent({ type: "card", card: hex.card, seat: hex.by, victim: hex.ours }); }
    }

    const balls = [];
    if (cur && state.status === "live") {
      // Legs that are already known follow each other without asking anybody.
      for (let next; time >= arrivalOf(cur) && (next = state.legs.find(leg => leg.n === cur.n + 1 && leg.points === cur.points));) { hitBy(cur, next); show(next, true); }
      const arrival = arrivalOf(cur);
      if (time >= arrival) {
        const ball = place(cur, arrival);
        const reach = cur.half + FIELD.r;
        if (cur.hit === false) claim(cur.n, time);
        else if (cur.turn === seat && cur.sure && answered !== cur.n) {
          // A return that is only predicted cannot be answered yet, hence "sure".
          answered = cur.n;
          if (Math.abs(ball.y - mine.y) <= reach) {
            const counter = time < armedUntil && loaded;
            answer(cur.n, mine.y, counter, arrival + 1400);
            predict(ball, mine.y, counter, arrival, true);
          } else act("party_miss", { p_leg: cur.n }).catch(() => { answered = -1; });
        } else if (cur.turn !== seat && cur.sure && state.users[cur.turn - 1] && Math.abs(ball.y - plates[cur.turn - 1].y) <= reach) {
          predict(ball, plates[cur.turn - 1].y, false, arrival, false);
        } else if (cur.turn !== seat && time > arrival + 1750) claim(cur.n, time);
      }
      // Predicted but never confirmed: the other player is gone or missed it.
      if (cur.guess && !cur.sure && time > cur.t0 + 1750) claim(cur.n - 1, time);
      const at = place(cur, time);
      const fade = Math.exp(-seconds * 14);
      gap.x *= fade; gap.y *= fade;
      balls.push({ key: ballKey, x: flip(clamp(at.x + gap.x, -60, FIELD.w + 60)), y: at.y + gap.y, vx: flip(1) === 1 ? cur.vx : -cur.vx, vy: cur.vy, hot: cur.hot, waiting: time < cur.t0 });
    }
    const partners = state.size === 2;
    const flying = !!balls.length && !balls[0].waiting;
    return {
      balls, fog: state.rules.fog, halves: partners && state.rules.split === "half",
      incoming: flying && cur.turn === seat, partner: flying && cur.turn !== seat && teamOf(cur.turn) === teamOf(seat), outgoing: flying && teamOf(cur.turn) !== teamOf(seat),
      plates: plates.filter(plate => partners || plate.seat % 2).map(plate => ({
        key: plate, y: plate.y, half, ours: teamOf(plate.seat) === teamOf(seat), me: plate.seat === seat,
        // Partners who take turns step back when it is not theirs.
        back: partners && state.rules.split === "turn" && !!cur && teamOf(cur.turn) === teamOf(plate.seat) && cur.turn !== plate.seat
      })),
      mine: mine.y, turn: cur?.turn || 0, mirror: range(seat, half).reduce((a, b) => a + b),
      hex: Object.fromEntries(active.filter(hex => hex.ours).map(hex => [hex.card, hex.from])),
      charged: loaded, armed: loaded && time < armedUntil,
      tension: Math.min(1, (cur?.rally || 0) / 20)
    };
  }

  return {
    async start(first) { apply(first); if (!closed) await connect(first.id); },
    sit: number => act("party_sit", { p_seat: number }),
    seat: (number, bot) => act("party_seat", { p_seat: number, p_bot: bot }),
    setup: (size, rules, open) => act("party_setup", { p_size: size, p_rules: rules, p_open: open }),
    begin: () => act("party_start"),
    again: () => act("party_again"),
    lobby: () => act("party_lobby"),
    pause: value => act("party_pause", { p_paused: value }),
    tell: (talk, pick) => live?.send({ type: "broadcast", event: "answer", payload: { seat, talk, pick } }),
    card: name => act("party_card", { p_card: name }),
    pushes, hammered,
    push: (n, count) => live?.send({ type: "broadcast", event: "mash", payload: { seat, n, count } }),
    height: () => plates[seat - 1].y,
    frame, view, now,
    async leave() {
      const id = state?.id;
      closed = true;
      disconnect();
      if (id) await supabase.rpc("party_leave", { p_room: id }).then(() => {}, () => {});
    }
  };
}
