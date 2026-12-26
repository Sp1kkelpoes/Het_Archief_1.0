// The football channel: watch a match that others are playing. The one who runs that match sends it a few
// times a second; this browser fills in what happens in between with the same engine, and only looks.
// When nobody plays, two teams of the computer play here, in this browser alone.
import { RATE, PHASE, IDLE, SEATS, MEN, createMatch, step, thaw, minute, teamOf, bodyOf } from "./voetbal-engine.js?v=editie-31";
import { createMinds } from "./voetbal-bots.js?v=editie-31";
import { createField } from "./voetbal-veld.js?v=editie-31";
import { loadThree } from "./speler.js?v=editie-31";
import { loadBodies } from "./lijf.js?v=editie-31";
import { settings } from "./voetbal-instel.js?v=editie-31";
import { graphics } from "./voetbal-apparaat.js?v=editie-31";
import { HOUSE, rosterOf } from "./voetbal-namen.js?v=editie-31";
import { ODD } from "./voetbal-gek.js?v=editie-31";
import { noise } from "./noise.js?v=editie-31";
import { who } from "./room.js?v=editie-31";
import { outfitOf } from "./outfits.js?v=editie-31";
import { crest } from "./clubs.js?v=editie-31";

const app = () => window.ArchiveApp, english = () => window.ArchiveI18n?.getLanguage() === "en", t = (nl, en) => (english() ? en : nl);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const calm = window.matchMedia("(prefers-reduced-motion: reduce)"), TICK = 1000 / RATE, NOBODY = Array(SEATS).fill(0), QUIET = Array(SEATS).fill(IDLE);
const SOUNDS = { pass: "ball", lob: "ball", shot: "ball", header: "ball", net: "net", post: "post", save: "glove", catch: "glove", slide: "studs", knock: "thud", goal: "crowd", boom: "blast", dead: "splat", foul: "whistle", offside: "whistle", penalty: "whistle", half: "whistle" };
// What the commentator finds worth saying: [Dutch, English], with who did it and to whom.
const SAID = {
  goal: (a, b, team) => [`Doelpunt voor ${team}! ${a}`, `Goal for ${team}! ${a}`], dead: (a, b) => (b ? [`${a} is dood. Dader: ${b}`, `${a} is dead. Killed by ${b}`] : [`${a} is dood`, `${a} is dead`]), grave: a => [`${a} blijft voorgoed dood`, `${a} stays dead for good`],
  revived: (a, b) => [`${a} leeft weer${b ? ` door ${b}` : ""}`, `${a} is back alive${b ? ` thanks to ${b}` : ""}`], cuffed: a => [`${a} is aangehouden`, `${a} has been arrested`], kaboom: a => [`${a} is ontploft`, `${a} exploded`], penalty: (a, b, team) => [`Strafschop voor ${team}`, `Penalty for ${team}`],
  yellow: a => [`Gele kaart voor ${a}`, `Yellow card for ${a}`], red: a => [`Rode kaart voor ${a}`, `Red card for ${a}`], offside: a => [`Buitenspel: ${a}`, `Offside: ${a}`], corner: (a, b, team) => [`Corner voor ${team}`, `Corner for ${team}`], save: a => [`Redding van ${a}`, `Saved by ${a}`], police: () => ["De ME komt het veld op", "Riot police enter the pitch"]
};

