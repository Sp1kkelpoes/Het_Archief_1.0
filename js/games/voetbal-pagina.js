// The page Football off the pitch: your club, the competitions, the channel and every newspaper. A loose match starts in Games.
import { isOpen as isPlaying, playFixture } from "./voetbal.js?v=editie-31";
import { isOpen as isGaming } from "./tegenslag.js?v=editie-31";
import { league } from "./games.js?v=editie-31";
import { clubs } from "./clubs.js?v=editie-31";
import { createClubPage } from "./voetbal-club.js?v=editie-31";
import { createBond } from "./voetbal-bond.js?v=editie-31";
import { createChannel } from "./voetbal-zender.js?v=editie-31";
import { printPaper, headOf } from "./voetbal-krant.js?v=editie-31";

const $ = id => document.getElementById(id), app = () => window.ArchiveApp, english = () => window.ArchiveI18n?.getLanguage() === "en", t = (nl, en) => (english() ? en : nl);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const tell = text => window.dispatchEvent(new CustomEvent("archive:game-note", { detail: text }));
const tabs = [...$("vh-tabs").children], TABS = tabs.map(node => node.dataset.tab);
let active = false, now = "club";

/* The club ---------------------------------------------------------------------------------------- */
const page = createClubPage($("club-page"), { tell, onChange: () => league.load() });
let looking = false;    // at somebody else's club
async function showClub(id = null) {
  await clubs.load().catch(() => {}); if (!active || now !== "club") return;
  const mine = clubs.mine()?.id || null, wanted = id || (looking ? page.shown() : mine); looking = !!wanted && wanted !== mine; $("club-back").classList.toggle("hidden", !looking || !mine);
  if (wanted) page.open(wanted); else page.close();
}
$("club-back").addEventListener("click", () => { looking = false; showClub(clubs.mine()?.id); });
window.addEventListener("archive:club-open", event => { looking = true; showClub(event.detail).then(() => $("club-page").scrollIntoView({ block: "start" })); });
// Founded, joined or left: your page goes along.
window.addEventListener("archive:clubs-changed", () => { if (active && now === "club" && !looking && page.shown() !== (clubs.mine()?.id || null)) showClub(clubs.mine()?.id || null); });

/* The channel -------------------------------------------------------------------------------------- */
let channel = null;
function watch() { channel ||= createChannel($("vh-zender"), { tell, busy: () => isPlaying() || isGaming() }); clubs.load().catch(() => {}).then(() => { if (active && now === "zender" && !isPlaying() && !isGaming()) channel.play({ clubs: () => [...(clubs.known() || []), ...bond.clubs().filter(club => !club.club)] }); }); }
window.addEventListener("archive:game-closed", () => { if (active && now === "zender") watch(); if (active && now === "bond") bond.load(); });

/* The federation -------------------------------------------------------------------------------------- */
const bond = createBond($("vh-bond"), { tell, play: playFixture, read: () => choose("kranten") });

/* The newspapers ------------------------------------------------------------------------------------- */
let papers = [], more = false, reading = 0;
async function loadPapers(next = false) {
  const { data, error } = await app().supabase.rpc("voetbal_papers", { p_before: next ? papers.at(-1)?.nr || null : null }).then(answer => answer, () => ({ error: true }));
  if (error) { console.warn("Kranten:", error); if (!papers.length) $("kranten-leeg").textContent = t("De kranten zijn nu niet te laden.", "The papers cannot be loaded right now."); return; }
  papers = next ? [...papers, ...data] : data || []; more = data?.length === 24; paintPapers();
}
function paintPapers() {
  $("kranten-leeg").classList.toggle("hidden", papers.length > 0); $("kranten-leeg").textContent = t("Er is nog geen krant gedrukt. Na elke wedstrijd komt er één bij.", "No paper has been printed yet. Every match adds one."); $("kranten-meer").classList.toggle("hidden", !more);
  $("kranten-lijst").replaceChildren(...papers.map((paper, i) => {
    const { name, head } = headOf(paper), row = el("li"), node = Object.assign(el("button", "kr-front k-raw"), { type: "button" }), day = new Date(paper.at).toLocaleDateString(english() ? "en-GB" : "nl-NL", { day: "numeric", month: "short", year: "numeric" });
    row.style.setProperty("--n", i % 4); node.append(el("b", "", name), el("small", "", `${day} · nr. ${paper.nr}`), el("strong", "", head), el("span", "", paper.kind === "match" ? `${paper.club1 || "Archief FC"} ${paper.s1}–${paper.s2} ${paper.club2 || "Sporting Noord"}` : t("Uitgave van de bond", "Printed by the federation"))); if (paper.dead > 0) node.append(el("i", "", t(`${paper.dead} ${paper.dead === 1 ? "dode" : "doden"}`, `${paper.dead} dead`)));
    node.addEventListener("click", () => read(paper.id)); row.append(node); return row;
  }));
}
async function read(id) {
  const mine = ++reading, { data, error } = await app().supabase.rpc("voetbal_paper", { p_paper: id }).then(answer => answer, () => ({ error: true })); if (mine !== reading) return;
  if (error || !data) { tell(t("Deze krant is nu niet te laden.", "This paper cannot be loaded right now.")); return; }
  $("krant-blad").replaceChildren(printPaper(data)); $("krant-lezen").classList.remove("hidden"); $("kranten-rek").classList.add("hidden"); $("krant-dicht").focus({ preventScroll: true }); $("vh-kranten").scrollIntoView({ block: "start" });
}
function fold() { reading += 1; $("krant-lezen").classList.add("hidden"); $("kranten-rek").classList.remove("hidden"); $("krant-blad").replaceChildren(); }
$("krant-dicht").addEventListener("click", fold); $("kranten-meer").addEventListener("click", async event => { const node = event.currentTarget; node.disabled = true; await loadPapers(true); node.disabled = false; });

/* Tabs --------------------------------------------------------------------------------------------------- */
const OPEN = { club: () => { league.load(); showClub(); }, bond: () => bond.load(), zender: watch, kranten: () => { fold(); loadPapers(); } };
function choose(tab) {
  if (now === "zender" && tab !== "zender") channel?.stop(); now = tab;
  tabs.forEach(node => { const mine = node.dataset.tab === tab; node.setAttribute("aria-selected", String(mine)); node.tabIndex = mine ? 0 : -1; $(`vh-${node.dataset.tab}`).classList.toggle("hidden", !mine); });
  if (active && app()?.getUser()) OPEN[tab]();
}
tabs.forEach((node, i) => { node.addEventListener("click", () => choose(node.dataset.tab)); node.addEventListener("keydown", event => { const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key]; if (way) { event.preventDefault(); const next = tabs[(i + way + tabs.length) % tabs.length]; next.focus(); choose(next.dataset.tab); } }); });
window.addEventListener("archive:view-changed", event => { const was = active; active = event.detail.view === "football"; if (active) choose(now); else if (was) channel?.stop(); });
window.addEventListener("archive:session-ended", () => { active = false; channel?.stop(); papers = []; page.close(); });
window.addEventListener("archive:football-tab", event => { if (TABS.includes(event.detail)) choose(event.detail); });
