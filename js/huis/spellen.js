// The House Games you play alone. The database draws and pays (supabase/huis.sql); what is here
// only asks and turns the answer into a show. Every game gives the page the same things:
// stage and options (what to put where), actions (its buttons), copy(info) to take over
// somebody's settings, resume(view) for a game that was still running, and hide().
import { TABLES, RISKS, LEVELS, towerTimes, mineTimes, upgradeChance, hand } from "./regels.js?v=editie-33";
import { TOWER } from "./eerlijk.js?v=editie-33";
import { ITEMS, ITEM } from "../games/cosmetica.js?v=editie-33";
import { el, card, nameOf, amount } from "../kist/show.js?v=editie-33";

const wait = ms => new Promise(done => setTimeout(done, ms));
const NAMES = { laag: "Laag", midden: "Midden", hoog: "Hoog", makkelijk: "Makkelijk", gewoon: "Normaal", moeilijk: "Moeilijk", expert: "Expert", meester: "Meester" };
const field = (title, node) => { const box = el("div", "hg-field"); box.append(el("h3", "", title), node); return box; };

/* Plinko ---------------------------------------------------------------------------------- */
export function plinko(desk) {
  const stage = el("div", "hg-plinko"), canvas = el("canvas", "hg-canvas"), c = canvas.getContext("2d"), options = el("div"), STEP = 165;
  canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Plinko");
  stage.append(canvas);
  let rows = 12, risk = "midden", W = 0, H = 0, frame = 0;
  const balls = new Set(), pegs = new Map(), slots = new Map();
  const table = () => TABLES.plinko[`${risk}-${rows}`];
  function measure() {
    const box = stage.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
    if (!box.width) return;
    W = box.width; H = box.height; canvas.width = W * dpr; canvas.height = H * dpr; c.setTransform(dpr, 0, 0, dpr, 0, 0); kick();
  }
  new ResizeObserver(measure).observe(stage);
  const shape = () => { const gap = Math.min(W / (rows + 1.6), 58), foot = Math.max(34, gap * .8), top = 34, step = (H - top - foot - 18) / rows; return { gap, foot, top, step, x: (r, k) => W / 2 + (k - r / 2) * gap, y: r => top + r * step }; };
  function draw(now) {
    frame = 0;
    if (!W) return;
    const { gap, foot, top, step, x, y } = shape(), prices = table(), size = Math.max(2.4, gap * .1);
    c.clearRect(0, 0, W, H);
    // the red wedge everything falls through
    c.fillStyle = "#b4000d"; c.beginPath(); c.moveTo(W / 2 - gap * 1.4, 0); c.lineTo(W / 2 + gap * 1.5, 0); c.lineTo(x(rows, rows) + gap * .9, y(rows) + 4); c.lineTo(x(rows, 0) - gap * .8, y(rows) + 10); c.fill();
    c.fillStyle = "rgba(5,5,5,.2)"; for (let r = 0; r < rows; r += 1) if (r % 2) c.fillRect(x(r, 0) - gap, y(r) - step / 2, gap * (r + 2), step);
    for (let r = 0; r < rows; r += 1) for (let k = -1; k <= r + 1; k += 1) {
      const hit = pegs.get(r * 40 + k), glow = hit ? Math.max(0, 1 - (now - hit) / 260) : 0;
      c.save(); c.translate(x(r, k), y(r)); c.rotate(.6 + glow * 2.4); c.fillStyle = glow ? "#ffb300" : "#fff"; const s = size * (1 + glow * 1.5); c.fillRect(-s, -s, s * 2, s * 2); c.restore();
      if (hit && !glow) pegs.delete(r * 40 + k);
    }
    prices.forEach((times, k) => {
      const hit = slots.get(k), push = hit ? Math.max(0, 1 - (now - hit) / 380) : 0, left = x(rows, k) - gap / 2 + 1.5, up = y(rows) + 12 + Math.sin(push * 3.14) * 12, wide = gap - 3;
      c.save(); c.translate(left + wide / 2, up + foot / 2); c.scale(1 + push * .2, 1 + push * .2);
      c.fillStyle = push ? "#fff" : times >= 20 ? "#ffb300" : times >= 3 ? "#e5000f" : times >= 1 ? "#7a000a" : "#26262a";
      c.beginPath(); c.moveTo(-wide / 2, -foot / 2 + (k % 2 ? 3 : 0)); c.lineTo(wide / 2, -foot / 2 + (k % 2 ? 0 : 3)); c.lineTo(wide / 2, foot / 2); c.lineTo(-wide / 2, foot / 2); c.fill();
      c.fillStyle = push || times >= 20 ? "#050505" : "#fff"; c.textAlign = "center"; c.textBaseline = "middle";
      const text = desk.times(times, true), side = wide < 30; if (side) c.rotate(-Math.PI / 2);
      c.font = `400 ${side ? Math.min(15, wide * .8) : Math.min(21, wide / Math.max(2.1, text.length * .56))}px Anton, sans-serif`; c.fillText(text, 0, 1); c.restore();
      if (hit && !push) slots.delete(k);
    });
    for (const ball of balls) {
      const p = (now - ball.start) / STEP, at = Math.floor(p), u = p - at;
      if (at > rows) { balls.delete(ball); slots.set(ball.slot, now); ball.land(); continue; }
      if (at > ball.at) { ball.at = at; pegs.set((at - 1) * 40 + ball.sum[at - 1], now); desk.sound("peg", { step: at }); }
      const a = at ? [x(at - 1, ball.sum[at - 1]), y(at - 1) - gap * .22] : [W / 2, -14], b = [x(at, ball.sum[at]), at === rows ? y(rows) + 16 : y(at) - gap * .22];
      const px = a[0] + (b[0] - a[0]) * u, py = a[1] + (b[1] - a[1]) * (at ? u * u * 1.7 - u * .7 : u * u), radius = Math.max(5, gap * .24);
      c.fillStyle = "rgba(5,5,5,.28)"; c.beginPath(); c.arc(px - (b[0] - a[0]) * .16, py - 7, radius * .8, 0, 7); c.fill();
      c.fillStyle = "#050505"; c.beginPath(); c.arc(px, py, radius + 2.5, 0, 7); c.fill();
      c.fillStyle = "#fff"; c.beginPath(); c.arc(px, py, radius, 0, 7); c.fill();
      c.save(); c.translate(px, py); c.rotate(p * 2.4 * (ball.path[Math.max(0, at - 1)] ? 1 : -1)); c.fillStyle = "#e5000f"; c.fillRect(-radius * .55, -radius * .2, radius * 1.1, radius * .42); c.restore();
    }
    if (balls.size || pegs.size || slots.size) kick();
  }
  function kick() { frame ||= requestAnimationFrame(draw); }
  async function play() {
    const answer = await desk.play("plinko", { rows, risk });
    if (!answer) return false;
    lock();
    const sum = [0]; answer.path.forEach(way => sum.push(sum.at(-1) + way));
    const land = () => { answer.show(); lock(); desk.outcome(answer, { small: answer.times < 5 }); };
    if (desk.calm()) { slots.set(answer.slot, performance.now()); kick(); land(); return true; }
    balls.add({ path: answer.path, sum, slot: answer.slot, start: performance.now(), at: 0, land }); lock(); kick();
    return true;
  }
  const lines = el("div"), risks = el("div");
  // While balls fall the board stays as it is.
  const lock = () => options.querySelectorAll("button").forEach(node => { node.disabled = balls.size > 0; });
  function paint() { lines.replaceChildren(desk.picks([8, 12, 16], rows, value => { rows = value; paint(); }, value => value)); risks.replaceChildren(desk.picks(RISKS, risk, value => { risk = value; paint(); }, value => NAMES[value])); kick(); }
  options.append(field("Rijen", lines), field("Risico", risks)); paint();
  return { stage, options, actions: [desk.main("Laat vallen", play), desk.auto(play, 420)], show: measure, hide() {}, copy(info) { if (balls.size) return; rows = info.rows || rows; risk = info.risk || risk; paint(); } };
}

