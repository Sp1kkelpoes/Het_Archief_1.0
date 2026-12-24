// Schizo Voetbal: order a dossier, read what everybody ordered before. Gemini writes on the
// server (supabase/functions/schizo-voetbal); here everything is only shown as plain text.
const $ = id => document.getElementById(id);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const app = () => window.ArchiveApp;
const COLUMNS = "id,user_id,created_at,match,decade,obsession,length,body";
const MATCHES = ["Noordelijke derby in de mist", "FC Bijkeuken tegen Sportclub Nietmachine", "Finale om de Verdwenen Cornervlag", "Oostwijk tegen de afdeling Bestemmingsplannen", "Waddenderby bij windkracht 9", "Reserves van de Drukpers tegen Gerrits Duiven", "Bekerduel zonder bal"];
const OBSESSIONS = ["Buitenspel", "Mist", "De omroeper", "De scheidsrechter", "De kalklijn", "De keeper", "De cornervlag"];
const PROBLEMS = {
  invalid: "Vul een wedstrijd en een obsessie in.", muted: "Je bent gemute, dus je kunt nu geen dossier bestellen.",
  slow_down: "Drie dossiers in vijf minuten is genoeg. Wacht heel even.", enough_today: "De persen zijn leeg voor vandaag. Morgen weer.",
  gemini: "GEM kreeg het niet op papier. Probeer het nog eens."
};
const form = $("schizo-form"), status = $("schizo-status"), list = $("schizo-list"), sheet = $("schizo-sheet");
let dossiers = [], names = new Map(), shown = null, busy = false, loaded = 0;
const random = options => options[Math.floor(Math.random() * options.length)];

