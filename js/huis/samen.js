// The two House Games everybody plays at the same time: crash and the wheel. The database holds
// the round (supabase/huis.sql). Whoever is looking asks for it, and that also moves it on.
import { el, amount } from "../kist/show.js?v=editie-33";

const DUIF = Object.assign(new Image(), { src: new URL("../../assets/art/duif.svg", import.meta.url).href });
const LAG = 350; // what you see is a third of a second old, so a crash is known before you see past it

// Keeps one kind of round up to date while it is on the screen.
function follow(desk, kind, changed) {
  let round = null, offset = 0, timer = 0, on = false, asked = 0;
  const now = () => Date.now() + offset;
  function take(data) {
    if (!data || !data.id || (round && data.n < round.n)) return;
    const fresh = data.id !== round?.id, ended = data.over && (fresh || !round.over);
    round = fresh ? data : { ...round, ...data, result: data.result ?? round.result };
    changed(round, { fresh, ended });
  }
  async function ask() {
    clearTimeout(timer);
    const mine = asked += 1, sent = Date.now(), data = await desk.rpc("huis_round", { p_kind: kind });
    if (!on || mine !== asked) return;
    if (data.error || !data.id) { timer = setTimeout(ask, 1500); return; }
    offset = data.now - (sent + Date.now()) / 2;
    if (data.credits != null) desk.purse(data.credits, null, true);
    take(data);
    plan();
  }
  function plan() {
    clearTimeout(timer);
    if (!on || !round) return;
    const t = now(), wait = round.over ? round.next - t + 60 : t < round.starts ? round.starts - t + 40 : kind === "rad" ? round.starts + 6060 - t : 550;
    timer = setTimeout(ask, Math.max(120, Math.min(wait, 15000)));
  }
  window.addEventListener("archive:huis", ({ detail: { event, payload } }) => {
    if (!on || event !== "round" || payload.kind !== kind) return;
    if (payload.id !== round?.id || payload.over) ask(); else if (payload.stakes) take({ ...round, stakes: payload.stakes });
  });
  document.addEventListener("visibilitychange", () => { if (on && !document.hidden) ask(); });
  return { now, take, ask, start() { if (!on) { on = true; ask(); } }, stop() { on = false; clearTimeout(timer); }, get round() { return round; } };
}

// Who is in, with their stake; "Doe na" takes it over while there is still time.
function player(desk, one, { open, copy, text }) {
  const row = el("li", one.out > 0 ? "is-in" : one.out === 0 ? "is-out" : ""), face = Object.assign(el("img"), { src: one.face || desk.nobody, alt: "" });
  if (one.position) face.style.objectPosition = one.position;
  row.append(face, el("strong", "k-raw", one.name), el("b", "k-raw", amount(one.pay || one.bet)));
  if (text) row.append(el("span", "k-raw", text));
  else if (open && one.user !== desk.me()) { const node = Object.assign(el("button", "k-drop", "Doe na"), { type: "button" }); node.addEventListener("click", () => copy(one)); row.append(node); }
  return row;
}
function history(desk, kind, node, list, paint) {
  node.replaceChildren(...list.map(one => { const item = Object.assign(el("button", "hg-past k-raw"), { type: "button" }); paint(item, one.result); item.title = desk.t("Reken na"); item.addEventListener("click", () => desk.prove(kind, one)); return item; }));
}

