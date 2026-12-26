// The Games section: scores, starting a mode, invitations and the strip on profiles.
// A new game gets its own <article class="game-feature" data-game="…"> in index.html,
// its own module next to tegenslag.js, and a `game` value in the table game_records.
import { playEndless, findDuel, openRoom, joinRoom, setClosed, isOpen } from "./tegenslag.js?v=editie-30";
import { openPitch, joinPitch, setClosed as setLeft, isOpen as isPlaying, saved as footballSaved, remember as footballKeep } from "./voetbal.js?v=editie-30";
import { createClubs, crest, clubs } from "./clubs.js?v=editie-30";

const $ = id => document.getElementById(id);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const number = value => Number(value || 0).toLocaleString(window.ArchiveI18n?.getLanguage() === "en" ? "en-GB" : "nl-NL");
const app = () => window.ArchiveApp;
let board = null, boards = null, shownBoard = "voetbal";
let active = false;
let timer = 0;

function toast(text) {
  const node = $("toast");
  node.textContent = text;
  node.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove("show"), 3200);
}
window.addEventListener("archive:game-note", event => toast(event.detail));

function ranking(list, target, value, detail) {
  const me = app().getUser()?.id;
  target.replaceChildren(...list.map((entry, i) => {
    const row = el("li", entry.user_id === me ? "is-me" : "");
    const image = Object.assign(document.createElement("img"), { src: entry.avatar_url || "./assets/icons/profiel.svg", alt: "", loading: "lazy" });
    image.style.objectPosition = entry.avatar_position || "50% 50%";
    row.append(el("span", "rank", i + 1), image, el("strong", "", entry.username || "?"), el("small", "", detail(entry)), el("b", "", value(entry)));
    return row;
  }));
  target.nextElementSibling?.classList.toggle("hidden", !!list.length);
}
function paint() {
  if (!board) return;
  const { record, stats } = board;
  $("games-best").textContent = number(record?.best_score);
  $("games-edition").textContent = record?.best_edition || 0;
  $("games-wins").textContent = stats?.wins || 0;
  $("games-losses").textContent = stats?.losses || 0;
  $("games-streak").textContent = stats?.best_streak || 0;
  paintBoards();
  $("games-waiting").classList.toggle("hidden", !board.waiting);
  $("games-history").replaceChildren(...board.history.map(match => {
    const row = el("li", match.won ? "is-won" : "is-lost");
    row.append(el("span", "result", match.won ? "Winst" : "Verlies"), el("strong", "", [...new Set(match.foes.map(name => name || "Bot"))].join(" & ")), ...(match.reason === "left" ? [el("small", "", "opgegeven")] : []), el("b", "", `${match.mine}–${match.theirs}`));
    return row;
  }));
  $("games-history-empty").classList.toggle("hidden", !!board.history.length);
  $("games-resume").classList.toggle("hidden", !board.resume);
  $("games-rooms").classList.toggle("hidden", !board.rooms.length);
  $("games-rooms").replaceChildren(...board.rooms.map(room => {
    const row = el("li");
    const image = Object.assign(document.createElement("img"), { src: room.avatar_url || "./assets/icons/profiel.svg", alt: "" });
    image.style.objectPosition = room.avatar_position || "50% 50%";
    const join = Object.assign(el("button", "secondary", "Meedoen"), { type: "button" });
    join.addEventListener("click", () => enterRoom(join, { p_room: room.id }));
    row.append(image, el("strong", "", room.username || "?"), el("span", "", room.size === 2 ? "2 tegen 2" : "1 tegen 1"), join);
    return row;
  }));
}
// One leaderboard per game: what counts, and what is told next to it.
const english = () => window.ArchiveI18n?.getLanguage() === "en", many = (n, one, more) => `${number(n)} ${n === 1 ? one : more}`;
const BOARDS = {
  voetbal: { how: ["Winst op mensen is 3 punten, op de computer 1. Gelijk tegen mensen 1.", "Beating people is 3 points, the computer 1. A draw against people 1."], rows: () => boards?.voetbal, value: e => many(e.points, english() ? "point" : "punt", english() ? "points" : "punten"), detail: e => (english() ? `${many(e.goals || 0, "goal", "goals")} · won ${e.won} of ${e.played}${e.reds ? ` · ${e.reds}× red` : ""}` : `${many(e.goals || 0, "goal", "goals")} · ${e.won} van ${e.played} gewonnen${e.reds ? ` · ${e.reds}× rood` : ""}`) },
  slagwerk: { how: ["Alle sterren bij elkaar. Elk nummer heeft in het spel ook een eigen lijst.", "All stars together. Every song also has a list of its own in the game."], rows: () => boards?.slagwerk, value: e => `★ ${number(e.stars)}`, detail: e => many(e.songs, english() ? "chart" : "partij", english() ? "charts" : "partijen") },
  endless: { how: ["De hoogste score in TEGENSLAG.", "The highest score in TEGENSLAG."], rows: () => board?.endless, value: e => number(e.best_score), detail: e => `#${e.best_edition}` },
  duels: { how: ["Gewonnen duels in TEGENSLAG.", "Duels won in TEGENSLAG."], rows: () => board?.duels, value: e => e.wins, detail: e => `${e.wins}–${e.losses}` },
  huis: { how: ["De grootste winst in een keer.", "The biggest single win."], rows: () => boards?.huis, value: e => `+${number(e.won)}`, detail: () => "" }
};
function paintBoards() {
  const kind = BOARDS[shownBoard], rows = kind.rows(); $("games-board-how").textContent = kind.how[english() ? 1 : 0];
  document.querySelectorAll("#games-boards [data-board]").forEach(tab => { const on = tab.dataset.board === shownBoard; tab.setAttribute("aria-selected", String(on)); tab.tabIndex = on ? 0 : -1; });
  ranking(rows || [], $("games-top"), kind.value, kind.detail); if (!rows) $("games-top-empty").classList.add("hidden");
}
async function loadBoards() { const { data, error } = await app().supabase.rpc("site_boards"); if (error) { console.warn("Ranglijsten:", error); return; } boards = data; paintBoards(); }
document.querySelectorAll("#games-boards [data-board]").forEach(tab => tab.addEventListener("click", () => { shownBoard = tab.dataset.board; paintBoards(); }));
document.querySelector("#games-boards .game-tabs").addEventListener("keydown", event => { const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (!way) return; const tabs = [...event.currentTarget.children], next = tabs[(tabs.indexOf(document.activeElement) + way + tabs.length) % tabs.length]; next.focus(); next.click(); });
$("games-boards-go").addEventListener("click", () => $("games-boards").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
window.addEventListener("archive:language-changed", () => { if (active) paintBoards(); });
async function load() {
  if (!app()?.getUser()) return;
  loadPitch();
  const status = $("games-status");
  try {
    const { data, error } = await app().supabase.rpc("game_board");
    if (error || !data) throw error || new Error("leeg antwoord");
    board = data;
    status.textContent = "";
    paint();
  } catch (error) {
    console.warn("Games laden:", error);
    status.textContent = "De scores konden niet worden geladen.";
  }
}
function start() {
  if (active) return;
  active = true;
  load(); if (app()?.getUser()) { league.load(); loadBoards(); }
  timer = setInterval(() => { if (!document.hidden && !isOpen() && !isPlaying()) load(); }, 10000);
}
function stop() { active = false; clearInterval(timer); }

window.addEventListener("archive:view-changed", event => (event.detail.view === "games" ? start() : stop()));
window.addEventListener("archive:session-ended", () => { stop(); board = null; });
const left = () => { if (active) { load(); loadBoards(); } window.dispatchEvent(new Event("archive:game-closed")); };
setClosed(left);
setLeft(left);

// Two players with different versions of the game do not see and hear the same things.
// So before every game: is this page still the newest? If not, load it again first.
const VERSION = new URL(import.meta.url).searchParams.get("v");
async function outdated(code = "", param = "kamer") {
  try {
    const answer = await fetch(`./index.html?t=${Date.now()}`, { cache: "no-store", signal: AbortSignal.timeout(2500) });
    const newest = answer.ok && (await answer.text()).match(/js\/games\/games\.js\?v=([\w-]+)/)?.[1];
    if (!newest || newest === VERSION || sessionStorage.getItem("ha-renewed") === newest) return false;
    sessionStorage.setItem("ha-renewed", newest);
  } catch { return false; }
  toast("Er is een nieuwe versie van het spel. De pagina wordt ververst.");
  const url = new URL(location.href);
  url.searchParams.set(param, code || "nieuw");
  setTimeout(() => location.replace(url), 1300);
  return true;
}
$("play-endless").addEventListener("click", async () => { if (!await outdated()) playEndless(board?.record?.best_score || 0); });
$("play-quick").addEventListener("click", async () => { if (!await outdated()) findDuel(); });
$("play-room").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  if (await outdated()) return;
  if (await openRoom()) toast(ERRORS.failed);
  button.disabled = false;
});
$("play-gem").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  if (await outdated()) return;
  if (await openRoom(true)) toast(ERRORS.failed);
  button.disabled = false;
});
const ERRORS = { not_found: "Deze kamer bestaat niet of is verlopen.", full: "Deze kamer is al vol.", busy: "Ze zijn al aan het spelen. Probeer het zo nog eens.", removed: "Je bent uit deze wedstrijd gehaald.", too_many: "Te veel pogingen. Wacht een minuut.", failed: "Geen verbinding. Probeer het opnieuw." };
async function enterRoom(button, args) {
  $("private-error").textContent = "";
  button.disabled = true;
  if (await outdated(args.p_code)) return false;
  const problem = await joinRoom(args);
  button.disabled = false;
  if (problem) { $("private-error").textContent = ERRORS[problem] || ERRORS.failed; load(); }
  return !problem;
}
// A reload or a second tab: go back into the room.
$("games-resume").addEventListener("click", event => enterRoom(event.currentTarget, { p_room: board?.resume }));
$("private-join").addEventListener("submit", async event => {
  event.preventDefault();
  if (await enterRoom(event.submitter || event.target.querySelector("button"), { p_code: $("private-code").value })) $("private-code").value = "";
});