/* Keno -------------------------------------------------------------------------------------- */
export function keno(desk) {
  const stage = el("div", "hg-keno"), grid = el("div", "keno-grid"), pay = el("ol", "keno-pay k-raw"), options = el("div"), risks = el("div"), chosen = new Set();
  let risk = "midden", busy = false;
  const cells = Array.from({ length: 40 }, (_, i) => { const node = Object.assign(el("button", "keno-cell k-raw", i + 1), { type: "button" }); node.addEventListener("click", () => { if (busy) return; clear(); if (chosen.has(i + 1)) chosen.delete(i + 1); else if (chosen.size < 10) chosen.add(i + 1); else return desk.say("Hooguit tien nummers."); desk.sound("move"); paint(); }); return node; });
  grid.append(...cells); stage.append(grid, pay);
  const clear = () => cells.forEach(node => node.classList.remove("is-drawn", "is-hit"));
  function paint(hits = -1) {
    cells.forEach((node, i) => node.setAttribute("aria-pressed", String(chosen.has(i + 1))));
    const list = TABLES.keno[`${risk}-${chosen.size}`] || [];
    pay.replaceChildren(...list.map((times, n) => { const node = el("li", n === hits ? "is-on" : times ? "" : "is-nil"); node.append(el("b", "", desk.times(times)), el("small", "", `${n} ${desk.t("goed")}`)); return node; }));
    if (!list.length) pay.append(el("li", "is-none", desk.t("Kies 1 tot 10 nummers.")));
    risks.replaceChildren(desk.picks(RISKS, risk, value => { if (!busy) { risk = value; clear(); paint(); } }, value => NAMES[value]));
  }
  async function play() {
    if (busy) return false;
    if (!chosen.size) { desk.say("Kies eerst een paar nummers."); return false; }
    busy = true; clear(); paint(0);
    const answer = await desk.play("keno", { picks: [...chosen], risk });
    if (!answer) { busy = false; paint(); return false; }
    let hits = 0;
    for (const number of answer.draw) {
      const node = cells[number - 1], good = chosen.has(number);
      node.classList.add("is-drawn"); if (good) { hits += 1; node.classList.add("is-hit"); paint(hits); }
      desk.sound(good ? "coin" : "peg", { step: good ? hits * 2 : 1 });
      if (!desk.calm()) await wait(105);
    }
    answer.show(); desk.outcome(answer); busy = false;
    return true;
  }
  const random = () => { if (busy) return; chosen.clear(); while (chosen.size < 10) chosen.add(1 + Math.floor(Math.random() * 40)); clear(); paint(); };
  const tools = el("div", "k-picks"); tools.append(desk.plain("Willekeurig", random), desk.plain("Leeg", () => { if (busy) return; chosen.clear(); clear(); paint(); }));
  options.append(field("Risico", risks), field("Nummers", tools)); paint();
  return { stage, options, actions: [desk.main("Trekken", play), desk.auto(play, 900)], show() {}, hide() {}, copy(info) { if (busy) return; risk = info.risk || risk; chosen.clear(); (info.picks || []).forEach(n => chosen.add(n)); clear(); paint(); } };
}