/* Crash ----------------------------------------------------------------------------------------- */
export function crash(desk) {
  const stage = el("div", "hg-crash"), canvas = el("canvas", "hg-canvas"), c = canvas.getContext("2d"), big = el("p", "crash-now k-raw"), small = el("p", "crash-note k-raw"), past = el("div", "hg-pasts"), list = el("ul", "hg-players"), options = el("div"), auto = Object.assign(el("input"), { type: "number", min: 1.01, max: 5000, step: .01, placeholder: "—", inputMode: "decimal", id: "crash-auto" });
  canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Crash");
  const label = Object.assign(el("label", "", "Stap vanzelf uit bij"), { htmlFor: "crash-auto" }), box = el("div", "hg-field"); box.append(label, auto); options.append(box);
  const air = el("div", "crash-air"); air.append(canvas, big, small); stage.append(past, air, list);
  let W = 0, H = 0, frame = 0, busy = false, blown = 0, feathers = [], ticked = 0, on = false, mine = null;
  const flow = follow(desk, "crash", (round, { fresh, ended }) => {
    mine = round.stakes.find(one => one.user === desk.me()) || null;
    if (fresh && !round.over) { blown = 0; feathers = []; ticked = 0; }
    history(desk, "crash", past, round.past, (node, times) => { node.textContent = desk.times(times); node.classList.add(times >= 10 ? "is-gold" : times >= 2 ? "is-good" : "is-low"); });
    list.replaceChildren(...round.stakes.map(one => player(desk, one, { open: flow.now() < round.starts, copy: other => { desk.setBet(other.bet); auto.value = other.auto || ""; join(); }, text: one.out > 0 ? desk.times(one.out) : one.out === 0 ? desk.t("Weg") : "" })));
    if (ended && !fresh && mine) desk.outcome({ bet: mine.bet, pay: mine.pay || 0, times: mine.out || 0 }, { quiet: mine.out > 0, small: true });
    buttons();
  });
  function measure() { const area = air.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1); if (!area.width) return; W = area.width; H = area.height; canvas.width = W * dpr; canvas.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); }
  new ResizeObserver(measure).observe(air);
  const height = t => Math.exp(t / 10);
  // Where the pigeon is: the seconds it has flown, never past the end once that is known.
  function flown() { const round = flow.round, t = (flow.now() - LAG - round.starts) / 1000, end = round.over && round.result ? Math.log(round.result) * 10 : Infinity; return { t: Math.max(0, Math.min(t, end)), waiting: t < 0, gone: t >= end }; }
  function draw() {
    frame = on ? requestAnimationFrame(draw) : 0;
    const round = flow.round; if (!W || !round) return;
    const { t, waiting, gone } = flown(), m = height(t), left = 14, foot = H - 30, right = W - 92, roof = 78, span = Math.max(7, t), tall = Math.max(1.9, m) - 1, X = s => left + (right - left) * s / span, Y = v => foot - (foot - roof) * (v - 1) / tall, calm = desk.calm();
    c.clearRect(0, 0, W, H);
    // the ground runs past underneath
    const slide = calm || waiting || gone ? 0 : (performance.now() / 6 * Math.min(4, m)) % 90;
    c.fillStyle = "#1d1d21"; for (let x = -90; x < W + 90; x += 90) { c.beginPath(); c.moveTo(x - slide, H); c.lineTo(x + 45 - slide, H); c.lineTo(x + 105 - slide, 0); c.lineTo(x + 60 - slide, 0); c.fill(); }
    c.fillStyle = "#b5b2aa"; c.font = "800 15px 'Alegreya Sans', sans-serif"; c.textAlign = "right";
    for (const part of [.33, .66, 1]) { const v = 1 + tall * part; c.globalAlpha = .28; c.fillRect(left, Y(v), W - left * 2, 2); c.globalAlpha = 1; c.fillText(desk.times(Math.round(v * 10) / 10), W - 14, Y(v) - 6); }
    if (!waiting) {
      const path = new Path2D(); path.moveTo(X(0), Y(1)); for (let i = 1; i <= 50; i += 1) path.lineTo(X(t * i / 50), Y(height(t * i / 50)));
      const fill = new Path2D(path); fill.lineTo(X(t), foot); fill.lineTo(X(0), foot);
      c.fillStyle = gone ? "#3a3a3d" : m >= 10 ? "#6b4a00" : "#7a000a"; c.fill(fill);
      c.lineJoin = "round"; c.strokeStyle = "#050505"; c.lineWidth = 17; c.stroke(path); c.strokeStyle = "#fff"; c.lineWidth = 11; c.stroke(path); c.strokeStyle = gone ? "#6d6a63" : m >= 10 ? "#ffb300" : "#e5000f"; c.lineWidth = 6; c.stroke(path);
      for (const one of round.stakes) if (one.out > 0 && one.out <= m) { const s = Math.log(one.out) * 10, x = X(s), y = Y(one.out); c.fillStyle = "#050505"; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); c.fillStyle = one.user === desk.me() ? "#ffb300" : "#fff"; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
    }
    const x = waiting ? left + 34 : X(t), y = waiting ? foot - 6 : Y(m), size = Math.min(104, W * .19);
    if (!gone) {
      const flap = calm ? 0 : Math.sin(performance.now() / (waiting ? 260 : 60)) * (waiting ? .05 : .16), steep = waiting ? 0 : -Math.min(.6, Math.atan2(Y(m) - Y(height(Math.max(0, t - .3))), X(t) - X(Math.max(0, t - .3)) || 1) * -1);
      c.save(); c.translate(x, y); c.rotate(steep + flap * .5); c.scale(1, 1 + flap); if (DUIF.complete && DUIF.naturalWidth) c.drawImage(DUIF, -size * .5, -size * .82, size, size * 1.045); c.restore();
    } else {
      if (!blown) { blown = performance.now(); if (!calm) feathers = Array.from({ length: 34 }, (_, i) => ({ a: Math.random() * 6.3, v: 60 + Math.random() * 330, s: 5 + Math.random() * 15, r: Math.random() * 6, c: ["#fff", "#6d6a63", "#e5000f"][i % 3] })); if (flow.now() - LAG - round.starts < Math.log(round.result) * 10000 + 1800) { desk.sound("blast", { power: .7 }); desk.sound("chirp"); desk.jolt(.8); } }
      const age = (performance.now() - blown) / 1000, grow = Math.min(1, age * 7) * (1 + .1 * Math.sin(age * 30));
      c.save(); c.translate(x, y - size * .3); c.fillStyle = "#050505"; star(size * .86 * grow, 11, .52); c.fillStyle = "#fff"; star(size * .76 * grow, 11, .52); c.fillStyle = "#e5000f"; star(size * .56 * grow, 9, .5); c.restore();
      for (const f of feathers) { const u = Math.min(age, 2.6); c.save(); c.globalAlpha = Math.max(0, 1 - u / 2.6); c.translate(x + Math.cos(f.a) * f.v * (1 - Math.exp(-u * 3)), y - size * .3 + Math.sin(f.a) * f.v * (1 - Math.exp(-u * 3)) + u * u * 60); c.rotate(f.r + u * 5); c.fillStyle = f.c; c.fillRect(-f.s, -f.s * .25, f.s * 2, f.s * .5); c.restore(); }
    }
    air.classList.toggle("is-gone", gone); air.classList.toggle("is-high", !gone && m >= 10);
    if (waiting) { const rest = (round.starts + LAG - flow.now()) / 1000; big.textContent = `${Math.max(0, rest).toLocaleString(desk.lang(), { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`; small.textContent = desk.t("Zet nu in"); const second = Math.ceil(rest); if (second <= 3 && second !== ticked && second > 0) { ticked = second; desk.sound("count"); } }
    else { big.textContent = desk.times(gone ? round.result : Math.floor(m * 100) / 100, false, 2); small.textContent = gone ? desk.t("Neergeschoten!") : ""; }
    button(m, waiting, gone);
  }
  function star(r, n, dip) { c.beginPath(); for (let i = 0; i < n * 2; i += 1) { const a = i * Math.PI / n, k = i % 2 ? r * dip : r * (i % 4 ? 1 : .82); c.lineTo(Math.cos(a) * k, Math.sin(a) * k); } c.fill(); }
  // The one button: bet, wait, get out.
  let state = "";
  function button(m, waiting, gone) {
    const flying = mine && mine.out == null && !waiting && !gone, next = flying ? "out" : waiting ? (mine ? "in" : "bet") : "wait";
    if (flying) desk.name(main, `${desk.t("Pak")} ${amount(Math.floor(mine.bet * Math.min(m, mine.auto || Infinity)))}`);
    if (next === state) return;
    state = next; buttons();
  }
  function buttons() {
    if (!main) return;
    if (state !== "out") desk.name(main, state === "bet" ? desk.t("Doe mee") : state === "in" ? desk.t("Je doet mee") : desk.t("Even wachten"));
    main.disabled = busy || state === "in" || state === "wait"; main.classList.toggle("is-cash", state === "out");
  }
  async function join() {
    const bet = desk.bet(), round = flow.round, from = parseFloat(String(auto.value).replace(",", "."));
    if (!bet || !round || busy || mine) return;
    busy = true; buttons();
    const data = await desk.rpc("huis_bet", { p_round: round.id, p_bet: bet, p_auto: from >= 1.01 ? Math.min(5000, from) : null });
    busy = false;
    if (data.error) { desk.problem(data.error); buttons(); return; }
    desk.purse(data.credits); desk.sound("coin"); flow.take(data); state = ""; buttons();
  }
  async function out() {
    if (busy) return;
    const at = Math.floor(height(flown().t) * 100) / 100;
    busy = true; buttons();
    const data = await desk.rpc("huis_out", { p_round: flow.round.id, p_at: at });
    busy = false; state = "";
    if (data.error) { desk.problem(data.error === "too_late" ? "late_out" : data.error); return; }
    mine = { ...mine, out: data.at, pay: data.pay }; desk.purse(data.credits); buttons();
    desk.outcome({ bet: mine.bet, pay: data.pay, times: data.at });
  }
  const main = desk.main("Doe mee", () => (state === "out" ? out() : join()));
  return { stage, options, actions: [main], show() { on = true; measure(); flow.start(); frame ||= requestAnimationFrame(draw); }, hide() { on = false; flow.stop(); cancelAnimationFrame(frame); frame = 0; }, copy(info) { auto.value = info.auto || info.times || ""; } };
}