/* Voetbal ------------------------------------------------------------------------- */
let resume = null;
const HOUSE = [{ name: "Archief FC", short: "ARC", pattern: "stripes", c1: "#c8102e", c2: "#a80c25" }, { name: "Sporting Noord", short: "SPN", pattern: "panel", c1: "#f4f4f1", c2: "#1b2a4a" }];
async function loadPitch() {
  const { data, error } = await app().supabase.rpc("voetbal_board");
  if (error || !data) { console.warn("Voetbal laden:", error); return; }
  resume = data.resume;
  $("football-resume").classList.toggle("hidden", !resume);
  $("football-quiet").classList.toggle("hidden", !!data.rooms.length);
  $("football-rooms").replaceChildren(...data.rooms.map(match => {
    const row = el("li"), host = Object.assign(document.createElement("img"), { src: match.avatar_url || "./assets/icons/profiel.svg", alt: "" }), who = el("p", "football-host"), live = match.status === "live";
    host.style.objectPosition = match.avatar_position || "50% 50%"; who.append(host, el("strong", "k-raw", match.username || "?"), el("span", "", match.for_club ? "Alleen voor je club" : live ? "Al bezig" : "In de kleedkamer"));
    const side = team => {
      const club = match[`club${team}`], people = Number(match[`people${team}`]), box = el("div", `football-side${team === 2 ? " is-away" : ""}`), join = Object.assign(el("button", "secondary", people >= 4 ? "Vol" : "Meedoen"), { type: "button", disabled: people >= 4 });
      join.setAttribute("aria-label", `${join.textContent}: ${club?.name || HOUSE[team - 1].name}`); join.addEventListener("click", () => enterPitch(join, { p_room: match.id, p_team: team }));
      box.append(crest(club || HOUSE[team - 1]), el("strong", "k-raw", club?.name || HOUSE[team - 1].name), el("small", "", `${people}/4`), join); return box;
    };
    const score = el("div", "football-score"); score.append(el("b", "", live ? `${match.s1}–${match.s2}` : "–"), el("small", "", live ? `${match.minute || 1}'` : "")); if (match.plain) score.append(el("em", "", "Gewoon"));
    row.append(who, side(1), score, side(2)); return row;
  }));
  $("football-history").classList.toggle("hidden", !data.history.length);
  $("football-history").replaceChildren(...data.history.map(match => {
    const mine = match.team === 1, row = el("li", match.winner === match.team ? "is-won" : "is-lost"), pens = match.p1 + match.p2 ? ` (${mine ? match.p1 : match.p2}–${mine ? match.p2 : match.p1})` : "";
    row.append(el("span", "result", !match.winner ? "Gelijk" : match.winner === match.team ? "Winst" : "Verlies"), el("strong", "", match.foe_club || match.foes?.join(" & ") || (match.foe_fill >= 5 ? "GEM" : "Bots")), el("b", "", `${mine ? match.s1 : match.s2}–${mine ? match.s2 : match.s1}${pens}`));
    return row;
  }));
}
async function enterPitch(button, args) {
  $("football-error").textContent = "";
  button.disabled = true;
  if (await outdated(args.p_code, "voetbal")) return false;
  const problem = await joinPitch(args);
  button.disabled = false;
  if (problem) { $("football-error").textContent = ERRORS[problem] || ERRORS.failed; load(); }
  return !problem;
}
// The dissecting room is heavy: it only comes in when somebody asks for it.
$("slagwerk-open").addEventListener("click", async event => {
  const button = event.currentTarget; if (button.disabled) return; button.disabled = true;
  try { const { openStage, whenClosed } = await import("../slag/slag.js?v=editie-30"); whenClosed(() => { if (active) loadBoards(); }); openStage(); } catch (error) { console.error(error); toast("Slagwerk laadt niet. Controleer je verbinding en probeer het nog eens."); } finally { button.disabled = false; }
});
$("snijzaal-open").addEventListener("click", async event => {
  const button = event.currentTarget; if (button.disabled) return; button.disabled = true;
  try { const { openRoom: openTheatre } = await import("./snijzaal.js?v=editie-30"); openTheatre(); } catch (error) { console.error(error); toast("De snijzaal laadt niet. Controleer je verbinding en probeer het nog eens."); } finally { button.disabled = false; }
});

