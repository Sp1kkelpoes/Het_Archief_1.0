// The Games section: scores, starting a mode, invitations and the strip on profiles.
// A new game gets its own <article class="game-feature" data-game="…"> in index.html,
// its own module next to tegenslag.js, and a `game` value in the table game_records.
import { playEndless, findDuel, createRoom, joinRoom, resumeDuel, setClosed, isOpen } from "./tegenslag.js";

const $ = id => document.getElementById(id);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const number = value => Number(value || 0).toLocaleString(window.ArchiveI18n?.getLanguage() === "en" ? "en-GB" : "nl-NL");
const app = () => window.ArchiveApp;
let board = null;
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
  ranking(board.endless, $("games-top-endless"), entry => number(entry.best_score), entry => `#${entry.best_edition}`);
  ranking(board.duels, $("games-top-duels"), entry => entry.wins, entry => `${entry.wins}–${entry.losses}`);
  $("games-waiting").classList.toggle("hidden", !board.waiting);
  $("games-history").replaceChildren(...board.history.map(match => {
    const row = el("li", match.won ? "is-won" : "is-lost");
    row.append(el("span", "result", match.won ? "Winst" : "Verlies"), el("strong", "", match.username || "?"), ...(match.reason === "left" ? [el("small", "", "opgegeven")] : []), el("b", "", `${match.mine}–${match.theirs}`));
    return row;
  }));
  $("games-history-empty").classList.toggle("hidden", !!board.history.length);
}
async function load() {
  if (!app()?.getUser()) return;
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
// A reload or a second tab: offer to go back into a running duel.
async function findOpenDuel() {
  const me = app()?.getUser()?.id;
  if (!me || isOpen()) return;
  const { data } = await app().supabase.from("duel_matches").select("id").in("status", ["lobby", "live"]).order("created_at", { ascending: false }).limit(1);
  $("games-resume").classList.toggle("hidden", !data?.length);
  $("games-resume").onclick = async () => {
    const { data: state } = await app().supabase.rpc("duel_beat", { p_match: data[0].id });
    $("games-resume").classList.add("hidden");
    if (state?.id && ["lobby", "live"].includes(state.status)) resumeDuel(state); else toast("Dit duel is al afgelopen.");
  };
}
function start() {
  if (active) return;
  active = true;
  load();
  findOpenDuel().catch(() => {});
  timer = setInterval(() => { if (!document.hidden && !isOpen()) load(); }, 20000);
}
function stop() { active = false; clearInterval(timer); }

window.addEventListener("archive:view-changed", event => (event.detail.view === "games" ? start() : stop()));
window.addEventListener("archive:session-ended", () => { stop(); board = null; });
setClosed(() => { if (active) { load(); findOpenDuel().catch(() => {}); } });

$("play-endless").addEventListener("click", () => playEndless(board?.record?.best_score || 0));
$("play-public").addEventListener("click", findDuel);
$("play-private").addEventListener("click", () => {
  const box = $("private-box");
  const show = box.classList.contains("hidden");
  box.classList.toggle("hidden", !show);
  $("play-private").setAttribute("aria-expanded", String(show));
  if (show) $("private-code").focus({ preventScroll: false });
});
const ERRORS = { not_found: "Deze code bestaat niet of is verlopen.", full: "Deze kamer is al vol.", too_many: "Te veel pogingen. Wacht een minuut.", failed: "Geen verbinding. Probeer het opnieuw." };
$("private-create").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  const problem = await createRoom();
  button.disabled = false;
  if (problem === "failed") toast(ERRORS.failed);
});
$("private-join").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.submitter || event.target.querySelector("button");
  $("private-error").textContent = "";
  button.disabled = true;
  const problem = await joinRoom($("private-code").value);
  button.disabled = false;
  if (problem) $("private-error").textContent = ERRORS[problem] || ERRORS.failed;
  else $("private-code").value = "";
});

// An invitation link fills in the code; the visitor still decides to join.
const invited = new URLSearchParams(location.search).get("duel");
function openInvite() {
  document.querySelector('.nav-link[data-view="games"]')?.click();
  $("private-box").classList.remove("hidden");
  $("play-private").setAttribute("aria-expanded", "true");
  $("private-code").value = invited.replace(/[^a-z0-9]/gi, "").slice(0, 6).toUpperCase();
  const url = new URL(location.href);
  url.searchParams.delete("duel");
  history.replaceState(null, "", url);
  setTimeout(() => { $("private-box").scrollIntoView({ block: "center" }); $("private-join").querySelector("button").focus(); }, 700);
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
