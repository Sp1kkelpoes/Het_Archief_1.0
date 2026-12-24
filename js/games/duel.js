// Online duels for TEGENSLAG. The database decides every hit, point and result
// (see supabase/games-tegenslag.sql); this file predicts what the answer will be so
// that the ball never waits for the network, and corrects itself when it was wrong.
import { FIELD, CHARGE, bounce, reflect, slide } from "./tegenslag-engine.js";

const LEFT = FIELD.plane + FIELD.r;
const RIGHT = FIELD.w - LEFT;
const REACH = FIELD.half + FIELD.r;
const arrivalOf = leg => leg.t0 + Math.abs((leg.vx < 0 ? LEFT : RIGHT) - leg.bx) / Math.abs(leg.vx) * 1000;

export function createDuel({ supabase, me, onState, onEvent, onGone }) {
  let state = null;
  let side = 0;
  let leg = null;             // the leg on screen: confirmed or predicted
  let offset = null;          // server clock minus local clock
  let bestTrip = Infinity;
  let mine = FIELD.h / 2;
  let theirs = FIELD.h / 2;
  let theirTarget = FIELD.h / 2;
  let armedUntil = 0;
  let answered = -1;          // last leg this client reported
  let claimAt = 0;            // when a silent opponent was last reported
  let gap = { x: 0, y: 0 };   // visual correction, fades out
  let channel = null;
  let live = null;
  let online = false;
  let beatTimer = 0;
  let closed = false;
  let sentTarget = null;
  let sentAt = 0;
  const ballKey = {};

  const clock = () => performance.now() + performance.timeOrigin;
  const now = () => clock() + (offset || 0);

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

  const flip = value => (side === 2 ? FIELD.w - value : value);
  function place(at, time) {
    const seconds = Math.max(0, time - at.t0) / 1000;
    return { x: at.bx + at.vx * seconds, y: reflect(at.by + at.vy * seconds) };
  }

  function apply(next) {
    if (closed || !next?.id || next.error === "not_found") return;
    if (state && next.id === state.id && next.now < state.now) return;
    const before = state;
    state = next;
    side = next.p1 === me ? 1 : 2;
    if (next.status === "live" && next.bx !== null) {
      const changed = !leg || leg.number !== next.leg || !leg.sure;
      if (changed && (!leg || next.leg >= leg.number || next.s1 + next.s2 !== leg.points)) {
        const time = now();
        const was = leg ? place(leg, time) : null;
        const fresh = { number: next.leg, points: next.s1 + next.s2, bx: next.bx, by: next.by, vx: next.vx, vy: next.vy, t0: next.t0, speed: next.speed, hot: String(next.event).startsWith("counter"), sure: true };
        if (was && leg.points === fresh.points) {
          const real = place(fresh, time);
          gap = { x: was.x + gap.x - real.x, y: was.y + gap.y - real.y };
          if (Math.hypot(gap.x, gap.y) > 260) gap = { x: 0, y: 0 };
          // Heard, not seen: a return by the other player that was not predicted.
          if (fresh.number > leg.number) onEvent({ type: fresh.hot ? "counter" : "hit", mine: false, x: flip(fresh.bx), y: fresh.by, speed: fresh.speed });
        } else gap = { x: 0, y: 0 };
        leg = fresh;
      }
      if (before && before.status === "live" && before.s1 + before.s2 !== next.s1 + next.s2) {
        const won = side === 1 ? next.s1 > before.s1 : next.s2 > before.s2;
        onEvent({ type: won ? "point" : "miss" });
      }
    }
    if (next.next && (!before || before.next !== next.next)) { onState(view(), before); follow(next.next); return; }
    onState(view(), before);
  }

  // The state from this player's point of view.
  function view() {
    const one = side === 1;
    return {
      id: state.id, kind: state.kind, status: state.status, code: state.code, side,
      foe: one ? state.p2 : state.p1,
      ready: one ? state.ready1 : state.ready2, foeReady: one ? state.ready2 : state.ready1,
      score: one ? state.s1 : state.s2, foeScore: one ? state.s2 : state.s1,
      charge: one ? state.charge1 : state.charge2,
      away: one ? state.away2 : state.away1,
      again: one ? state.again1 : state.again2, foeAgain: one ? state.again2 : state.again1,
      won: state.winner === me, reason: state.reason, event: state.event, rally: state.rally, bestRally: state.best_rally,
      startsIn: state.t0 ? state.t0 - now() : 0, points: state.s1 + state.s2, leg: state.leg
    };
  }

  async function connect(id) {
    disconnect();
    online = false;
    try { await supabase.realtime?.setAuth?.(); } catch { /* the heartbeat also works alone */ }
    if (closed) return;
    channel = supabase.channel(`duel:${id}`, { config: { private: true } })
      .on("broadcast", { event: "state" }, message => apply(message.payload))
      .subscribe(status => { online = status === "SUBSCRIBED"; });
    live = supabase.channel(`duel:${id}:live`, { config: { private: true, broadcast: { self: false } } })
      .on("broadcast", { event: "plate" }, ({ payload }) => {
        if (payload?.by !== me && Number.isFinite(payload?.y)) theirTarget = Math.max(0, Math.min(FIELD.h, payload.y));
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
    if (closed || !state) return;
    const id = state.id;
    try {
      const next = await call("duel_beat", { p_match: id });
      if (closed || state?.id !== id) return;
      if (next?.error === "not_found") { onGone(); return; }
      apply(next);
    } catch { onEvent({ type: "offline" }); }
    if (closed || state?.id !== id) return;
    const pause = state.status === "live" ? (online ? 3000 : 700) : 2500;
    clearTimeout(beatTimer);
    beatTimer = setTimeout(beat, pause);
  }
  async function follow(id) {
    // Rematch: the server already made the next match for both players.
    leg = null; answered = -1; gap = { x: 0, y: 0 }; mine = theirs = theirTarget = FIELD.h / 2;
    try {
      const next = await call("duel_beat", { p_match: id });
      state = null;
      apply(next);
      connect(id);
    } catch { onEvent({ type: "offline" }); }
  }

  async function answer(number, y, counter, deadline) {
    while (!closed && now() < deadline) {
      try {
        const next = await call("duel_hit", { p_match: state.id, p_leg: number, p_y: y, p_counter: counter });
        if (next?.error === "too_early") { await new Promise(done => setTimeout(done, 120)); continue; }
        apply(next);
        return;
      } catch { await new Promise(done => setTimeout(done, 150)); }
    }
  }
  const concede = number => call("duel_miss", { p_match: state.id, p_leg: number }).then(apply).catch(() => { answered = -1; });

  function claim(number, time) {
    if (time < claimAt) return;
    claimAt = time + 700;
    concede(number);
  }

  // One screen frame. Returns what the arena has to draw.
  function frame(seconds, input) {
    const time = now();
    mine = slide(mine, input.target, seconds);
    theirs = slide(theirs, theirTarget, seconds);
    const charge = side === 1 ? state.charge1 : state.charge2;
    if (input.arm && charge >= CHARGE && time > armedUntil) { armedUntil = time + 350; onEvent({ type: "arm" }); }

    if (live && input.target !== sentTarget && time - sentAt > 125) {
      sentTarget = input.target; sentAt = time;
      live.send({ type: "broadcast", event: "plate", payload: { by: me, y: input.target } });
    }

    const balls = [];
    let incoming = false;
    if (leg && state.status === "live") {
      const toMe = (leg.vx < 0) === (side === 1);
      const arrival = arrivalOf(leg);
      incoming = toMe && time >= leg.t0;
      if (time >= arrival) {
        const ball = place(leg, arrival);
        // A return by the other player that is only predicted cannot be answered yet.
        if (toMe && leg.sure && answered !== leg.number) {
          answered = leg.number;
          if (Math.abs(ball.y - mine) <= REACH) {
            const counter = time < armedUntil && charge >= CHARGE;
            answer(leg.number, mine, counter, arrival + 1400);
            predict(ball, mine, counter, arrival, true);
          } else concede(leg.number);
        } else if (!toMe && leg.sure && Math.abs(ball.y - theirs) <= REACH) {
          predict(ball, theirs, false, arrival, false);
        } else if (!toMe && time > arrival + 1750) claim(leg.number, time);
      }
      // Predicted but never confirmed: the other player is gone or missed it.
      if (leg.guess && !leg.sure && time > leg.t0 + 1750) claim(leg.number - 1, time);
      const at = place(leg, time);
      const fade = Math.exp(-seconds * 14);
      gap.x *= fade; gap.y *= fade;
      balls.push({ key: ballKey, x: flip(Math.max(-60, Math.min(FIELD.w + 60, at.x + gap.x))), y: at.y + gap.y, vx: flip(1) === 1 ? leg.vx : -leg.vx, vy: leg.vy, hot: leg.hot, waiting: time < leg.t0 });
    }
    return {
      balls, incoming, outgoing: !!balls.length && !incoming && !balls[0].waiting,
      me: { y: mine, half: FIELD.half }, foe: { y: theirs, half: FIELD.half },
      charged: charge >= CHARGE, armed: time < armedUntil && charge >= CHARGE,
      tension: Math.min(1, (state.rally || 0) / 20)
    };
  }
  function predict(ball, plate, counter, arrival, own) {
    const out = bounce({ speed: leg.speed, offset: (ball.y - plate) / REACH, direction: leg.vx < 0 ? 1 : -1, counter });
    leg = { number: leg.number + 1, points: leg.points, bx: leg.vx < 0 ? LEFT : RIGHT, by: ball.y, vx: out.vx, vy: out.vy, t0: arrival, speed: out.speed, hot: counter, sure: false, guess: !own };
    onEvent({ type: counter ? "counter" : "hit", mine: own, x: flip(leg.bx), y: ball.y, speed: out.speed });
    if (own && counter) armedUntil = 0;
  }

  return {
    async start(first) { apply(first); await call("duel_beat", { p_match: first.id }).then(apply).catch(() => {}); await connect(first.id); },
    ready: value => call("duel_ready", { p_match: state.id, p_ready: value }).then(apply),
    again: () => call("duel_rematch", { p_match: state.id }).then(apply),
    frame, view, now,
    async leave() {
      const id = state?.id;
      closed = true;
      disconnect();
      if (id) await supabase.rpc("duel_leave", { p_match: id }).then(() => {}, () => {});
    }
  };
}