/* The wheel --------------------------------------------------------------------------------------- */
const ORDER = [0, 1, 8, 2, 9, 3, 10, 4, 11, 5, 12, 6, 13, 7, 14], colorOf = n => (n === 0 ? "goud" : n <= 7 ? "rood" : "wit"), COLORS = { rood: ["Rood", 2], goud: ["Goud", 14], wit: ["Wit", 2] };
export function rad(desk) {
  const stage = el("div", "hg-wheel"), past = el("div", "hg-pasts"), window_ = el("div", "wheel-window"), strip = el("div", "wheel-strip k-raw"), clock = el("p", "wheel-clock k-raw"), bar = el("i", "wheel-bar"), sides = el("div", "wheel-sides"), TURNS = 7;
  for (let i = 0; i < 15 * (TURNS + 3); i += 1) { const n = ORDER[i % 15], node = el("i", `is-${colorOf(n)}`, n || "★"); strip.append(node); }
  window_.append(strip, el("b", "wheel-pin"), clock); stage.append(past, window_, bar, sides);
  let on = false, frame = 0, busy = false, last = -1, at = 0, told = "", ticked = 0;
  const flow = follow(desk, "rad", (round, { fresh, ended }) => {
    if (fresh) ticked = 0;
    paint(round);
    if (ended && told !== round.id) { told = round.id; const color = colorOf(round.result), mine = round.stakes.filter(one => one.user === desk.me()); stage.dataset.won = color; if (mine.length) { const bet = mine.reduce((n, one) => n + one.bet, 0), pay = mine.reduce((n, one) => n + (one.pay || 0), 0); desk.outcome({ bet, pay, times: pay / bet }); } else if (!fresh) desk.sound("stamp"); }
    if (!round.over) delete stage.dataset.won;
  });
  function paint(round) {
    // The result of a spin that still turns is not in here, so the list tells nothing early.
    history(desk, "rad", past, round.past, (node, n) => { node.textContent = n || "★"; node.classList.add(`is-${colorOf(n)}`); });
    const open = flow.now() < round.starts;
    sides.replaceChildren(...Object.entries(COLORS).map(([key, [name, times]]) => {
      const box = el("div", `wheel-side is-${key}`), all = round.stakes.filter(one => one.pick === key), go = Object.assign(el("button", "wheel-bet"), { type: "button", disabled: !open || busy }), list = el("ul", "hg-players");
      go.append(el("strong", "", name), el("span", "k-raw", `×${times}`)); go.addEventListener("click", () => bet(key));
      list.append(...all.map(one => player(desk, one, { open, copy: other => { desk.setBet(other.bet); bet(key); } })));
      box.append(go, el("p", "k-raw", `${all.length} ${desk.t(all.length === 1 ? "speler" : "spelers")} · ${amount(all.reduce((n, one) => n + one.bet, 0))}`), list);
      return box;
    }));
  }
  async function bet(pick) {
    const sum = desk.bet(); if (!sum || busy || !flow.round) return;
    busy = true;
    const data = await desk.rpc("huis_bet", { p_round: flow.round.id, p_bet: sum, p_pick: pick });
    busy = false;
    if (data.error) { desk.problem(data.error); paint(flow.round); return; }
    desk.purse(data.credits); desk.sound("coin"); flow.take(data);
  }
  let shut = false;
  function draw() {
    frame = on ? requestAnimationFrame(draw) : 0;
    const round = flow.round; if (!round) return;
    const wide = strip.firstChild.offsetWidth, room = window_.clientWidth, t = (flow.now() - round.starts) / 1000;
    if (t >= 0 && !shut) { shut = true; paint(round); } else if (t < 0) shut = false;
    const rest = -t; clock.textContent = rest > 0 ? Math.ceil(rest) : ""; bar.style.setProperty("--part", Math.max(0, Math.min(1, rest / 14)));
    if (rest > 0 && rest <= 3 && Math.ceil(rest) !== ticked) { ticked = Math.ceil(rest); desk.sound("count"); }
    if (round.result != null) {
      // Everybody sees the same spin: where it is follows from the clock alone.
      const goal = 15 * TURNS + ORDER.indexOf(Number(round.result)) + .5 + ((round.n * 37) % 70 - 35) / 100, k = Math.max(0, Math.min(1, t / 5.5)), ease = desk.calm() ? 1 : 1 - (1 - k) ** 4;
      at = 15 + (goal - 15) * ease;
      const cell = Math.floor(at); if (cell !== last) { last = cell; if (k > 0 && k < 1) desk.sound("peg", { step: 3 }); }
    } else at = 15 + (at % 15) + (desk.calm() ? 0 : .004);
    strip.style.transform = `translateX(${room / 2 - at * wide}px)`;
  }
  return { stage, options: el("p", "hg-tip", "Kies je inzet en druk op een kleur. Je mag op meer kleuren zetten."), actions: [], show() { on = true; flow.start(); frame ||= requestAnimationFrame(draw); }, hide() { on = false; flow.stop(); cancelAnimationFrame(frame); frame = 0; }, copy() {} };
}