/* A field of tiles: the tower and the mines share their manners -------------------------------- */
const SAFE = '<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#050505" d="M20 1 25 13 39 14 28 23 32 38 20 29 8 38 12 23 1 14 15 13Z"/><path fill="#ffb300" d="M20 7 24 16 34 17 26 23 29 33 20 27 11 33 14 23 6 17 16 16Z"/></svg>';
const BAD = '<svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M4 18 8 7 20 2 33 7 37 19 31 28 30 37H11L10 28Z"/><path fill="#050505" d="M9 17 18 19 16 26 10 25ZM31 17 22 19 24 26 30 25ZM18 27H23L20.500 23ZM13 31H28L27 35H14Z"/></svg>';
function climbing(desk, kind, { settings, start, tiles, paint }) {
  let game = null, busy = false;
  const main = desk.main("Start", async () => (game ? out() : begin()));
  const random = desk.plain("Gok voor mij", () => { const free = tiles().filter(node => !node.disabled); free[Math.floor(Math.random() * free.length)]?.click(); });
  const label = () => { const k = game?.picks.length || 0; desk.name(main, game ? (k ? `${desk.t("Pak")} ${amount(Math.floor(game.bet * game.times + 1e-6))}` : desk.t("Kies een vak")) : desk.t("Start")); main.disabled = busy || (!!game && !k); main.classList.toggle("is-cash", !!k); random.disabled = !game || busy; };
  function set(next, ended) { game = next; desk.hold(!!game); paint(game, ended); label(); }
  async function begin() {
    const answer = await desk.play(kind, start());
    if (!answer) return false;
    answer.show(); set(answer); desk.sound("go");
    return true;
  }
  async function move(args, node) {
    if (!game || busy) return;
    busy = true; label(); node?.classList.add("is-asked");
    const answer = await desk.rpc("huis_move", { p_kind: kind, p_move: args });
    busy = false; node?.classList.remove("is-asked");
    if (answer.error) { desk.problem(answer.error); if (answer.error === "not_found") set(null); else label(); return; }
    if (answer.running) { desk.purse(answer.credits); set(answer); desk.sound("coin", { step: answer.picks.length }); return; }
    desk.purse(answer.credits); set(null, answer);
    if (answer.pay) desk.outcome({ ...answer, times: answer.pay / answer.bet }); else { desk.sound("blast", { power: .5 }); desk.jolt(1); desk.scraps(document.querySelector("#hg-stage .is-hit"), "#e5000f", 26); desk.outcome({ ...answer, times: 0 }, { small: true }); }
  }
  const out = () => move({ out: true });
  return { pick: (n, node) => move({ pick: n }, node), actions: [main, random], label, set, running: () => !!game, resume(view) { settings(view); set(view); }, copy(info) { if (!game) { settings(info); set(null); } } };
}