const PITCHES = { "football-room": {}, "football-now": { start: true, rules: { mode: "both", plain: false }, fill: [2, 2] }, "football-plain": { start: true, rules: { mode: "both", plain: true, ref: 1 }, fill: [2, 2] }, "football-gem": { start: true, rules: { mode: "both" }, fill: [2, 5] }, "football-pens": { start: true, rules: { mode: "pens" }, fill: [2, 2] } };
$("football-off").addEventListener("click", () => document.querySelector(".sidebar [data-view=football]")?.click());
// You play for your own club, and against a club of the site when there is one.
export const league = createClubs($("football-clubs"), { tell: toast, play: async ({ clubs: pair, start }) => { if (await outdated("", "voetbal")) return; if (await openPitch({ start, clubs: pair, rules: { mode: "both" }, fill: [2, 2] })) toast(ERRORS.failed); } });
Object.entries(PITCHES).forEach(([id, change]) => $(id).addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  if (await outdated("", "voetbal")) return;
  if (await openPitch({ ...change, clubs: [clubs.mine()?.id || null, league.rival()] })) toast(ERRORS.failed);
  button.disabled = false;
}));
document.querySelectorAll('[name="football-see"]').forEach(input => { input.checked = footballSaved().see === input.value; input.addEventListener("change", () => footballKeep({ see: input.value })); });
$("football-resume").addEventListener("click", event => enterPitch(event.currentTarget, { p_room: resume }));
$("football-join").addEventListener("submit", async event => {
  event.preventDefault();
  if (await enterPitch(event.submitter || event.target.querySelector("button"), { p_code: $("football-code").value })) $("football-code").value = "";
});

