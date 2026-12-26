// The federation on the page: two tables, the cup, the play-offs, today's decree and the match your club has to
// play today. Everything is decided in supabase/voetbal-bond.sql; this only draws it and asks.
import { crest } from "./clubs.js?v=editie-31";

const app = () => window.ArchiveApp, english = () => window.ArchiveI18n?.getLanguage() === "en", t = (nl, en) => (english() ? en : nl), say = pair => (english() ? pair[1] : pair[0]);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const button = (text, className, press) => { const node = Object.assign(el("button", className, text), { type: "button" }); node.addEventListener("click", () => press(node)); return node; };

export const COMPS = { ere: ["Eredivizie", "Eredivizie"], kkd: ["Keukenkampoen Divisie", "Keukenkampoen Division"], beker: ["Bendebeker", "Gang Cup"], po: ["Play-offs", "Play-offs"] };
// The same numbers as voetbal__decree in the database; the first nine change the rules of that day.
export const DECREES = [
  ["Buitenspel bestaat vandaag niet. De lijnen luisteren mee.", "There is no offside today. The lines are listening."],
  ["De scheidsrechter is streng. Hij heeft slecht geslapen en weet door wie.", "The referee is strict. He slept badly and knows whose fault it is."],
  ["Er is geen scheidsrechter. Hij is gezien bij een fontein.", "There is no referee. He was seen near a fountain."],
  ["Wapens blijven thuis. De bond telt de kogels, en het klopt niet.", "Weapons stay at home. The federation is counting bullets and the sum is wrong."],
  ["Vandaag alleen gewoon voetbal. We willen zien wie daar nerveus van wordt.", "Ordinary football only today. We want to see who gets nervous."],
  ["Een wedstrijd duurt 2 minuten. De klok wordt achtervolgd.", "A match lasts 2 minutes. The clock is being followed."],
  ["Een wedstrijd duurt 6 minuten. Er is tijd over van vorig jaar.", "A match lasts 6 minutes. There was time left from last year."],
  ["Geen atoombommen en geen bombal. Ze zijn bij de stomerij.", "No nuclear bombs and no bomb ball. They are at the dry cleaner’s."],
  ["De knokploeg krijgt geen bus. Die staat bewijs te zijn.", "The heavies get no van. It is busy being evidence."],
  ["Het getal elf is geschorst. Een elftal telt vanaf nu gewoon door.", "The number eleven is suspended. Teams simply keep counting."],
  ["Thee in de rust mag alleen nog linksom geroerd worden.", "Half-time tea may only be stirred anticlockwise."],
  ["Cornervlaggen melden zich om acht uur op kantoor.", "Corner flags report to the office at eight o’clock."],
  ["Wie de bal te lang aankijkt, moet dat schriftelijk uitleggen.", "Anyone who looks at the ball too long must explain so in writing."],
  ["Het gras is verdachte. Niet mee praten.", "The grass is a suspect. Do not talk to it."],
  ["Scheenbeschermers beschermen vanaf vandaag de bond.", "From today, shin guards guard the federation."],
  ["De wind heeft een contract getekend en speelt voor niemand.", "The wind has signed a contract and plays for nobody."]
];
export const REASONS = [
  ["hun mascotte keek terug", "their mascot looked back"], ["de lijnen waren te recht", "the lines were too straight"], ["er lag een sinaasappel op kantoor", "there was an orange in the office"],
  ["ze hadden het vermoedelijk van plan", "they were probably planning to"], ["de kantine rook naar voorkennis", "the canteen smelled of inside information"], ["hun bus parkeerde symmetrisch", "their bus parked symmetrically"]
];
const CUP = [["Voorronde", "Preliminary round"], ["Eerste ronde", "First round"], ["Achtste finales", "Last 16"], ["Kwartfinales", "Quarter-finals"], ["Halve finales", "Semi-finals"], ["Finale", "Final"]];
const PLAY = [["Ronde 1", "Round 1"], ["Ronde 2", "Round 2"], ["Halve finale", "Semi-final"], ["Finale: wie speelt er in de Eredivizie?", "Final: who plays in the Eredivizie?"]];
const RULES = {
  ere: ["Nummer 17 en 18 degraderen, nummer 16 speelt play-offs.", "Numbers 17 and 18 go down, number 16 goes into the play-offs."],
  kkd: ["De eerste twee gaan omhoog. De vier periodewinnaars en de hoogste anderen spelen play-offs. Jong-teams gaan nooit omhoog.", "The first two go up. The four period winners and the highest others go into the play-offs. Jong teams never go up."],
  beker: ["Eén wedstrijd. Bij gelijk volgen verlenging en strafschoppen. De loting bepaalt wie thuis speelt.", "One match. After a draw there is extra time and then penalties. The draw decides who is at home."],
  po: ["Zes ploegen uit de Keukenkampoen Divisie strijden om één plek tegen de nummer 16 van de Eredivizie.", "Six teams from the Keukenkampoen Division fight for one place against number 16 of the Eredivizie."]
};
export const roundName = (comp, round) => (comp === "beker" ? say(CUP[round - 1]) : comp === "po" ? say(PLAY[round - 1]) : t(`Speelronde ${round}`, `Round ${round}`));
const ERRORS = { no_club: ["Je zit nog niet in een club.", "You are not in a club yet."], bond_full: ["Er is geen plek meer in de competitie.", "There is no place left in the league."], not_your_match: ["Deze wedstrijd is niet van jouw club.", "This is not a match of your club."], too_late: ["Deze wedstrijd kan niet meer gespeeld worden.", "This match can no longer be played."], full: ["Je ploeg zit al vol.", "Your team is full already."], failed: ["Geen verbinding. Probeer het opnieuw.", "No connection. Try again."] };

