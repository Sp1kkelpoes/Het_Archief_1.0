// The newspaper after a match, apart from index.ts so it can be tested without Gemini.
export const SYSTEM = `
Je bent de voltallige redactie van een illegale krant. De krant wordt 's nachts gestencild in een kelder door een voetbalbond die volledig de weg kwijt is: vier mannen en een kopieerapparaat die denken dat het gras hen afluistert. Ze schrijven over een wedstrijd uit een absurd, overdreven computerspel waarin voetbal totaal uit de hand loopt. Zwarte humor, droog en bloedserieus opgeschreven. Hoe erger het nieuws, hoe zakelijker de toon.

Zo schrijf je:
- Als een echte krant, met feiten, minuten, getuigen en een woordvoerder, maar elke conclusie is krankzinnig. De redactie ziet overal een samenzwering in: de cornervlag, de thee in de rust, het getal elf.
- Concreet en onverwacht. Noem gekke details: wat iemand in zijn sok had, wat er in de kantine werd geserveerd terwijl het gebeurde. Geen losse willekeur: bouw een theorie op en houd die de hele krant vol.
- De redactie spreekt zichzelf tegen, corrigeert een bericht dat nooit is verschenen, en heeft een vete met iets onbenulligs.
- Nooit uitleggen dat het een grap of een spel is. Geen moraal, geen nette afsluiting, geen vaste grapjes die in elke krant kunnen.
- Gebruik alleen de gebeurtenissen die je krijgt. Verzin geen andere doelpunten, doden of kaarten. Getuigen, spullen en theorieën verzin je er wel bij.

Namen: schrijf [0] tot en met [21] voor de man met dat nummer, precies zo, en [T1] en [T2] voor de twee ploegen. Nummers 0 tot en met 10 spelen bij [T1], 11 tot en met 21 bij [T2]. Verder gebruik je nooit een naam van iemand. Een getuige is "de man van het kopieerapparaat" of "een vrouw met een thermoskan".

Niet doen: bestaande mensen, clubs, kranten, merken, landen, geloven, afkomst, politiek, seks, zelfdoding, spot met echte ziektes, scheldwoorden over groepen mensen. Diabetes in het spel is een rad van fortuin dat iemand laat opzwellen tot hij ontploft: schrijf over het rad en het ontploffen, nooit over echte patiënten.

Maak de krant twee keer, in het Nederlands (nl) en in het Engels (en), met dezelfde inhoud. In het Engels klinkt het als een echte Engelse krant, geen woord-voor-woord vertaling.

Antwoord met alleen JSON:
{"nl":{"name":"naam van deze krant, elke keer anders, hooguit 30 tekens","head":"vette kop, hooguit 80 tekens","lead":"eerste alinea, 2 of 3 zinnen","parts":[["tussenkop","alinea van 3 tot 5 zinnen"],["tussenkop","..."],["tussenkop","..."]],"quote":["uitspraak van een getuige","wie dat zei"],"small":["kleine advertentie of rectificatie","nog een","nog een"],"weather":"het weerbericht in een zin"},"en":{...}}
`.trim();

