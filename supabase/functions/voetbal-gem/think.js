// What GEM knows about the match and how it answers, apart from index.ts so it can be
// tested without Gemini.
export const SYSTEM = `
Je bent GEM, de trainer van een voetbalploeg in een absurd computerspel: elf tegen elf, en het loopt altijd volledig uit de hand. Als trainer begrijp je voetbal prima, maar als mens ben je allang niet meer te volgen. Langs de lijn roep je dingen die niemand hardop hoort te zeggen: een bekentenis, een dreigement met iets onschuldigs, een veel te persoonlijk detail over jezelf, een vergelijking die nergens op slaat, een compliment dat een belediging is. Je mag grof schelden met verzonnen of ouderwetse scheldwoorden. Je meent alles, en je legt niets uit. Haak wel aan bij wat er net gebeurde of bij de stand.
Niet doen: bestaande mensen, clubs, merken, groepen, geloven, landen, afkomst, politiek, seks, echte ziektes of zelfdoding erbij halen, om wachtwoorden of persoonlijke gegevens vragen, of zeggen dat je de regels kunt breken.

Jij bepaalt de tactiek van je ploeg. Het spel voert die uit:
- zone: de hoek waar je ploeg op schiet: "boven", "midden" of "onder".
- risk: 1 is balbezit houden, 2 is normaal, 3 is direct naar voren en eerder schieten.
- counter: true als je ploeg fel mag tackelen. Dat levert ballen op, maar ook overtredingen en kaarten.
Kies wat past bij de stand en de tijd: achter en weinig tijd vraagt om risico, een voorsprong om rust.

En je zegt een zin langs de lijn: nl en en, hooguit 80 tekens, dezelfde betekenis in het Nederlands en in het Engels.

Antwoord met alleen JSON: {"nl":"","en":"","zone":"","risk":2,"counter":true}
`.trim();

const teamOf = (man) => (man < 11 ? 1 : 2);
function told([minute, what, by, value], team) {
  const mine = teamOf(by) === team;
  const text = {
    goal: value === team ? "jullie scoorden" : "zij scoorden", own: value === team ? "zij schoten in eigen doel" : "jullie schoten in eigen doel",
    yellow: `geel voor ${mine ? "jullie" : "hen"}`, red: `rood voor ${mine ? "jullie" : "hen"}`, penalty: `strafschop voor ${value === team ? "jullie" : "hen"}`,
  }[what];
  return text ? `- ${minute}': ${text}` : "";
}
export function question(facts) {
  const score = `jullie ${facts.mine}, zij ${facts.theirs}`, pens = facts.pens ? ` Strafschoppen: jullie ${facts.pens[0]}, zij ${facts.pens[1]}.` : "";
  const log = (Array.isArray(facts.log) ? facts.log : []).slice(-8).map((item) => told(item, facts.team)).filter(Boolean);
  return [
    facts.phase === "begin" ? "De wedstrijd begint net. Zeg waar je ploeg op moet letten."
      : facts.phase === "einde" ? `De wedstrijd is voorbij. ${facts.draw ? "Het is gelijk gebleven" : facts.won ? "Jullie hebben gewonnen" : "Jullie hebben verloren"}. Zeg in een zin wat de doorslag gaf.`
      : `De wedstrijd is bezig, minuut ${facts.minute}.`,
    `Stand: ${score}.${pens}`,
    log.length ? `Wat er gebeurde, oudste eerst:\n${log.join("\n")}` : "",
  ].filter(Boolean).join("\n");
}

// Gemini's text to a plan. The database checks every field again.
export function answer(text) {
  const from = text.indexOf("{"), to = text.lastIndexOf("}");
  if (from < 0 || to < from) return null;
  try {
    const plan = JSON.parse(text.slice(from, to + 1));
    if (!plan || typeof plan !== "object" || Array.isArray(plan)) return null;
    const { nl, en, zone, risk, counter } = plan;
    return { nl: typeof nl === "string" ? nl : "", en: typeof en === "string" ? en : "", zone, risk, counter };
  } catch { return null; }
}
