// Football clubs: yours, everybody else's, and the league table. The rules are in supabase/voetbal.sql;
// this draws them and asks. games.js gives it a place on the page, voetbal.js asks for the list.
const app = () => window.ArchiveApp;
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const t = (nl, en) => (english() ? en : nl);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const button = (text, className, press) => { const node = Object.assign(el("button", className, text), { type: "button" }); node.addEventListener("click", () => press(node)); return node; };
const PATTERNS = [["plain", "Effen"], ["stripes", "Strepen"], ["hoops", "Banen"], ["panel", "Middenbaan"], ["halves", "Twee helften"], ["sash", "Sjerp"], ["checks", "Blokken"], ["sleeves", "Mouwen"]];
const ERRORS = {
  name: "Een naam heeft 3 tot 22 tekens.", short: "De afkorting is precies drie letters of cijfers.", taken: "Deze naam is al bezet.", shirt: "Dit shirt klopt niet. Kies het opnieuw.", in_club: "Je zit al in een club. Verlaat die eerst.",
  not_found: "Deze club bestaat niet.", closed: "Deze club is besloten. Vraag om de code.", full: "Deze club zit vol.", too_many: "Te veel pogingen. Wacht een minuut.", failed: "Geen verbinding. Probeer het opnieuw."
};

/* The badge ----------------------------------------------------------------------------------- */
const SVG = "http://www.w3.org/2000/svg", SHIELD = "M4 5 32 0 60 5V34Q58 58 32 72 6 58 4 34Z";
const bright = color => { const n = parseInt(color.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 140; };
let badges = 0;
const FILL = {
  plain: "", stripes: "M14 0H23V74H14ZM41 0H50V74H41Z", hoops: "M0 14H64V25H0ZM0 47H64V58H0Z", panel: "M22 0H42V74H22Z", halves: "M32 0H64V74H32Z", sash: "M0 0H16L64 58V74H50L0 16Z", checks: "M0 0H32V24H0ZM32 24H64V48H32ZM0 48H32V74H0Z", sleeves: "M0 0H11V74H0ZM53 0H64V74H53Z"
};
export function crest(club) {
  const box = document.createElementNS(SVG, "svg"), id = `crest-${badges += 1}`, hex = color => (/^#[0-9a-f]{6}$/i.test(color) ? color : "#c8102e"), a = hex(club.c1), b = hex(club.c2);
  box.setAttribute("viewBox", "0 0 64 74"); box.setAttribute("class", "club-crest"); box.setAttribute("aria-hidden", "true");
  box.innerHTML = `<clipPath id="${id}"><path d="${SHIELD}"/></clipPath><g clip-path="url(#${id})"><path fill="${a}" d="M0 0H64V74H0Z"/><path fill="${b}" d="${FILL[club.pattern] || ""}"/><path fill="#0a0a0a" d="M0 25 64 21V47L0 51Z"/></g><path fill="none" stroke="#0a0a0a" stroke-width="5" d="${SHIELD}"/><path fill="none" stroke="#fff" stroke-width="2" d="${SHIELD}"/><text x="32" y="44" text-anchor="middle" transform="rotate(-3.5 32 38)" fill="#fff"></text>`;
  box.querySelector("text").textContent = club.short;
  return box;
}

/* What the database says ------------------------------------------------------------------------ */
let data = null, asking = null, paintAgain = () => {};
const changed = () => { paintAgain(); window.dispatchEvent(new Event("archive:clubs-changed")); };
async function call(name, args) {
  const { data: answer, error } = await app().supabase.rpc(name, args);
  if (error || !answer) { console.warn("Clubs:", error); return "failed"; }
  if (answer.error) return answer.error;
  if (answer.list) data = answer; else await load();
  changed(); return null;
}
async function load() {
  asking ||= app().supabase.rpc("voetbal_clubs").then(({ data: answer, error }) => { asking = null; if (error || !answer) throw error || new Error("leeg"); data = answer; changed(); }, error => { asking = null; throw error; });
  return asking;
}
// known(): everybody's, or null as long as nobody asked. mine(): undefined means the same.
export const clubs = { load, known: () => data?.list || null, mine: () => (data ? data.mine || null : undefined), forget() { data = null; } };
window.addEventListener("archive:session-ended", () => { data = null; });

/* On the page ------------------------------------------------------------------------------------ */
// play({ clubs, start }): a match with those two clubs. tell(text): a note at the bottom.
export function createClubs(box, { play, tell }) {
  let form = null;
  const ask = (question, options) => (window.ArchiveDialog ? window.ArchiveDialog.ask(question, options) : Promise.resolve(window.confirm(question)));
  const wrong = problem => tell(ERRORS[problem] || ERRORS.failed);
  async function run(node, name, args, done) { node.disabled = true; const problem = await call(name, args); node.disabled = false; if (problem) wrong(problem); else if (done) tell(done); return !problem; }
  const face = person => { const image = Object.assign(el("img"), { src: person.avatar_url || "./assets/icons/profiel.svg", alt: "", loading: "lazy" }); image.style.objectPosition = person.avatar_position || "50% 50%"; return image; };
  const field = (text, input) => { const label = el("label", "club-field"); label.append(el("span", "", text), input); return label; };

  function edit(club) {
    const node = el("form", "club-form"), now = { name: "", short: "", pattern: "stripes", c1: "#e5000f", c2: "#ffffff", open: true, names: [], ...club };
    const name = Object.assign(el("input"), { type: "text", maxLength: 22, required: true, value: now.name, autocomplete: "off" }), short = Object.assign(el("input", "is-short"), { type: "text", maxLength: 3, required: true, value: now.short, autocomplete: "off", pattern: "[A-Za-z0-9]{3}" });
    const pattern = el("select"); pattern.append(...PATTERNS.map(([value, text]) => new Option(text, value))); pattern.value = now.pattern;
    const [c1, c2] = [now.c1, now.c2].map(value => Object.assign(el("input"), { type: "color", value })), free = Object.assign(el("input"), { type: "checkbox", checked: now.open !== false }), badge = el("div", "club-badge");
    const names = Array.from({ length: 11 }, (_, i) => Object.assign(el("input"), { type: "text", maxLength: 16, value: now.names?.[i] || "", placeholder: i ? "" : "Keeper", autocomplete: "off" })), read = () => ({ name: name.value, short: short.value.toUpperCase(), pattern: pattern.value, c1: c1.value, c2: c2.value });
    names.forEach((input, i) => input.setAttribute("aria-label", t(`Naam van nummer ${i + 1}`, `Name of number ${i + 1}`)));
    const show = () => badge.replaceChildren(crest(read())); show(); node.addEventListener("input", show);
    const team = el("ol", "club-names"); team.append(...names.map((input, i) => { const row = el("li"); row.append(el("b", "", i + 1), input); return row; }));
    const door = el("label", "club-door"); door.append(free, el("span", "", "Iedereen mag zich aansluiten"));
    const save = Object.assign(el("button", "primary", club ? "Opslaan" : "Club oprichten"), { type: "submit" }), foot = el("div", "club-buttons"); foot.append(save, button("Annuleren", "secondary", () => { form = null; paint(); }));
    const top = el("div", "club-shirt"); top.append(field("Naam", name), field("Afkorting", short), field("Shirt", pattern), field("Kleur 1", c1), field("Kleur 2", c2), door);
    node.append(badge, top, el("h4", "", "Namen van je spelers"), team, foot);
    node.addEventListener("submit", async event => { event.preventDefault(); if (await run(save, "voetbal_club_save", { p: { ...read(), open: free.checked, names: names.map(input => input.value) }, p_club: club?.id || null }, club ? "Club opgeslagen." : "Je club staat er.")) { form = null; paint(); } });
    form = node; paint(); name.focus();
  }

  function own(club) {
    const node = el("section", "club-mine"), me = app().getUser()?.id, boss = club.owner === me || data.boss, head = el("header"), title = el("div"), buttons = el("div", "club-buttons"), people = el("ul", "club-people");
    title.append(el("h4", "k-raw", club.name), el("p", "", `${club.members.length} ${club.members.length === 1 ? t("lid", "member") : t("leden", "members")} · ${t("Code", "Code")} `)); title.lastChild.append(el("b", "k-raw", club.code));
    head.append(crest(club), title);
    buttons.append(button("Speel met je club", "primary", async node2 => { node2.disabled = true; await play({ clubs: [club.id, rival(club.id)], start: false }); node2.disabled = false; }));
    if (boss) buttons.append(button("Wijzigen", "secondary", () => edit(club)));
    buttons.append(button("Verlaten", "secondary", async node2 => { if (await ask(club.members.length === 1 ? "Jij bent de laatste. De club verdwijnt." : "Weet je zeker dat je de club verlaat?", { yes: "Verlaten" })) run(node2, "voetbal_club_leave", {}); }));
    people.append(...club.members.map(person => {
      const row = el("li"); row.append(face(person), el("strong", "k-raw", person.username)); if (person.id === club.owner) row.append(el("small", "", "Eigenaar"));
      if (boss && person.id !== me) row.append(button("Eigenaar maken", "rm-small", async node2 => { if (await ask("Deze persoon wordt de baas van de club.", { yes: "Doen" })) run(node2, "voetbal_club_owner", { p_user: person.id }); }), button("Verwijderen", "rm-small", async node2 => { if (await ask("Uit de club zetten?", { yes: "Verwijderen" })) run(node2, "voetbal_club_leave", { p_user: person.id }); }));
      return row;
    }));
    node.append(head, buttons, people);
    if (club.last?.length) { const list = el("ul", "club-last"); list.append(...club.last.map(match => { const [mine, theirs] = match.team === 1 ? [match.s1, match.s2] : [match.s2, match.s1], row = el("li", match.winner === match.team ? "is-won" : match.winner ? "is-lost" : ""); row.append(el("b", "", `${mine}–${theirs}`), el("span", "k-raw", match.foe_club || "?")); return row; })); node.append(list); }
    return node;
  }
  // Any other club of the site, to play against.
  const rival = id => { const others = data.list.filter(club => club.id !== id); return others.length ? others[Math.floor(Math.random() * others.length)].id : null; };

  function table() {
    const list = el("ol", "club-table");
    list.append(...data.list.map((club, i) => {
      const row = el("li", club.id === data.mine?.id ? "is-mine" : ""), words = el("div"), buttons = el("div", "club-buttons");
      words.append(button(club.name, "club-name k-raw", () => window.dispatchEvent(new CustomEvent("archive:club-open", { detail: club.id }))), el("small", "", `${club.people} ${Number(club.people) === 1 ? t("lid", "member") : t("leden", "members")} · ${club.won}–${club.drawn}–${club.lost}`));
      if (!data.mine && club.open) buttons.append(button("Aansluiten", "secondary", node => run(node, "voetbal_club_join", { p_club: club.id }, "Welkom bij de club.")));
      if (club.id !== data.mine?.id) buttons.append(button("Speel tegen", "secondary", async node => { node.disabled = true; await play({ clubs: [data.mine?.id || null, club.id], start: true }); node.disabled = false; }));
      if (data.boss && club.id !== data.mine?.id) buttons.append(button("Opheffen", "rm-small", async node => { if (await ask("Deze club voorgoed verwijderen?", { yes: "Verwijderen" })) run(node, "voetbal_club_remove", { p_club: club.id }); }));
      const points = el("b", "club-points", club.points); points.title = t("Punten", "Points"); row.append(el("span", "rank", i + 1), crest(club), words, points, buttons);
      return row;
    }));
    return list;
  }

  function paint() {
    if (!data) return;
    if (form) { if (!form.isConnected) box.replaceChildren(el("h3", "", "Clubs"), form); return; }
    const parts = [el("h3", "", "Clubs")];
    if (data.mine) parts.push(own(data.mine));
    else {
      const start = el("div", "club-start"), enter = el("form", "club-code"), code = Object.assign(el("input"), { type: "text", maxLength: 7, required: true, autocomplete: "off", placeholder: "ABC123" }), go = Object.assign(el("button", "secondary", "Aansluiten"), { type: "submit" }); code.setAttribute("aria-label", "Clubcode");
      enter.append(field("Clubcode", code), go); enter.addEventListener("submit", event => { event.preventDefault(); run(go, "voetbal_club_join", { p_code: code.value }, "Welkom bij de club."); });
      start.append(button("Club oprichten", "primary", () => edit(null)), enter); parts.push(start);
    }
    if (data.list.length) parts.push(table()); else parts.push(el("p", "club-none", "Er zijn nog geen clubs. Begin de eerste."));
    box.replaceChildren(...parts);
  }
  paintAgain = paint; if (data) paint();
  return { load: () => load().catch(error => console.warn("Clubs:", error)), rival: () => (data ? rival(data.mine?.id) : null) };
}