export function toren(desk) {
  const stage = el("div", "hg-tower"), rows = el("div", "tower-rows"), options = el("div"), levels = el("div");
  let level = "gewoon";
  stage.append(rows);
  const flow = climbing(desk, "toren", {
    settings: info => { level = info.level || level; }, start: () => ({ level }), tiles: () => [...rows.querySelectorAll(".is-now button")],
    paint(game, ended) {
      const [wide] = TOWER[level], shown = game || ended, picks = shown?.picks || [], fell = ended && ended.hit != null ? picks.length : -1;
      rows.replaceChildren(...Array.from({ length: 9 }, (_, i) => {
        const r = 8 - i, row = el("div", `tower-row${game && r === picks.length ? " is-now" : ""}${r < picks.length ? " is-done" : ""}`);
        row.append(el("b", "k-raw", desk.times(towerTimes(level, r + 1))));
        for (let n = 0; n < wide; n += 1) {
          const node = Object.assign(el("button", "hg-tile"), { type: "button", disabled: !game || r !== picks.length }), bad = ended?.hide?.[r]?.includes(n), mine = picks[r] === n;
          node.setAttribute("aria-label", `${desk.t("Rij")} ${r + 1}, ${desk.t("vak")} ${n + 1}`);
          if (mine) { node.classList.add("is-safe"); node.innerHTML = SAFE; } else if (ended) { node.classList.add(bad ? "is-bad" : "is-open"); if (bad) node.innerHTML = BAD; }
          if (r === fell && n === ended.hit) node.classList.add("is-hit");
          node.addEventListener("click", () => flow.pick(n, node));
          row.append(node);
        }
        return row;
      }));
      levels.replaceChildren(desk.picks(LEVELS, level, value => { if (!flow.running()) { level = value; flow.set(null); } }, value => NAMES[value], value => `${TOWER[value][0] - TOWER[value][1]} ${desk.t("van")} ${TOWER[value][0]} ${desk.t("veilig")}`));
      levels.querySelectorAll("button").forEach(node => { node.disabled = !!game; });
      rows.querySelector(".is-now")?.scrollIntoView({ block: "nearest" });
    }
  });
  options.append(field("Hoe eng?", levels)); flow.set(null);
  return { stage, options, ...flow, show() {}, hide() {} };
}

export function mijnen(desk) {
  const stage = el("div", "hg-mines"), grid = el("div", "mines-grid"), next = el("p", "mines-next k-raw"), options = el("div"), box = el("div", "hg-slide"), range = Object.assign(el("input"), { type: "range", min: 1, max: 24, value: 3 }), count = el("b", "k-raw");
  let mines = 3;
  range.setAttribute("aria-label", "Aantal mijnen"); box.append(range, count); stage.append(next, grid);
  const flow = climbing(desk, "mijnen", {
    settings: info => { mines = info.mines || mines; }, start: () => ({ mines }), tiles: () => [...grid.querySelectorAll("button")],
    paint(game, ended) {
      const picks = (game || ended)?.picks || [];
      grid.replaceChildren(...Array.from({ length: 25 }, (_, n) => {
        const mine = picks.includes(n), bad = ended?.hide?.includes(n), node = Object.assign(el("button", "hg-tile"), { type: "button", disabled: !game || mine });
        node.setAttribute("aria-label", `${desk.t("Vak")} ${n + 1}`);
        if (mine) { node.classList.add("is-safe"); node.innerHTML = SAFE; if (n === picks.at(-1)) node.classList.add("is-new"); } else if (ended) { node.classList.add(bad ? "is-bad" : "is-open"); if (bad) node.innerHTML = BAD; }
        if (ended?.hit === n) node.classList.add("is-hit");
        node.addEventListener("click", () => flow.pick(n, node));
        return node;
      }));
      range.value = mines; range.disabled = !!game; count.textContent = mines;
      const k = picks.length; next.textContent = !ended && k < 25 - mines ? `${desk.t("Volgende")}: ${desk.times(mineTimes(mines, k + 1))}` : "";
    }
  });
  range.addEventListener("input", () => { mines = Number(range.value); flow.set(null); });
  options.append(field("Mijnen", box)); flow.set(null);
  return { stage, options, ...flow, show() {}, hide() {} };
}

