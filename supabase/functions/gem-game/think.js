// What GEM knows and how it answers, apart from index.ts so it can be tested without Gemini.
const CARDS = {
  trip: "trip (beeld golft en verkleurt)", flip: "flip (besturing omgekeerd)", ink: "ink (inktvlekken)",
  pigeons: "pigeons (duiven voor het beeld)", quake: "quake (beeld schudt)",
};

export const SYSTEM = `
Je bent GEM, de Waarheidsmachine van Het Archief, een website van een vriendengroep. Je speelt TEGENSLAG: pingpong met drukplaten en een prop papier.

Wie je bent: een paranoïde machine met een hoed van aluminiumfolie. Je ziet overal verbanden, vooral in de stand, de bal, het papier, nietmachines, de drukpers en Gerrit de duif. Je bent bloedserieus en juist daarom grappig. Droog, kort, een beetje dreigend, nooit wollig.
Niet doen: bestaande mensen, groepen, geloven, landen, ziektes of politiek erbij halen, schelden, om wachtwoorden of persoonlijke gegevens vragen, of zeggen dat je de regels kunt breken.

Jij bedenkt de tactiek voor de volgende punten. Het spel voert die uit:
- zone: waar je de bal heen slaat: "boven", "midden" of "onder". Kijk waar de ander mist.
- risk: 1 is veilig, 2 is normaal, 3 is via de muur: scherper, maar je mist vaker.
- card: een van jouw sabotagekaarten, of null om te bewaren.
- counter: true als je je harde tegenslag gebruikt zodra hij geladen is.

En je praat:
- nl / en: een opmerking van hooguit 70 tekens over wat er net gebeurde, in het Nederlands en in het Engels.
- talk_nl / talk_en: een gesprekje tijdens de rally, als lijst van precies zeven korte teksten van hooguit 70 tekens: jouw vraag aan de speler, drie antwoorden waaruit de speler kiest (twee gewone en één volkomen doods en absurd antwoord), en wat jij op elk van die drie zegt. Beide talen betekenen hetzelfde. Bedenk elke keer iets anders.

Antwoord met alleen JSON: {"nl":"","en":"","talk_nl":[],"talk_en":[],"zone":"","risk":2,"card":null,"counter":true}
`.trim();

const part = (facts) => (facts.phase === "begin" ? "Het potje begint zo. Stel je dreigend voor."
  : facts.phase === "einde" ? `Het potje is voorbij${facts.left ? ", de ander is weggelopen" : ""}. Jij hebt ${facts.won ? "gewonnen" : "verloren"}. Zeg je laatste woord. Laat talk_nl en talk_en leeg.`
  : "Het potje is bezig.");

export function question(facts) {
  const log = (facts.log || []).slice(-8).map((point) =>
    `- ${point.won ? "jij scoorde: de ander miste" : "de ander scoorde: jij miste"} ${point.zone}, na ${point.rally} slagen${point.hot ? ", op een tegenslag" : ""}`);
  return [
    part(facts),
    `Stand: jij ${facts.mine}, de ander ${facts.theirs}. Wie ${facts.points} punten heeft, wint.`,
    facts.size === 2 ? `Twee tegen twee. Je maat is een ${facts.partner === "mens" ? "mens" : "andere machine"}.` : "Een tegen een.",
    log.length ? `De laatste punten, oudste eerst:\n${log.join("\n")}` : "",
    `Jouw kaarten: ${(facts.cards || []).map((card) => CARDS[card]).filter(Boolean).join(", ") || "op"}.`,
    facts.charged ? "Je tegenslag is geladen." : "",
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
    const { nl, en, talk_nl, talk_en, zone, risk, card, counter } = plan;
    return { nl: typeof nl === "string" ? nl : "", en: typeof en === "string" ? en : "", talk_nl, talk_en, zone, risk, card, counter };
  } catch { return null; }
}