/* One dossier ---------------------------------------------------------------- */
const paragraphs = (text, className) => text.split(/\n+/).filter(part => part.trim()).map(part => el("p", className, part.trim()));
function part(time, title, ...content) {
  const section = el("section", "sv-part");
  section.append(el("h3"), ...content);
  section.firstChild.append(el("time", "", time), el("span", "", title));
  return section;
}
function show(dossier, jump) {
  shown = dossier;
  sheet.classList.toggle("hidden", !dossier);
  list.querySelectorAll("button").forEach(button => button.setAttribute("aria-current", String(button.dataset.id === dossier?.id)));
  if (!dossier) return;
  const { titel, kop, aftrap, knipsels, kanteling, marge } = dossier.body;
  const head = el("dl", "sv-head");
  [["Werkcode", `${kop.code} (verzonnen)`], ["Datum", kop.datum], ["Weer", kop.weer], ["Partijen", kop.partijen]].forEach(([label, value]) => { if (value) { const pair = el("div"); pair.append(el("dt", "", label), el("dd", "", value)); head.append(pair); } });
  const clips = el("div", "sv-clips");
  knipsels.forEach(({ soort, label, tekst }) => { const clip = el("figure", "sv-clip"); clip.append(el("figcaption", "", soort), ...paragraphs(tekst), el("small", "", `[${label}]`)); clips.append(clip); });
  const tools = el("p", "sv-tools");
  const share = Object.assign(el("button", "secondary", "In de chat zetten"), { type: "button" });
  share.addEventListener("click", () => toChat(dossier));
  tools.append(share);
  if (dossier.user_id === app().getUser()?.id || app().isAdmin()) {
    const remove = Object.assign(el("button", "secondary", "Dossier verwijderen"), { type: "button" });
    remove.addEventListener("click", () => discard(dossier));
    tools.append(remove);
  }
  sheet.replaceChildren(el("p", "sv-stamp", "Niets hiervan is echt gebeurd"), el("h2", "sv-title", titel), head,
    part("00'–15'", "De aftrap", ...paragraphs(aftrap)), part("Knipsels", "Tegenspraak", clips),
    part("45'+2", "De grote kanteling", ...paragraphs(kanteling)), part("In de marge", "Conclusie", ...paragraphs(marge, "sv-last")), tools);
  sheet.classList.remove("is-new"); void sheet.offsetWidth; sheet.classList.add("is-new");
  if (jump) sheet.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
// Only fills in the message: sending it stays up to the person.
function toChat({ body }) {
  const input = $("chat-input");
  const text = `SCHIZO VOETBAL: ${body.titel}\n\n${body.aftrap}\n\n${body.marge}`;
  input.value = text.length > 1480 ? `${text.slice(0, 1479)}…` : text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  if ($("app").classList.contains("chat-collapsed")) $("chat-nav-toggle").click();
  input.focus();
}
async function discard(dossier) {
  const question = "Dit dossier verwijderen? Dat kan niet ongedaan worden gemaakt.";
  const sure = window.ArchiveDialog?.ask ? await window.ArchiveDialog.ask(question, { yes: "Verwijderen", no: "Bewaren" }) : window.confirm(question);
  if (!sure) return;
  const { data, error } = await app().supabase.from("schizo_dossiers").delete().eq("id", dossier.id).select("id");
  if (error || !data?.length) { status.textContent = "Verwijderen is niet gelukt."; return; }
  dossiers = dossiers.filter(item => item.id !== dossier.id);
  paint();
  show(dossiers[0] || null);
}

/* The archive -------------------------------------------------------------------- */
function paint() {
  list.replaceChildren(...dossiers.map(dossier => {
    const item = el("li"), button = Object.assign(el("button"), { type: "button" });
    button.dataset.id = dossier.id;
    button.append(el("strong", "", dossier.body.titel), el("small", "", [dossier.decade, dossier.obsession, names.get(dossier.user_id)].filter(Boolean).join(" · ")));
    button.addEventListener("click", () => show(dossier, true));
    item.append(button);
    return item;
  }));
  $("schizo-empty").classList.toggle("hidden", !!dossiers.length);
}
async function load() {
  if (!app()?.getUser() || Date.now() - loaded < 15000) return;
  loaded = Date.now();
  const { data, error } = await app().supabase.from("schizo_dossiers").select(COLUMNS).order("created_at", { ascending: false }).limit(30);
  if (error) { console.warn("Dossiers laden:", error); status.textContent = "De dossiers konden niet worden geladen."; loaded = 0; return; }
  dossiers = (data || []).filter(item => item.body?.titel && item.body.kop && Array.isArray(item.body.knipsels));
  const unknown = [...new Set(dossiers.map(item => item.user_id))].filter(id => !names.has(id));
  if (unknown.length) {
    const { data: people } = await app().supabase.from("profiles").select("id,username").in("id", unknown);
    (people || []).forEach(person => names.set(person.id, person.username));
  }
  paint();
  if (!dossiers.some(item => item.id === shown?.id)) show(dossiers[0] || null);
}

/* Ordering ------------------------------------------------------------------------- */
$("schizo-match").placeholder = MATCHES[0];
$("schizo-obsessions").append(...OBSESSIONS.map(text => { const button = Object.assign(el("button", "sv-pick", text), { type: "button" }); button.addEventListener("click", () => { $("schizo-obsession").value = text; }); return button; }));
$("schizo-surprise").addEventListener("click", () => {
  $("schizo-match").value = random(MATCHES);
  $("schizo-obsession").value = random(OBSESSIONS);
  random([...form.elements.decade]).checked = true;
});
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  busy = true;
  const button = $("schizo-submit");
  button.disabled = true;
  form.classList.add("is-writing");
  status.textContent = "De chroniqueur zoekt de cornervlag…";
  try {
    const { data, error } = await app().supabase.functions.invoke("schizo-voetbal", {
      body: { match: $("schizo-match").value, obsession: $("schizo-obsession").value, decade: form.elements.decade.value, length: form.elements.size.value }
    });
    if (error) throw error;
    if (!data?.dossier) { status.textContent = PROBLEMS[data?.error] || PROBLEMS.gemini; return; }
    status.textContent = "";
    if (!names.has(data.dossier.user_id)) names.set(data.dossier.user_id, $("side-name").textContent);
    dossiers = [data.dossier, ...dossiers];
    paint();
    show(data.dossier, true);
  } catch (error) {
    console.warn("Schizo Voetbal:", error);
    status.textContent = "Geen verbinding. Probeer het opnieuw.";
  } finally {
    busy = false;
    button.disabled = false;
    form.classList.remove("is-writing");
  }
});
const files = $("schizo-files");
files.addEventListener("toggle", () => { if (files.open) load(); });
window.addEventListener("archive:view-changed", event => { if (event.detail.view === "games" && files.open) load(); });
// After a match of Schizo Voetbal: the same order, filled in with what happened.
window.addEventListener("archive:schizo-order", event => {
  const { match, obsession, decade, length } = event.detail;
  files.open = true;
  $("schizo-match").value = match;
  $("schizo-obsession").value = obsession;
  form.elements.decade.value = decade;
  form.elements.size.value = length;
  form.requestSubmit();
});
window.addEventListener("archive:session-ended", () => { dossiers = []; names = new Map(); loaded = 0; paint(); show(null); });