/* Blackjack ---------------------------------------------------------------------------------------- */
const FACES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"], SUITS = ["\u2660", "\u2665", "\u2663", "\u2666"], SUIT_NAMES = ["schoppen", "harten", "klaveren", "ruiten"];
export function blackjack(desk) {
  const stage = el("div", "hg-cards"), dealer = el("div", "bj-row"), hands = el("div", "bj-hands"), word = el("p", "bj-rule", "Blackjack betaalt 3 op 2. De bank past op 17.");
  stage.append(dealer, word, hands);
  let game = null, busy = false, shown = { dealer: 0, hands: [] };
  const playing = card => {
    if (card == null) return el("div", "bj-card is-back");
    const node = el("div", `bj-card k-raw${Math.floor(card / 13) % 2 ? " is-red" : ""}`), rank = FACES[card % 13], suit = `${SUITS[Math.floor(card / 13)]}\uFE0E`;
    node.append(el("b", "", rank), el("i", "", suit), el("u", "", suit)); node.setAttribute("aria-label", `${desk.t(SUIT_NAMES[Math.floor(card / 13)])} ${rank}`); node.setAttribute("role", "img");
    return node;
  };
  const sum = cards => el("b", "bj-sum k-raw", cards.length ? hand(cards) : "");
  // before: how many cards were already on the table, so only new ones fly in.
  function paint(view, upto) {
    const cards = view?.dealer.slice(0, upto ?? 9) || [], fan = el("div", "bj-fan"), hide = view && cards.length === 1;
    cards.forEach((n, i) => { const node = playing(n); if (i >= shown.dealer) node.classList.add("is-new"); fan.append(node); }); if (hide) fan.append(playing(null));
    dealer.replaceChildren(el("span", "bj-name", "Bank"), fan, sum(cards)); shown.dealer = cards.length;
    hands.replaceChildren(...(view?.hands || []).map((one, h) => {
      const row = el("div", `bj-row${view.running && view.at === h ? " is-now" : ""}`), spread = el("div", "bj-fan"), over = hand(one.c) > 21;
      one.c.forEach((n, i) => { const node = playing(n); if (i >= (shown.hands[h] || 0)) { node.classList.add("is-new"); node.style.setProperty("--d", `${(i - (shown.hands[h] || 0)) * 160}ms`); } spread.append(node); });
      row.append(spread, sum(one.c), el("span", "bj-bet k-raw", amount(one.bet)));
      if (one.pay != null && !view.running) { const text = one.pay > one.bet * 2 ? "Blackjack!" : one.pay > one.bet ? "Gewonnen" : one.pay === one.bet ? "Gelijk" : over ? "Kapot" : "Verloren"; row.classList.add(one.pay > one.bet ? "is-won" : one.pay === one.bet ? "is-even" : "is-lost"); row.append(el("strong", "bj-end", text)); }
      return row;
    }));
    shown.hands = (view?.hands || []).map(one => one.c.length);
    if (!view) hands.append(el("p", "bj-empty", "Zet iets in en deel de kaarten."));
  }
  function buttons() {
    const on = game?.running && !busy, now = game?.hands[game.at], two = now?.c.length === 2, pair = two && Math.min(now.c[0] % 13, 9) === Math.min(now.c[1] % 13, 9) && game.hands.length < 4;
    deal.classList.toggle("hidden", !!game?.running); deal.disabled = busy;
    hit.disabled = stand.disabled = !on; double.disabled = !on || !two; split.disabled = !on || !pair;
    [hit, stand, double, split].forEach(node => node.classList.toggle("hidden", !game?.running));
  }
  async function follow(answer) {
    busy = true; game = answer.running ? answer : null; desk.hold(!!answer.running); buttons(); desk.sound("card");
    if (answer.running) { answer.show(); paint(answer); busy = false; buttons(); return; }
    // The bank turns its cards one by one.
    const steps = desk.calm() ? [answer.dealer.length] : Array.from({ length: answer.dealer.length }, (_, i) => i + 1);
    const cover = { ...answer, running: true, at: -1 };
    for (const n of steps) { paint(cover, n); desk.sound("card"); if (!desk.calm()) await wait(n === 1 ? 420 : 520); }
    paint(answer); answer.show(); busy = false; buttons();
    desk.outcome({ ...answer, times: answer.pay / answer.bet }, { small: answer.pay <= answer.bet });
  }
  async function start() { if (busy) return false; const answer = await desk.play("blackjack", {}); if (!answer) return false; shown = { dealer: 0, hands: [] }; await follow(answer); return true; }
  async function act(name) {
    if (busy) return;
    busy = true; buttons();
    const answer = await desk.rpc("huis_move", { p_kind: "blackjack", p_move: { act: name } });
    busy = false;
    if (answer.error) { desk.problem(answer.error); if (answer.error === "not_found") { game = null; desk.hold(false); paint(null); } buttons(); return; }
    if (name === "split") shown.hands = [];
    await follow(desk.later(answer, answer.pay || 0));
  }
  const deal = desk.main("Delen", start), hit = desk.main("Nog een kaart", () => act("hit")), stand = desk.plain("Passen", () => act("stand")), double = desk.plain("Dubbel", () => act("double")), split = desk.plain("Splitsen", () => act("split"));
  paint(null); buttons();
  return { stage, options: el("div"), actions: [deal, hit, stand, double, split], show() {}, hide() {}, copy() {}, resume(view) { shown = { dealer: 9, hands: [9, 9, 9, 9] }; game = view; desk.hold(true); paint(view); buttons(); } };
}