// box: where it goes. tell(text): a note at the bottom. play(id): into the dressing room, gives back what went wrong. read(): the papers.
export function createBond(box, { tell, play, read }) {
  let data = null, comp = "ere", round = 0, rounds = null, turn = 0;
  const wrong = problem => tell(say(ERRORS[problem] || ERRORS.failed)), club = nr => data.clubs[nr], ask = (name, args) => app().supabase.rpc(name, args).then(answer => answer, () => ({ error: true }));

  async function load() {
    const mine = ++turn; if (!data) box.replaceChildren(el("p", "club-none", t("De bond wordt gebeld…", "Calling the federation…")));
    const { data: next, error } = await ask("voetbal_bond"); if (mine !== turn) return;
    if (error || !next) { console.warn("Bond:", error); if (!data) box.replaceChildren(el("p", "club-none", t("De bond neemt niet op.", "The federation is not answering.")), button(t("Opnieuw bellen", "Call again"), "secondary", load)); return; }
    take(next); if (next.paper) app().supabase.functions.invoke("voetbal-krant", { body: { bond: true } }).then(() => {}, () => {});
  }
  function take(next) {
    const first = !data || data.season !== next.season; data = next; rounds = null;
    if (first) { comp = next.club !== null && next.clubs[next.club].division === 2 ? "kkd" : next.day > 38 ? "po" : "ere"; round = 0; } paint();
  }
  async function change(node, name, done) { node.disabled = true; const { data: next, error } = await ask(name); node.disabled = false; if (error || !next || next.error) { wrong(next?.error); return; } turn += 1; data = null; take(next); tell(done); }

  /* One match on a line ----------------------------------------------------------------------------------- */
  function score(f) { return f.status === "done" ? `${f.s1} – ${f.s2}` : f.status === "live" ? t("bezig", "live") : "–"; }
  function line(f) {
    const row = el("li", `vb-match${[f.home, f.away].includes(data.club) && data.club !== null ? " is-mine" : ""}${f.status === "live" ? " is-live" : ""}`), home = club(f.home), away = club(f.away), small = f.p1 + f.p2 ? t(`strafschoppen ${f.p1} – ${f.p2}`, `penalties ${f.p1} – ${f.p2}`) : f.walked ? t("weggelopen", "walked off") : f.real ? t("echt gespeeld", "played for real") : "";
    row.append(el("span", "k-raw", home.name), crest(home), el("b", "k-raw", score(f)), crest(away), el("span", "k-raw", away.name)); if (small) row.append(el("small", "", small)); return row;
  }

  /* Today --------------------------------------------------------------------------------------------------- */
  function today() {
    const node = el("section", "vb-today"), law = data.days.find(item => item.day === data.day) || data.days[0], mine = data.club !== null ? data.fixtures.filter(f => f.day === data.day && [f.home, f.away].includes(data.club)) : [];
    const left = Math.floor(data.left / 3600), until = left > 0 ? t(`Nog ${left} uur`, `${left} ${left === 1 ? "hour" : "hours"} left`) : t(`Nog ${Math.max(1, Math.floor(data.left / 60))} minuten`, `${Math.max(1, Math.floor(data.left / 60))} minutes left`);
    if (law) { const paper = el("div", "vb-decree"); paper.append(el("small", "", t(`Besluit ${data.season}${String(data.day).padStart(2, "0")}-B van de Voetbalbende`, `Decree ${data.season}${String(data.day).padStart(2, "0")}-B of the Football Gang`)), el("strong", "", say(DECREES[law.decree - 1]))); if (law.victim !== null) paper.append(el("p", "k-raw", `${club(law.victim).name}: ${t(`${law.points} ${law.points === 1 ? "punt" : "punten"} aftrek, want ${say(REASONS[law.reason - 1])}.`, `${law.points} ${law.points === 1 ? "point" : "points"} deducted, because ${say(REASONS[law.reason - 1])}.`)}`)); node.append(paper); }
    const card = el("div", "vb-card");
    if (data.club === null) {
      card.append(el("strong", "", !data.has_club ? t("Doe mee met een club", "Join in with a club") : t("Je club doet nog niet mee", "Your club is not in it yet")), el("p", "", !data.has_club ? t("Richt een club op of sluit je aan. Daarna speel je elke dag een echte wedstrijd.", "Start or join a club. After that you play a real match every day.") : !data.room ? say(ERRORS.bond_full) : data.boss ? t("Je neemt de plek én de punten over van de laagste computerclub in de Keukenkampoen Divisie. Wat je niet speelt, speelt de computer.", "You take the place and the points of the lowest computer club in the Keukenkampoen Division. The computer plays whatever you do not.") : t("De eigenaar van je club kan inschrijven.", "The owner of your club can sign up.")));
      if (!data.has_club) card.append(button(t("Naar Club", "Go to Club"), "primary", () => window.dispatchEvent(new CustomEvent("archive:football-tab", { detail: "club" })))); else if (data.boss && data.room) card.append(button(t("Club inschrijven", "Sign up"), "primary", node2 => change(node2, "voetbal_bond_enter", t("Je club speelt mee.", "Your club is in."))));
    } else if (!mine.length) card.append(el("strong", "", t("Vandaag vrij", "No match today")), el("p", "", t("Je club speelt vandaag niet.", "Your club does not play today.")));
    mine.forEach(f => {
      const pair = el("div", "vb-pair"), home = club(f.home), away = club(f.away); pair.append(crest(home), el("strong", "k-raw", home.name), el("b", "k-raw", score(f)), el("strong", "k-raw", away.name), crest(away));
      card.append(el("small", "", `${say(COMPS[f.comp])} · ${roundName(f.comp, f.round)}${f.status === "open" ? ` · ${until}` : ""}`), pair);
      if (f.status !== "done") card.append(button(f.status === "live" ? t("Terug het veld op", "Back onto the pitch") : t("Speel deze wedstrijd", "Play this match"), "primary", async node2 => { node2.disabled = true; const problem = await play(f.id); node2.disabled = false; if (problem) { wrong(problem); load(); } }));
      else card.append(el("p", "", f.walked ? t("Iemand is weggelopen. Dat is 0 – 3.", "Somebody walked off. That makes it 0 – 3.") : f.real ? t("Gespeeld. Deze uitslag telt.", "Played. This result counts.") : t("De computer heeft gespeeld.", "The computer played it.")));
    });
    node.append(card); return node;
  }

  /* Tables ---------------------------------------------------------------------------------------------------- */
  function table(k) {
    const node = el("table", "vb-table"), top = el("tr"), body = el("tbody"), won = data.periods.filter(nr => club(nr).division === 2);
    [["#", ""], [t("Club", "Club"), "is-name"], [t("G", "P"), "", t("Gespeeld", "Played")], [t("W", "W"), "is-extra", t("Winst", "Won")], [t("G", "D"), "is-extra", t("Gelijk", "Drawn")], [t("V", "L"), "is-extra", t("Verlies", "Lost")], ["+/−", "", t("Doelsaldo", "Goal difference")], [t("P", "Pts"), "", t("Punten", "Points")]].forEach(([text, name, long]) => { const cell = Object.assign(el("th", name, text), { scope: "col" }); if (long) { cell.title = long; cell.setAttribute("aria-label", long); } top.append(cell); });
    data.tables[k].forEach(([nr, played, w, d, l, f, a, points, taken], i) => {
      const it = club(nr), zone = k === 0 ? (i > 15 ? "is-down" : i === 15 ? "is-risk" : i === 0 ? "is-up" : "") : "", row = el("tr", `${zone}${nr === data.club ? " is-mine" : ""}`), name = el("th", "is-name"), marks = [won.includes(nr) && k === 1 ? t(`periode ${won.indexOf(nr) + 1}`, `period ${won.indexOf(nr) + 1}`) : "", taken ? t(`${taken} aftrek`, `${taken} deducted`) : ""].filter(Boolean);
      name.scope = "row"; const words = el("span"); words.append(el("strong", "k-raw", it.name)); if (marks.length) words.append(el("small", "", marks.join(" · "))); name.append(crest(it), words);
      row.append(el("td", "", i + 1), name, el("td", "", played), el("td", "is-extra", w), el("td", "is-extra", d), el("td", "is-extra", l), el("td", "", f - a > 0 ? `+${f - a}` : String(f - a).replace("-", "−")), el("td", "is-points", points)); body.append(row);
    });
    if (k === 1) { let up = 0; [...body.rows].forEach((row, i) => { if (!club(data.tables[1][i][0]).reserve && up < 2) { row.classList.add("is-up"); up += 1; } }); }
    const head = el("thead"); head.append(top); node.append(head, body); return node;
  }
  async function leaf(next) {
    round = next; const mine = ++turn; paint(); const { data: list, error } = await ask("voetbal_bond_round", { p_comp: comp, p_round: next }); if (mine !== turn) return;
    if (error) { wrong(); return; } rounds = list; paint();
  }
  function league(k) {
    const node = el("div", "vb-league"), side = el("div", "vb-round"), last = k ? 38 : 34, now = round || Math.min(data.day, last), list = round ? rounds || [] : data.fixtures.filter(f => f.comp === comp && f.round === now), bar = el("div", "vb-leaf");
    const step = (text, label, to) => { const it = button(text, "secondary", () => leaf(to)); it.setAttribute("aria-label", label); it.disabled = to < 1 || to > last; return it; };
    bar.append(step("‹", t("Vorige ronde", "Previous round"), now - 1), el("h4", "", `${roundName(comp, now)}${now === data.day ? t(" · vandaag", " · today") : now === data.day - 1 ? t(" · gisteren", " · yesterday") : now === data.day + 1 ? t(" · morgen", " · tomorrow") : ""}`), step("›", t("Volgende ronde", "Next round"), now + 1));
    const matches = el("ul", "vb-list"); matches.append(...list.map(line)); side.append(bar, matches); node.append(table(k), side); return node;
  }
  function knockout() {
    const node = el("div", "vb-cup"), list = data.fixtures.filter(f => f.comp === comp), found = [...new Set(list.map(f => f.round))].sort((a, b) => b - a);
    if (!found.length) node.append(el("p", "club-none", t("De play-offs beginnen na speelronde 38.", "The play-offs start after round 38.")));
    found.forEach(number => { const part = el("section"), rows = el("ul", "vb-list"), own = list.filter(f => f.round === number); rows.append(...own.map(line)); const day = own[0].day; part.append(el("h4", "", `${roundName(comp, number)}${day === data.day ? t(" · vandaag", " · today") : day > data.day ? t(` · over ${day - data.day} ${day - data.day === 1 ? "dag" : "dagen"}`, ` · in ${day - data.day} ${day - data.day === 1 ? "day" : "days"}`) : ""}`), rows); node.append(part); });
    return node;
  }

  function paint() {
    const top = el("header", "vb-top"), pick = el("div", "vb-pick"), rule = el("p", "vb-rule", say(RULES[comp])); pick.setAttribute("role", "group"); pick.setAttribute("aria-label", t("Competitie", "Competition"));
    top.append(el("h3", "", t(`Seizoen ${data.season}, dag ${data.day}`, `Season ${data.season}, day ${data.day}`)), el("p", "", t("Elke dag een ronde. Om middernacht speelt de computer wat over is.", "One round a day. At midnight the computer plays what is left.")));
    pick.append(...Object.keys(COMPS).map(key => { const node = button(say(COMPS[key]), "secondary", () => { comp = key; round = 0; rounds = null; turn += 1; paint(); box.querySelector(".vb-pick [aria-pressed=true]")?.focus({ preventScroll: true }); }); node.setAttribute("aria-pressed", String(key === comp)); return node; }));
    const end = el("footer", "vb-end"), won = data.honours[0]; if (won) end.append(el("p", "k-raw", t(`Seizoen ${won.season}: ${won.ere} werd kampioen, ${won.kkd} won de Keukenkampoen Divisie en ${won.beker} de beker.`, `Season ${won.season}: ${won.ere} were champions, ${won.kkd} won the Keukenkampoen Division and ${won.beker} the cup.`)));
    end.append(button(t("Lees de krant van de bond", "Read the federation’s paper"), "secondary", read));
    if (data.club !== null && data.boss) end.append(button(t("Club uitschrijven", "Withdraw the club"), "secondary", async node => { const text = t("Je club verlaat de competitie en de computer neemt de plek over. Doorgaan?", "Your club leaves the league and the computer takes its place. Continue?"); if (await (window.ArchiveDialog ? window.ArchiveDialog.ask(text) : Promise.resolve(window.confirm(text)))) change(node, "voetbal_bond_quit", t("Je club doet niet meer mee.", "Your club is out.")); }));
    box.replaceChildren(top, today(), pick, rule, comp === "ere" ? league(0) : comp === "kkd" ? league(1) : knockout(), end);
  }
  window.addEventListener("archive:session-ended", () => { turn += 1; data = null; box.replaceChildren(); });
  return { load, clubs: () => data?.clubs || [] };
}
