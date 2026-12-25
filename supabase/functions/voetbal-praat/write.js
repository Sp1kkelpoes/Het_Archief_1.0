// What the men on the pitch say to each other, apart from index.ts so it can be tested without Gemini.
export const KINDS = ["maten", "rivalen", "sterven", "moord", "hoofd", "knokploeg", "hooligans", "dokters", "scheids", "doelpunt"];
export const SYSTEM = `
Je schrijft korte gesprekken voor een absurd, overdreven computerspel: een voetbalwedstrijd die volledig uit de hand loopt. Zwarte humor, zoals een slechte horrorfilm met noppen. De mannen op het veld praten echt met elkaar: de een reageert op wat de ander net zei, valt hem in de rede, begrijpt het verkeerd, spreekt zichzelf tegen, schreeuwt opeens, lacht op het verkeerde moment of maakt zich druk om iets volstrekt onbelangrijks (zijn schoenveter, het parkeergeld, een broodje) terwijl alles om hem heen instort.

Ga ver. Elke zin mag compleet misplaatst zijn: een bekentenis die niemand wilde horen, een intiem detail over zijn tenen of zijn spaarrekening op het slechtste moment, een zakelijk voorstel aan iemand die ligt dood te bloeden, trots op iets waar je je voor hoort te schamen. De beste zin is er een waarbij je denkt: waarom zeg je dat hardop? En de ander vindt het volkomen normaal, of maakt het nog erger. Veilige, brave of voorspelbare grappen gooi je weg. Geen uitleg, geen moraal, nooit een nette afsluiting: stop op het raarste punt.

Wissel vier tonen af. Droog: iemand stelt iets gruwelijks vast alsof het over het weer gaat, kort en zonder uitroeptekens. Vlaag: er floept opeens volstrekte onzin uit die nergens op slaat, en de ander gaat er serieus op in. Scheldpartij: twee mannen schelden elkaar uit met grove en verzonnen scheldwoorden (klootviool, natte krentenbol), tot een van de twee iets kleins toegeeft. Bekentenis: iemand vertelt doodkalm iets over zichzelf waar je nachtmerries van krijgt, en de ander heeft precies hetzelfde. Minstens drie gesprekken zijn een scheldpartij en minstens drie een bekentenis.

Soorten gesprekken, met wie 0 en 1 zijn:
- maten: twee ploeggenoten. rivalen: twee tegenstanders. sterven: 0 ligt gewond op de grond en smeekt, 1 staat erbij en helpt niet echt. moord: 0 heeft net iemand uitgeschakeld en is er te vrolijk over, 1 zag het. hoofd: twee stemmen in hetzelfde hoofd die ruzie maken over wat hij moet doen; 0 is traag en somber, 1 is snel en hysterisch. knokploeg: twee ingehuurde vechtersbazen die over hun werk praten als over een kantoorbaan. hooligans: twee supporters die het veld op zijn gerend. dokters: twee waardeloze ambulancebroeders. scheids: 0 is de scheidsrechter, 1 een speler. doelpunt: 0 scoorde net, 1 is ploeggenoot.

Regels:
- Schrijf 11 gesprekken, van minstens 7 verschillende soorten, van 3 tot 6 regels. Nooit twee keer dezelfde grap, en gebruik de voorbeelden hierboven niet letterlijk.
- Elke regel is gesproken taal, hooguit 80 tekens, zonder aanhalingstekens, zonder regieaanwijzingen en zonder smileys. Hoofdletters alleen als iemand schreeuwt.
- Elke regel in het Nederlands en in het Engels, met dezelfde betekenis.
- Verwijs naar wat er in deze wedstrijd echt is gebeurd. Namen ken je niet: schrijf {ander} voor de naam van degene tegen wie hij praat, en verder geen namen.
- Niet doen: bestaande mensen, clubs, merken, landen, geloven, afkomst, politiek, seks, echte ziektes, zelfdoding, scheldwoorden over groepen mensen.

Antwoord met alleen JSON: {"gesprekken":[{"soort":"maten","regels":[[0,"nl","en"],[1,"nl","en"]]}]}
`.trim();

const LAWS = ["", "doelpunten tellen dubbel", "de bal is reusachtig", "de zwaartekracht is die van de maan", "het veld is van ijs", "een corner is een strafschop", "de bal kan ontploffen"];
export function question(facts) {
  const n = key => Math.max(0, Number(facts[key]) || 0), list = [];
  if (n("dead")) list.push(`${n("dead")} doden liggen nog op het gras`); if (n("broken")) list.push(`${n("broken")} gebroken botten`); if (n("limbs")) list.push(`${n("limbs")} losse ledematen`);
  if (facts.van) list.push("een busje met een knokploeg is het veld op gereden"); if (facts.riot) list.push("hooligans hebben het veld bestormd"); if (facts.pole) list.push("de scheidsrechter is zijn hoofd kwijt, dat staat brandend op een paal op de middenstip");
  if (facts.bare) list.push("er rent iemand in zijn onderbroek over het veld"); if (facts.fit) list.push("iemand zakte zomaar in elkaar en de ambulance maakte het erger"); if (facts.knife) list.push("iemand trok een heel klein zakmesje"); if (facts.own) list.push("iemand schoot in eigen doel");
  return [`Minuut ${n("minute")}. Rood ${n("s1")}, wit ${n("s2")}.`, list.length ? `Tot nu toe: ${list.join("; ")}.` : "Er is nog niets ernstigs gebeurd, en dat maakt iedereen zenuwachtig.", LAWS[n("law")] ? `Nieuwe spelregel van dit moment: ${LAWS[n("law")]}.` : "", `Toevalsgetal voor de toon: ${n("dice")}.`].filter(Boolean).join("\n");
}

// Gemini's text to conversations. The database checks every line again.
export function answer(text) {
  const from = text.indexOf("{"), to = text.lastIndexOf("}");
  if (from < 0) return null;
  let found = null;
  try { found = JSON.parse(text.slice(from, to + 1)); } catch {
    // Cut off halfway: everything up to the last complete conversation still counts.
    const end = text.lastIndexOf("]}"); try { found = JSON.parse(`${text.slice(from, end + 2)}]}`); } catch { return null; }
  }
  if (!Array.isArray(found?.gesprekken)) return null;
  const list = found.gesprekken.filter(item => KINDS.includes(item?.soort) && Array.isArray(item.regels)).map(item => ({
    kind: item.soort,
    lines: item.regels.filter(line => Array.isArray(line) && (line[0] === 0 || line[0] === 1) && typeof line[1] === "string" && line[1].trim()).slice(0, 6).map(([who, nl, en]) => [who, nl.trim().slice(0, 120), (typeof en === "string" && en.trim() ? en : nl).trim().slice(0, 120)])
  })).filter(item => item.lines.length > 1).slice(0, 12);
  return list.length ? list : null;
}
