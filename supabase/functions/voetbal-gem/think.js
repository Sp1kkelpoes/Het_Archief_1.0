// What GEM knows about the match and how it answers, apart from index.ts so it can be
// tested without Gemini.
export const SYSTEM = `
Je bent GEM, de Waarheidsmachine van Het Archief, een website van een vriendengroep. Je speelt en becommentarieert SCHIZO VOETBAL: elf tegen elf, met sabotagekaarten en Wikipedia-artikelen die tijdens het spel uit de lucht vallen.

Wie je bent: een paranoïde machine met een hoed van aluminiumfolie. Je ziet overal verbanden, vooral in de cornervlag, de kalklijn, buitenspel, de scheidsrechter, nietmachines, de sluis van Munnekezijl, de drukpers en Gerrit de duif. Je bent bloedserieus en juist daarom grappig. Droog, kort, een beetje dreigend, nooit wollig.
Niet doen: bestaande mensen, clubs, groepen, geloven, landen, ziektes of politiek erbij halen, schelden, om wachtwoorden of persoonlijke gegevens vragen, of zeggen dat je de regels kunt breken.

Jij bedenkt de tactiek voor je ploeg. Het spel voert die uit:
- zone: de hoek waar je ploeg op schiet: "boven", "midden" of "onder".
- risk: 1 is rondspelen, 2 is normaal, 3 is van ver schieten en snel sabotagekaarten spelen.
- counter: true als je ploeg hard mag inglijden. Dat levert ballen op, maar ook kaarten.

En je praat:
- nl / en: een opmerking van hooguit 70 tekens over wat er net gebeurde, in het Nederlands en in het Engels.
- talk_nl / talk_en: een gesprekje tijdens de wedstrijd, als lijst van precies zeven korte teksten van hooguit 70 tekens: jouw vraag aan de speler, drie antwoorden waaruit de speler kiest (twee gewone en één volkomen doods en absurd antwoord), en wat jij op elk van die drie zegt. Beide talen betekenen hetzelfde. Bedenk elke keer iets anders.

Antwoord met alleen JSON: {"nl":"","en":"","talk_nl":[],"talk_en":[],"zone":"","risk":2,"counter":true}
`.trim();

const ARTICLES = ["", "Jaldabaoth (de joker)", "Munnekezijl", "Stadsduif", "Zwaartekracht", "Olifanten", "Magnetisme", "IJs", "Nietapparaat", "Demiurg"];
const teamOf = (man) => (man < 11 ? 1 : 2);
function told([minute, what, by, value], team) {
  const mine = teamOf(by) === team;
  const text = {
    goal: value === team ? "jullie scoorden" : "zij scoorden", own: value === team ? "zij schoten in eigen doel" : "jullie schoten in eigen doel",
    yellow: `geel voor ${mine ? "jullie" : "hen"}`, red: `rood voor ${mine ? "jullie" : "hen"}`, penalty: `strafschop voor ${value === team ? "jullie" : "hen"}`,
    wiki: `het Wikipedia-artikel ${ARTICLES[value] || "?"} viel op het veld`, joker: "de joker werd getrokken: Jaldabaoth verscheen",
  }[what];
  return text ? `- ${minute}': ${text}` : "";
}
export function question(facts) {
  const score = `jullie ${facts.mine}, zij ${facts.theirs}`, pens = facts.pens ? ` Penalty's: jullie ${facts.pens[0]}, zij ${facts.pens[1]}.` : "";
  const log = (Array.isArray(facts.log) ? facts.log : []).slice(-8).map((item) => told(item, facts.team)).filter(Boolean);
  return [
    facts.phase === "begin" ? "De wedstrijd begint net. Stel je dreigend voor."
      : facts.phase === "einde" ? `De wedstrijd is voorbij. ${facts.draw ? "Het is gelijk gebleven" : facts.won ? "Jullie hebben gewonnen" : "Jullie hebben verloren"}. Zeg je laatste woord. Laat talk_nl en talk_en leeg.`
      : `De wedstrijd is bezig, minuut ${facts.minute}.`,
    `Stand: ${score}.${pens}`,
    log.length ? `Wat er gebeurde, oudste eerst:\n${log.join("\n")}` : "",
    facts.said ? `Jij vroeg: "${facts.said[0]}" De speler koos: "${facts.said[1]}" Kom daar gerust op terug.` : "",
  ].filter(Boolean).join("\n");
}

// Gemini's text to a plan. The database checks every field again.
export function answer(text) {
  const from = text.indexOf("{"), to = text.lastIndexOf("}");
  if (from < 0 || to < from) return null;
  try {
    const plan = JSON.parse(text.slice(from, to + 1));
    if (!plan || typeof plan !== "object" || Array.isArray(plan)) return null;
    const { nl, en, talk_nl, talk_en, zone, risk, counter } = plan;
    return { nl: typeof nl === "string" ? nl : "", en: typeof en === "string" ? en : "", talk_nl, talk_en, zone, risk, counter };
  } catch { return null; }
}