// box: where it goes. tell(text): a note at the bottom. busy(): somebody is playing in this browser, so stop here.
export function createChannel(box, { tell, busy }) {
  const screen = el("div", "vz-screen"), holder = el("div", "vz-canvas"), board = el("div", "vz-board k-raw"), line = el("p", "vz-line k-raw"), wait = el("p", "vz-wait"), tools = el("div", "vz-tools"), list = el("ul", "vz-list"), story = el("ol", "vz-story k-raw"), side = el("div", "vz-side");
  const soundButton = Object.assign(el("button", "secondary"), { type: "button" }), wideButton = Object.assign(el("button", "secondary", t("Volledig scherm", "Full screen")), { type: "button" });
  tools.append(soundButton, wideButton); screen.append(holder, board, line, wait); side.append(el("h3", "", t("Nu te zien", "On now")), list, el("h3", "", t("Verslag", "Report")), story); box.replaceChildren(screen, side, tools);
  let on = false, field = null, raf = 0, last = 0, turn = 0, listTimer = 0, watchTimer = 0, channel = null;
  let match = null, game = null, think = null, clock = 0, word = 0, seen = 0, drift = [], roster = [], people = NOBODY.map(() => null), rows = [], lineTimer = 0, over = 0;
  let sound = (() => { try { return localStorage.getItem("ha-zender-geluid") !== "false"; } catch { return true; } })();
  const paintSound = () => { soundButton.textContent = sound ? t("Geluid uit", "Sound off") : t("Geluid aan", "Sound on"); soundButton.setAttribute("aria-pressed", String(sound)); };
  soundButton.addEventListener("click", () => { sound = !sound; try { localStorage.setItem("ha-zender-geluid", String(sound)); } catch { /* fine */ } paintSound(); }); paintSound();
  wideButton.addEventListener("click", () => (document.fullscreenElement ? document.exitFullscreen() : screen.requestFullscreen?.())?.catch?.(() => {}));
  const watching = new ResizeObserver(() => field?.resize()); watching.observe(holder);

  const team = side2 => match?.clubs?.[side2 - 1]?.name || HOUSE[side2].name, short = side2 => match?.clubs?.[side2 - 1]?.short || HOUSE[side2].short;
  const crew = [null, ["de knokploeg", "the heavies"], ["een hooligan", "a hooligan"], ["de ambulance", "the medics"], ["de scheidsrechter", "the referee"], ["de ME", "the riot police"], ["een vreemde groep", "a strange group"], ["een schaduwagent", "a shadow agent"], ["de knokploeg", "the heavies"], ["een streaker", "a streaker"]];
  const nameOf = i => { if (!(i >= 0)) return ""; if (i >= MEN) { const kind = crew[bodyOf(game, i)?.kind]; return kind ? t(...kind) : t("iemand", "somebody"); } const s = game.pick.findIndex((man, n) => man === i && game.people[n]); return (s >= 0 && people[s]?.name) || roster[i]; };

  function hear({ type, by, value }, from) {
    field?.react(type, by, value, from);
    if (sound && SOUNDS[type] && !document.hidden) noise.play(SOUNDS[type], { power: type === "goal" ? 1 : .35, short: true });
    const say = SAID[type]; if (!say || (type === "save" && value <= 14)) return;
    const [nl, en] = say(nameOf(by), ["dead", "revived"].includes(type) && value !== by ? nameOf(value) : "", team(value === 1 || value === 2 ? value : 1)), text = t(nl, en), node = el("li"); if (!["dead", "revived"].includes(type) || by < MEN) {
      node.append(el("b", "", `${minute(from)}'`), el("span", "", type === "goal" && teamOf(by) !== value ? `${text} (${t("eigen doelpunt", "own goal")})` : text)); story.prepend(node); while (story.children.length > 30) story.lastChild.remove();
      line.textContent = text; line.classList.add("is-on"); clearTimeout(lineTimer); lineTimer = setTimeout(() => line.classList.remove("is-on"), 2600);
    }
  }
  function collect(from) { for (const [number, , type, by, value] of from.events) if (number > seen) { seen = number; hear({ type, by, value }, from); } }

  /* What is on ------------------------------------------------------------------------------------------ */
  function clear() { clearInterval(watchTimer); if (channel) app().supabase.removeChannel(channel); channel = null; match = null; game = null; seen = 0; drift = []; over = 0; halted = false; story.replaceChildren(); line.classList.remove("is-on"); }
  // Two teams of the computer. Everything here stays in this browser.
  function bots() {
    clear(); const clubs = known().sort(() => Math.random() - .5).slice(0, 2).map(club => ({ ...club, squad: [], names: [] }));
    match = { id: null, clubs: clubs.length === 2 ? clubs : [null, null], rules: { minutes: 4, mode: "match", offside: true, ref: 1, plain: false, ...Object.fromEntries(ODD.map(([key]) => [key, true])) } };
    game = createMatch({ ...match.rules, people: NOBODY, seed: Math.floor(Math.random() * 1e9) + 1 }); think = createMinds(); start();
  }
  let known = () => [], build = () => {}, used = false, halted = false;
  // Faces and clothes come a moment later.
  function faces() { const now = match; people = (match.users || NOBODY).map((user, i) => (user ? { ...who({ user, seat: i + 1 }, () => { if (on && match === now) faces(); }), outfit: outfitOf(user, () => { if (on && match === now) faces(); }) } : null)); }
  function start() {
    faces(); roster = rosterOf(match.clubs, { stars: match.rules.stars, here: new Set((match.people || []).filter(Boolean)) });
    // A new match on clean grass.
    if (field && used) build(); used = true; field?.setClubs(match.clubs); clock = word = performance.now(); wait.textContent = match.id ? t("Verbinden met de wedstrijd…", "Connecting to the match…") : ""; paintList();
  }
  async function watch(id) {
    const mine = ++turn, { supabase } = app(), { data, error } = await supabase.rpc("voetbal_watch", { p_room: id }); if (mine !== turn || !on) return;
    if (error || !data || data.error) { rows = rows.filter(row => row.id !== id); tell(data?.error === "full" ? t("Er kijken al twaalf mensen. Probeer het zo nog eens.", "Twelve people are watching already. Try again in a moment.") : t("Deze wedstrijd is afgelopen.", "This match is over.")); refresh(); if (!match) bots(); return; }
    clear(); match = data; start(); try { await supabase.realtime?.setAuth?.(); } catch { /* it tries by itself */ } if (mine !== turn || !on) return;
    tune(data);
    watchTimer = setInterval(async () => {
      const { data: now } = await supabase.rpc("voetbal_watch", { p_room: id }).catch(() => ({ data: null })); if (mine !== turn || !on || !now) return;
      if (now.error || now.status !== "live") { if (!over) over = performance.now(); return; }
      if (now.round !== match.round) { match = now; game = null; seen = 0; story.replaceChildren(); start(); tune(now); } else { match = now; faces(); }
    }, 8000);
  }
  function tune(data) {
    const { supabase } = app(); if (channel) supabase.removeChannel(channel);
    channel = supabase.channel(`voetbal:${data.id}:${data.round}:tv`, { config: { private: true, broadcast: { self: false } } }).on("broadcast", { event: "m" }, ({ payload }) => { if (on && match?.id === data.id) receive(payload); }); channel.subscribe();
  }
  function receive(payload) {
    const next = payload?.g && thaw(payload.g, { ...match.rules, seed: match.seed }); if (!next) return;
    const first = !game; if (first) seen = Math.max(0, next.count - 1);
    const now = performance.now(), gap = (from, to, old) => { const d = [from.x + (old?.[0] || 0) - to.x, from.y + (old?.[1] || 0) - to.y, from.z + (old?.[2] || 0) - to.z]; return Math.hypot(...d) > 5 ? [0, 0, 0] : d; };
    const was = game; collect(game = next); for (let k = 0; k < 5 && !payload.p; k += 1) step(next, next.held.slice(), null);
    drift = was ? [gap(was.ball, next.ball, drift[0]), ...next.men.map((m, i) => gap(was.men[i], m, drift[i + 1])), ...next.mob.map((m, i) => (m.on && was.mob[i].on ? gap(was.mob[i], m, drift[i + 23]) : [0, 0, 0]))] : [];
    clock = word = now; halted = !!payload.p; wait.textContent = halted ? t("Pauze", "Paused") : "";
  }

  /* The list ---------------------------------------------------------------------------------------------- */
  async function refresh() {
    clearTimeout(listTimer); if (!on) return;
    const { data, error } = await app().supabase.rpc("voetbal_channel").then(answer => answer, () => ({ error: true })); if (!on) return;
    if (!error) { rows = data || []; paintList(); if (rows.length && !match?.id && !over) watch(rows[0].id); }
    listTimer = setTimeout(refresh, 9000);
  }
  const live = row => match?.id === row.id && game;
  function paintList() {
    const card = (names, clubs, score, small, live, press) => { const row = el("li"), node = Object.assign(el("button", "vz-card"), { type: "button" }), words = el("span"); node.setAttribute("aria-pressed", String(live)); words.append(el("strong", "k-raw", names), el("small", "k-raw", small)); node.append(crest(clubs[0]), words, el("b", "k-raw", score), crest(clubs[1])); node.addEventListener("click", press); row.append(node); return row; };
    const items = rows.map(row => { const clubs = [row.club1 || HOUSE[1], row.club2 || HOUSE[2]]; return card(`${clubs[0].name} – ${clubs[1].name}`, clubs, live(row) ? `${game.s1}–${game.s2}` : `${row.s1}–${row.s2}`, `${live(row) ? minute(game) : row.minute || 0}' · ${(row.players || []).join(", ")} · ${row.viewers} ${row.viewers === 1 ? t("kijker", "viewer") : t("kijkers", "viewers")}`, match?.id === row.id, () => { if (match?.id !== row.id) watch(row.id); }); });
    const own = !match || match.id ? null : [match.clubs[0] || HOUSE[1], match.clubs[1] || HOUSE[2]];
    items.push(own ? card(`${own[0].name} – ${own[1].name}`, own, game ? `${game.s1}–${game.s2}` : "", t("Computer tegen computer", "Computer against computer"), true, () => {}) : card(t("Computer tegen computer", "Computer against computer"), [HOUSE[1], HOUSE[2]], "", t("Altijd wat te zien", "Always something on"), false, () => { turn += 1; app().supabase.rpc("voetbal_unwatch").then(() => {}, () => {}); bots(); }));
    list.replaceChildren(...items);
  }

  /* Every frame ------------------------------------------------------------------------------------------------ */
  let painted = "", told = 0;
  function frame(time) {
    raf = requestAnimationFrame(frame); if (busy()) { stop(); return; }
    if (!field || document.hidden) { last = time; clock = word = performance.now(); return; }
    const seconds = Math.min(.1, (time - last) / 1000), now = performance.now(); last = time;
    // The end, or nobody sends anything any more: on to the next one.
    if (match?.id && now - word > 12000 && !over) over = now - 6000;
    if (over && now - over > 7000) { over = 0; turn += 1; const next = rows.find(row => row.id !== match?.id); if (next) watch(next.id); else bots(); return; }
    if (!game) { clock = now; return; }
    if (match.id && halted) clock = now;
    else if (match.id && now - word > 2600) { clock = now; if (!wait.textContent) wait.textContent = t("Even geen beeld…", "No signal for a moment…"); }
    else {
      let steps = Math.min(12, Math.floor((now - clock) / TICK)); clock += steps * TICK; if (now - clock > 400) clock = now;
      while (steps-- > 0 && game.phase !== PHASE.over) if (match.id) step(game, game.held.slice(), null); else { const { men } = think(game, LEVEL, []); step(game, QUIET, men); collect(game); }
    }
    if (game.phase === PHASE.over && !over) over = now;
    const fade = Math.exp(-seconds * 7); drift.forEach(d => { d[0] *= fade; d[1] *= fade; d[2] *= fade; });
    field.draw({ game, drift, seat: SEATS }, seconds, people, game.men.map((m, i) => ({ name: nameOf(i), tag: game.pick.some((man, s) => man === i && game.people[s]) ? "PLAYER" : "BOT" })), null, { view: "tv" });
    const key = `${short(1)}|${game.s1}|${game.s2}|${short(2)}|${game.so.on ? "P" : minute(game)}`; if (key !== painted) { painted = key; board.replaceChildren(el("b", "", short(1)), el("strong", "", game.so.on ? `${game.so.a} – ${game.so.b}` : `${game.s1} – ${game.s2}`), el("b", "", short(2)), el("i", "", game.so.on ? t("Strafschoppen", "Penalties") : `${minute(game)}'`)); if (now - told > 1500) { told = now; paintList(); } }
  }
  const LEVEL = Array.from({ length: MEN }, () => 3);

  async function play({ clubs = () => [] } = {}) {
    known = clubs; if (on) return; on = true; const mine = ++turn; wait.textContent = t("Het veld wordt klaargezet…", "Getting the pitch ready…"); refresh();
    try {
      const [THREE, human] = await Promise.all([loadThree(), loadBodies()]); if (!on || mine > turn) return;
      build = () => { field?.free(); const canvas = el("canvas"); holder.replaceChildren(canvas); field = createField(canvas, THREE, human, { calm: calm.matches, look: graphics({ ...settings.look, goalcam: "off" }) }); field.resize(); }; build();
    } catch (error) { console.warn("Voetbalzender:", error); wait.textContent = t("Dit apparaat kan het 3D-veld niet tonen.", "This device cannot show the 3D pitch."); return; }
    if (!match) bots(); else field.setClubs(match.clubs); last = performance.now(); clock = last; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (!on) return; on = false; turn += 1; cancelAnimationFrame(raf); clearTimeout(listTimer); clear(); field?.free(); field = null; used = false; holder.replaceChildren(); painted = ""; board.replaceChildren(); app()?.supabase.rpc("voetbal_unwatch").then(() => {}, () => {});
    if (document.fullscreenElement === screen) document.exitFullscreen?.().catch(() => {});
  }
  return { play, stop, isOn: () => on, state: () => ({ match, game, rows }) };
}