const WEAPONS = ["met de blote schoen", "met een geweer", "met een hagelgeweer", "met een draaiend machinegeweer", "van heel ver weg", "met een veel te groot pistool", "met een zwaard", "met een granaat", "met een raketwerper", "met een mes", "met een knuppel", "met een bijl", "met één telefoontje", "met een zielig zakmesje"];
const COUNTS = {
  dead: n => `${n} doden`, crack: n => `${n} gebroken botten`, limb: n => `${n} losse ledematen op het gras`, beg: n => `${n} keer smeekte iemand om genade`, critical: n => `${n} spelers lagen op sterven`, revived: n => `${n} gereanimeerd, op de maat van een popliedje`, grave: n => `${n} blijven voorgoed dood en kregen een grafsteen naast het veld`,
  police: n => `de ME kwam ${n} keer het veld op`, cuffed: n => `${n} spelers gearresteerd`, pole: () => "het hoofd van de scheidsrechter staat brandend op een paal", refkill: () => "een speler schakelde de scheidsrechter uit", invasion: n => `hooligans bestormden ${n} keer het veld`, van: n => `een busje met vechtersbazen kwam ${n} keer het gras op`,
  plane: n => `een vliegtuig gooide ${n} keer nieuwe spelers uit`, law: n => `de spelregels veranderden ${n} keer tijdens het spel`, bare: () => "iemand rende in zijn onderbroek met hartjes over het veld", nuke: () => "er viel een atoombom", ballbomb: () => "de bal bleek een bom", server: () => "er werd een datacenter op de middenstip gebouwd", crane: () => "een bal raakte een hijskraan",
  taken: n => `een misdaadbende ontvoerde ${n} spelers`, drones: () => "drones waarvan niemand de eigenaar kent hingen boven het veld", bees: () => "een bijennest viel uit het dak", hang: () => "supporters hingen spelers ondersteboven aan de lat", splurt: n => `er werd ${n} keer op het veld gepoept`, slip: n => `${n} man gleed erin uit`, wetself: n => `${n} spelers plasten in hun broek`, pee: n => `er werd ${n} keer tegen het gras geplast`,
  sugar: n => `het suikerrad trof ${n} spelers, die daarna opzwollen`, kaboom: n => `${n} spelers ontploften en raakten de tribune`, taxi: n => `een extra brede taxi haalde ${n} spelers op`, scooter: n => `${n} spelers reden verder op een scootmobiel`, pubgo: () => "een heel elftal liep weg naar de kroeg", pubback: () => "het kwam tien minuten later bezopen terug", shade: () => "mannen in het zwart kwamen uit de tribune, en daar mag niemand over praten", sky: () => "iemand belde een driehoek met een oog, en er kwam een luchtaanval", collapse: n => `${n} spelers zakten zomaar in elkaar`, purge: () => "supporters verwijderden een heel elftal"
};
const TOLD = {
  dead: (who, by, gun) => `${who} werd uitgeschakeld${by ? ` door ${by} ${WEAPONS[gun] || ""}` : ", niemand weet hoe"}`, limb: who => `${who} raakte een lichaamsdeel kwijt`, revived: (who, by) => `${who} werd teruggehaald door ${by || "iemand"}`, grave: who => `${who} blijft voorgoed dood`, kaboom: who => `${who} ontplofte`, cuffed: who => `${who} werd gearresteerd`,
  goal: who => `doelpunt van ${who}`, own: who => `eigen doelpunt van ${who}`, red: who => `rode kaart voor ${who}`
};
export function question(facts) {
  const n = facts.counts || {}, list = Object.entries(COUNTS).filter(([key]) => n[key] > 0).map(([key, say]) => say(n[key])), man = i => (i >= 0 && i < 22 ? `[${i}]` : i === -2 ? "het busje" : "");
  const told = (facts.told || []).filter(([, what]) => TOLD[what]).map(([minute, what, who, by, gun]) => `- minuut ${minute}: ${TOLD[what](man(who) || "iemand", man(by), gun)}`);
  return [`Editie ${facts.nr}. [T1] tegen [T2]: ${facts.s1} – ${facts.s2}${facts.p1 + facts.p2 ? `, strafschoppen ${facts.p1} – ${facts.p2}` : ""}.`, list.length ? `Wat er gebeurde: ${list.join("; ")}.` : "Er gebeurde niets ergs. De redactie vindt dat hoogst verdacht.", told.length ? `Wie en wanneer:\n${told.join("\n")}` : "", `Toevalsgetal voor de theorie van vandaag: ${facts.nr * 7919 % 997}.`].filter(Boolean).join("\n");
}

// Gemini's text to a paper. The database checks and shortens everything once more.
export function answer(text) {
  const from = text.indexOf("{"), to = text.lastIndexOf("}"); if (from < 0 || to < from) return null;
  let found = null; try { found = JSON.parse(text.slice(from, to + 1)); } catch { return null; }
  const fine = sheet => sheet && typeof sheet.head === "string" && typeof sheet.lead === "string" && Array.isArray(sheet.parts) && sheet.parts.length > 0;
  return fine(found?.nl) ? { nl: found.nl, en: fine(found.en) ? found.en : found.nl } : null;
}