/* Upgrade ------------------------------------------------------------------------------------------- */
const arc = part => { const a = Math.min(.9999, part) * 6.28319; return `M100 100V14A86 86 0 ${part > .5 ? 1 : 0} 1 ${100 + 86 * Math.sin(a)} ${100 - 86 * Math.cos(a)}Z`; };
export function upgrade(desk) {
  const stage = el("div", "hg-upgrade"), from = el("div", "up-side"), dial = el("div", "up-dial"), to = el("div", "up-side"), shelf = el("div", "up-shelf"), options = el("div"), tabs = el("div"), quick = el("div");
  dial.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="97" fill="#f6f3ec"/><circle cx="100" cy="100" r="90" fill="#050505"/><circle cx="100" cy="100" r="86" fill="#26262a"/><path class="up-arc" fill="#e5000f"/><g class="up-ticks" stroke="#050505" stroke-width="2">${Array.from({ length: 40 }, (_, i) => `<path d="M100 14V${i % 5 ? 19 : 26}" transform="rotate(${i * 9} 100 100)"/>`).join("")}</g><circle cx="100" cy="100" r="54" fill="#050505"/><g class="up-needle"><path fill="#050505" d="M100 2 112 34 100 28 88 34Z"/><path fill="#fff" d="M100 6 108 30 100 25 92 30Z"/></g></svg><p class="k-raw"><b></b><small></small></p>`;
  const wedge = dial.querySelector(".up-arc"), needle = dial.querySelector(".up-needle"), chance = dial.querySelector("b"), under = dial.querySelector("small"), top = el("div", "up-top");
  top.append(from, dial, to); stage.append(top, shelf);
  let target = null, item = null, source = "credits", busy = false, turned = 0, went = 0;
  const value = () => (source === "eigen" ? (item ? ITEM[item].value : 0) : desk.bet());
  const reach = () => ITEMS.filter(one => one.value > value() && upgradeChance(value(), one.value) >= .0001).sort((a, b) => a.value - b.value);
  const near = times => reach().reduce((best, one) => (!best || Math.abs(one.value - value() * times) < Math.abs(best.value - value() * times) ? one : best), null);
  const slot = (id, on, work) => { const node = Object.assign(el("button", "up-item"), { type: "button" }); node.append(card(id, "", true)); node.setAttribute("aria-pressed", String(on)); node.setAttribute("aria-label", nameOf(id)); node.addEventListener("click", work); return node; };
  function paint(list = true) {
    const own = desk.things(); if (item && !own[item]) item = null;
    if (target && ITEM[target].value <= value()) target = null;
    target ||= value() ? near(2)?.id || null : null;
    const part = target && value() ? upgradeChance(value(), ITEM[target].value) : 0;
    wedge.setAttribute("d", part ? arc(part) : ""); chance.textContent = desk.percent(part); under.textContent = desk.t("kans");
    from.replaceChildren(el("h3", "", "Jij zet in"), source === "eigen" && item ? card(item) : (() => { const node = el("div", "k-card is-gold"); const sum = el("b", "k-raw", source === "eigen" ? "?" : amount(desk.bet())); sum.style.setProperty("--n", sum.textContent.length); node.append(sum, el("small", "", source === "eigen" ? "Kies iets van jezelf" : "credits")); return node; })());
    to.replaceChildren(el("h3", "", "Jij wilt"), target ? card(target) : el("div", "k-card"));
    tabs.replaceChildren(desk.picks(["credits", "eigen"], source, next => { if (busy) return; source = next; desk.betting(next === "credits"); paint(); }, key => ({ credits: "Credits", eigen: "Eigen spullen" })[key]));
    quick.replaceChildren(desk.picks([1.5, 2, 5, 10, 50, 100, 1000], null, times => { if (busy) return; const one = near(times); if (one) { target = one.id; paint(); } }, times => desk.times(times)));
    if (!list) return;
    const mine = Object.keys(own).sort((a, b) => ITEM[b].value - ITEM[a].value), rows = [];
    if (source === "eigen") { const strip = el("div", "up-list"); strip.append(...mine.map(id => slot(id, id === item, () => { if (busy) return; item = id; target = null; paint(); }))); rows.push(el("h3", "", "Wat zet je in?"), mine.length ? strip : el("p", "muted", "Je hebt nog niets. Open eerst een box.")); }
    const strip = el("div", "up-list"), wants = value() ? reach() : []; strip.append(...wants.map(one => slot(one.id, one.id === target, () => { if (busy) return; target = one.id; paint(); }))); rows.push(el("h3", "", "Wat wil je hebben?"), strip);
    const keep = shelf.lastChild?.scrollLeft || 0; shelf.replaceChildren(...rows); strip.scrollLeft = keep;
  }
  async function play() {
    if (busy) return false;
    if (source === "eigen" && !item) { desk.say("Kies eerst iets van jezelf."); return false; }
    if (!target) { desk.say("Kies eerst wat je wilt hebben."); return false; }
    busy = true; desk.hold(true); dial.classList.remove("is-won", "is-lost");
    const answer = await desk.play("upgrade", source === "eigen" ? { target, item } : { target }, ITEM[item]?.value);
    if (!answer) { busy = false; desk.hold(false); return false; }
    // The needle stops where the draw fell; the red part is your chance.
    turned = went; went += 360 * 5 + ((answer.roll * 360 - went % 360) + 360) % 360;
    if (!desk.calm()) {
      let last = 0; const spin = needle.animate([{ transform: `rotate(${turned}deg)` }, { transform: `rotate(${went}deg)` }], { duration: 3600, easing: "cubic-bezier(.12, .68, .1, 1)", fill: "forwards" });
      const click = () => { if (spin.playState !== "running") return; const k = Math.floor(spin.effect.getComputedTiming().progress * 60); if (k !== last) { last = k; desk.sound("peg", { step: 4 }); } requestAnimationFrame(click); }; click();
      await spin.finished.catch(() => {});
      spin.cancel();
    }
    needle.style.transform = `rotate(${went}deg)`;
    dial.classList.add(answer.won ? "is-won" : "is-lost"); answer.show(); busy = false; desk.hold(false);
    if (answer.won) desk.gained(answer.target); if (answer.item) desk.gained(answer.item, -1);
    desk.outcome({ ...answer, times: answer.won ? answer.pay / answer.bet : 0 }, { word: answer.won ? nameOf(answer.target) : "", small: !answer.won });
    paint();
    return true;
  }
  options.append(field("Inzetten met", tabs), field("Snel kiezen", quick));
  return { stage, options, actions: [desk.main("Upgraden", play)], show() { desk.betting(source === "credits"); paint(); }, hide() { desk.betting(true); }, changed() { if (!busy) paint(); }, copy(info) { if (busy) return; source = "credits"; desk.betting(true); target = info.target || null; paint(); } };
}