// An invitation link fills in the code; the visitor still decides to join.
const asked = new URLSearchParams(location.search), param = asked.has("voetbal") ? "voetbal" : "kamer", invited = asked.get(param), box = param === "voetbal" ? "football" : "private";
function openInvite() {
  document.querySelector('.nav-link[data-view="games"]')?.click();
  const code = invited === "nieuw" ? "" : invited.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase();
  $(`${box}-code`).value = code;
  const url = new URL(location.href);
  url.searchParams.delete(param);
  history.replaceState(null, "", url);
  if (code) setTimeout(() => { $(`${box}-join`).scrollIntoView({ block: "center" }); $(`${box}-join`).querySelector("button").focus(); }, 700);
}
if (invited) {
  if (app()?.getUser()) setTimeout(openInvite, 0);
  else window.addEventListener("archive:ready", () => setTimeout(openInvite, 0), { once: true });
}

// Public profiles show what somebody has done here.
window.addEventListener("archive:profile-opened", async event => {
  const strip = $("public-profile-games");
  const id = event.detail.id;
  strip.classList.add("hidden");
  strip.dataset.user = id;
  const [stats, record] = await Promise.all([
    app().supabase.from("duel_stats").select("wins,losses").eq("user_id", id).maybeSingle(),
    app().supabase.from("game_records").select("best_score,best_edition").eq("user_id", id).eq("game", "tegenslag").maybeSingle()
  ]);
  if (strip.dataset.user !== id || (!stats.data && !record.data)) return;
  $("profile-game-score").textContent = number(record.data?.best_score);
  $("profile-game-wins").textContent = stats.data?.wins || 0;
  $("profile-game-losses").textContent = stats.data?.losses || 0;
  strip.classList.remove("hidden");
});