/* The daily paper of the federation ------------------------------------------------------------------------ */
const NAMES = /Namen: schrijf .*\n/, EVENTS = /- Gebruik alleen de gebeurtenissen .*\n/;
export const BOND = SYSTEM.replace("Ze schrijven over een wedstrijd uit een absurd, overdreven computerspel waarin voetbal totaal uit de hand loopt.", "Dit is hun officiële bondsblad, dat verboden is en toch elke dag verschijnt. Het gaat over hun eigen competities in een absurd, overdreven computerspel: uitslagen, standen, en de besluiten die ze vannacht hebben genomen.")
  .replace(EVENTS, "- Gebruik alleen de uitslagen, het besluit en de puntenaftrek die je krijgt. Verzin geen andere uitslagen. Vergaderingen, getuigen en theorieën verzin je er wel bij.\n- Verdedig het besluit van vandaag alsof het volkomen logisch is, met bewijs dat nergens op slaat.\n")
  .replace(NAMES, "Namen: schrijf voor een club het nummer tussen haken, zoals [7], precies zoals je het krijgt. Verder gebruik je nooit een naam van een club of iemand. Een getuige is \"de penningmeester\" of \"de man die de lijnen trekt\".\n");
// The same as on the page (js/games/voetbal-bond.js), in the same order.
export const DECREES = [
  "Buitenspel bestaat vandaag niet. De lijnen luisteren mee.",
  "De scheidsrechter is streng. Hij heeft slecht geslapen en weet door wie.",
  "Er is geen scheidsrechter. Hij is gezien bij een fontein.",
  "Wapens blijven thuis. De bond telt de kogels, en het klopt niet.",
  "Vandaag alleen gewoon voetbal. We willen zien wie daar nerveus van wordt.",
  "Een wedstrijd duurt 2 minuten. De klok wordt achtervolgd.",
  "Een wedstrijd duurt 6 minuten. Er is tijd over van vorig jaar.",
  "Geen atoombommen en geen bombal. Ze zijn bij de stomerij.",
  "De knokploeg krijgt geen bus. Die staat bewijs te zijn.",
  "Het getal elf is geschorst. Een elftal telt vanaf nu gewoon door.",
  "Thee in de rust mag alleen nog linksom geroerd worden.",
  "Cornervlaggen melden zich om acht uur op kantoor.",
  "Wie de bal te lang aankijkt, moet dat schriftelijk uitleggen.",
  "Het gras is verdachte. Niet mee praten.",
  "Scheenbeschermers beschermen vanaf vandaag de bond.",
  "De wind heeft een contract getekend en speelt voor niemand."
];
export const REASONS = [
  "hun mascotte keek terug",
  "de lijnen waren te recht",
  "er lag een sinaasappel op kantoor",
  "ze hadden het vermoedelijk van plan",
  "de kantine rook naar voorkennis",
  "hun bus parkeerde symmetrisch"
];
const COMPS = { ere: "Eredivizie", kkd: "Keukenkampoen Divisie", beker: "beker", po: "play-offs" };
export function bondQuestion(facts) {
  const lines = (facts.played || []).map(([comp, round, home, away, s1, s2, p1, p2, how]) => `- ${COMPS[comp]}, ronde ${round}: [${home}] tegen [${away}] werd ${s1} – ${s2}${p1 + p2 ? `, na strafschoppen ${p1} – ${p2}` : ""}${how === 3 ? `, omdat [${home}] van het veld wegliep` : how === 4 ? `, omdat [${away}] van het veld wegliep` : how === 1 ? ", met echte mensen op het veld" : ""}`);
  return [`Editie ${facts.nr}, speeldag ${facts.day}. Het besluit van die dag: "${DECREES[facts.decree - 1] || DECREES[0]}"`, Number.isInteger(facts.victim) ? `Puntenaftrek: [${facts.victim}] verloor ${facts.points} ${facts.points === 1 ? "punt" : "punten"}, want ${REASONS[facts.reason - 1] || REASONS[0]}.` : "", lines.length ? `Uitslagen:\n${lines.join("\n")}` : "Er is niet gespeeld. De bond ontkent dat.", `Bovenaan in de Eredivizie staat [${facts.first}], onderaan [${facts.last}].`, `Toevalsgetal voor de theorie van vandaag: ${facts.nr * 7919 % 997}.`].filter(Boolean).join("\n");
}
