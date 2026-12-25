// Everything in a match that has nothing to do with football any more: what it is called on the
// screen, what it sounds like, and what somebody shouts about it. What happens is up to the engine.
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const t = (nl, en) => (english() ? en : nl);

// What the switches in the dressing room are called. off: not there in a normal match.
export const ODD = [
  ["bus", "Knokploegbus", 1], ["riot", "Rellen"], ["laws", "Onzinregels", 1], ["fits", "Instortingen"], ["front", "Terreurgroep", 1], ["shade", "Schaduwagenten", 1], ["drop", "Vliegtuig met wissels", 1],
  ["guns", "Wapens", 1], ["sky", "Luchtaanval", 1], ["brawl", "Knokpartijen"], ["snap", "Doorgedraaide spelers"], ["streak", "Streakers"], ["cartel", "Kartel"], ["asthma", "Astma"], ["runs", "Diarree"],
  ["nuke", "Kernoorlog"], ["bomb", "Ontploffende bal"], ["drones", "Drones"], ["pack", "Meute"], ["data", "Datacenter"], ["bees", "Bijen en hoornaars"], ["stars", "Pepsi en Macdonaldo"], ["hang", "Ophangen"], ["booze", "Drank en drugs"], ["pub", "Kroegronde"], ["forever", "Dood is dood"], ["police", "ME"], ["sugar", "Suikerrad"]
];
export const STARS = { 10: "Lionel Pepsi", 21: "Christiano Macdonaldo" };
const ORGANS = [["zijn hart", "his heart"], ["zijn longen", "his lungs"], ["zijn lever", "his liver"], ["zijn darmen", "his guts"]];

// How a row works: what you hear, who says something, and a line or a banner. {a} is by, {b} is value.
// d: only within that many metres. you: what it says when it happens to yourself.
const TABLE = {
  cartel: { hear: ["horn", "skid", "riot"], roar: 1, log: 1, title: ["Het kartel", "The cartel"], more: ["Een pick-up zonder kenteken. Ze komen voor {a}.", "A pick-up without plates. They are here for {a}."] },
  taken: { hear: ["skid", "ooh"], log: 1, title: ["{a} is ontvoerd", "{a} has been kidnapped"], more: ["Hij komt terug. In delen.", "He will be back. In parts."] },
  escaped: { hear: ["crowd"], line: ["{a} is het kartel ontsnapt!", "{a} got away from the cartel!"], say: "saved" },
  return: { hear: ["horn", "skid"], line: ["De pick-up is terug", "The pick-up is back"] },
  dumped: { hear: ["thud", "rip"], log: 1, title: ["{a} is terug", "{a} is back"], more: ["Er ontbreekt wel het een en ander.", "A few things are missing, though."], say: "pain" },
  asthma: { hear: ["choke"], line: ["{a} heeft een astma-aanval", "{a} is having an asthma attack"], you: ["Astma-aanval! Ram op {jump}.", "Asthma attack! Mash {jump}."], say: "wheeze", d: 40 },
  puff: { hear: ["spray"], d: 14 },
  breathe: { hear: ["gasp"], you: ["Je krijgt weer lucht", "You can breathe again"], d: 20 },
  choked: { hear: ["choke", "thud"], line: ["{a} kreeg geen lucht meer", "{a} ran out of air"], log: 1 },
  belly: { hear: ["groan"], line: ["{a} grijpt naar zijn buik", "{a} clutches his belly"], you: ["Je buik rommelt. Dit gaat fout.", "Your stomach rumbles. This will not end well."], say: "belly", d: 40 },
  splurt: { hear: ["squirt"], line: ["{a} haalt de wc niet", "{a} does not make it to the toilet"], log: 1, d: 60 },
  relief: { line: ["{a} is opgelucht. Letterlijk.", "{a} is relieved. Literally."], you: ["Dat lucht op", "What a relief"], d: 40 },
  slip: { hear: ["skid", "splat"], line: ["{a} glijdt uit. Niet over een bananenschil.", "{a} slips. Not on a banana skin."], d: 40, log: 1 },
  medics: { hear: ["siren"], line: ["Spoedartsen rennen het veld op", "Emergency doctors run onto the pitch"] },
  sirens: { hear: ["airraid"], roar: 1, title: ["Luchtalarm", "Air raid sirens"], more: ["Dit is geen oefening. Of wel. Nee.", "This is not a drill. Or is it. No."], log: 1 },
  nuke: { hear: ["nuke"], roar: 1, splash: 5, title: ["Kernoorlog", "Nuclear war"], more: ["Iemand heeft op de knop geleund. De wedstrijd gaat door.", "Somebody leaned on the button. The match goes on."], log: 1 },
  ballbomb: { hear: ["nuke", "rip"], roar: 1, splash: 9, title: ["De bal was een bom", "The ball was a bomb"], more: ["Het stadion is weg. Jij ligt in een krater vol organen.", "The stadium is gone. You are in a crater full of organs."], log: 1 },
  goeson: { hear: ["whistle"], title: ["Nieuwe bal", "New ball"], more: ["De wedstrijd gaat gewoon verder", "The match simply goes on"] },
  drones: { hear: ["whistle", "drone"], title: ["Onbekende drones", "Unknown drones"], more: ["De wedstrijd ligt stil voor de veiligheid. Niemand is veilig.", "Play is stopped for safety reasons. Nobody is safe."], log: 1 },
  clearsky: { hear: ["whistle"], line: ["De lucht is weer leeg. We gaan verder.", "The sky is clear again. Play on."] },
  pack: { hear: ["riot"], roar: 1, title: ["De meute", "The pack"], more: ["Heel {team} gaat op {a} af", "All of {team} is after {a}"], you: ["Ze komen allemaal voor jou. Rennen!", "They are all coming for you. Run!"], log: 1 },
  organ: { hear: ["rip", "splat"], d: 40, line: ["{a} trekt er {organ} uit", "{a} pulls out {organ}"] },
  feast: { hear: ["rip", "burstOpen", "ooh"], title: ["{a} eet een hart", "{a} eats a heart"], more: ["Het was van {b}", "It belonged to {b}"], log: 1 },
  spared: { hear: ["crowd"], line: ["De meute is het zat", "The pack has had enough"] },
  cranes: { hear: ["monitor", "horn"], title: ["Bouwproject", "Construction work"], more: ["Vier kranen bouwen hier een datacenter. Schiet de bal hoog in een cabine om er een uit te schakelen.", "Four cranes are building a data centre here. Kick the ball high into a cab to stop one."], log: 1 },
  crane: { hear: ["clang", "scream", "crowd"], roar: 1, title: ["Kraan uit", "Crane down"], more: ["{a} schiet de machinist uit zijn cabine", "{a} knocks the operator out of his cab"], log: 1 },
  cranesoff: { hear: ["crowd"], line: ["De bouw ligt stil. Gewoon gras.", "Construction has stopped. Just grass."] },
  server: { hear: ["lawUp", "zap"], roar: 1, title: ["Antropisch Datacenter", "Antropisch Data Centre"], more: ["Het veld is weg. Alle spelers zijn nu robots.", "The pitch is gone. Every player is a robot now."], log: 1 },
  bees: { hear: ["buzz"], title: null, log: 1 },
  sting: { hear: ["buzz"], line: ["{a} rolt gillend over het gras", "{a} rolls over the grass, screaming"], you: ["Je bent gestoken! AU! AU! AU!", "You got stung! OW! OW! OW!"], say: "sting", d: 34, splashYou: 1 },
  allergy: { hear: ["choke"], line: ["{a} is allergisch. Heel erg allergisch.", "{a} is allergic. Very allergic."], say: "foam", log: 1 },
  ascend: { hear: ["choir"], roar: .9, title: ["Licht uit de wolken", "Light from the clouds"], more: ["Iemand komt {a} persoonlijk ophalen", "Somebody comes to collect {a} in person"], log: 1 },
  heaven: { hear: ["choir"], line: ["{a} vliegt weg. Tot ziens.", "{a} flies off. Goodbye."] },
  hang: { hear: ["riot", "scream"], title: ["Aan de lat", "Off the crossbar"], more: ["{b} hangt {a} op zijn kop aan het doel", "{b} hangs {a} upside down from the goal"], you: ["Je hangt op je kop. Ram op {jump}!", "You are hanging upside down. Mash {jump}!"], log: 1 },
  untied: { hear: ["thud"], line: ["{a} is losgekomen", "{a} got loose"] },
  plop: { hear: ["squirt"], line: ["{a} poept op het veld", "{a} does a poo on the pitch"], d: 40, log: "splurt" },
  puke: { hear: ["retch", "splat"], line: ["{a} kotst alles eruit", "{a} throws up everything"], d: 40, log: 1 },
  gross: { say: "gross", d: 26 },
  stash: { hear: ["dry"] },
  drink: { hear: ["gulp"], d: 20 },
  smoke: { hear: ["fuse"], d: 20 },
  stumble: { hear: ["thud"], line: ["{a} struikelt over niets", "{a} trips over nothing"], d: 24 },
  giggle: { hear: ["laugh"], say: "stoned", d: 22 },
  reset: { hear: ["lawUp"], you: ["Je bent weer als nieuw", "Good as new"], d: 20 },
  argue: { say: "argue", d: 40 },
  refkill: { hear: ["scream", "rip"], roar: 1, title: ["De scheids heeft er genoeg van", "The ref has had enough"], more: ["{a} vermoordt de scheidsrechter. Er zijn geen kaarten meer.", "{a} murders the referee. No more cards."], log: 1 },
  purge: { hear: ["whistle", "riot"], roar: 1, title: ["Wedstrijd stilgelegd", "Match suspended"], more: ["De hooligans willen heel {team2} op een stok", "The hooligans want all of {team2} on sticks"], log: 1 },
  spike: { hear: ["rip", "ooh"], line: ["Weer een hoofd op een stok", "Another head on a stick"], log: 1 },
  resume: { hear: ["whistle", "crowd"], title: ["We gaan verder", "Play on"], more: ["De golfkarretjes brengen nieuwe spelers", "The golf carts bring new players"] },
  cart: { hear: ["horn"], line: ["Een golfkarretje met verse spelers", "A golf cart with fresh players"], log: 1 },
  sub: { say: "drop", d: 40 },
  critical: { hear: ["heart"], line: ["{a} gaat dood. Reanimeren, anders blijft hij weg.", "{a} is dying. Bring him round, or he stays gone."], log: 1 },
  duty: { hear: ["siren"], line: ["{a} moet {b} reanimeren", "{a} has to bring {b} round"], you: ["Jij moet {b} reanimeren", "You have to bring {b} round"] },
  pump: { hear: ["heart"], d: 14 }, offbeat: { hear: ["crack"], d: 14 },
  revived: { hear: ["crowd"], roar: 1, title: ["{a} leeft weer", "{a} lives again"], more: ["Gered door {b}, precies op de maat", "Saved by {b}, right on the beat"], say: "saved", log: 1 },
  grave: { hear: ["choir"], line: ["{a} is dood en blijft dood", "{a} is dead and stays dead"], you: ["Je bent echt dood. Je speelt verder als een ander.", "You are really dead. You go on as somebody else."], log: 1 },
  police: { hear: ["siren", "riot"], roar: 1, title: ["De ME", "Riot police"], more: ["{n} daders op de lijst. Ze nemen iedereen mee.", "{n} offenders on the list. They are taking everybody."], log: 1 },
  baton: { hear: ["boot"], d: 30 },
  cuffed: { hear: ["clang"], line: ["{a} is aangehouden", "{a} has been arrested"], you: ["Aangehouden. Je speelt verder als een ander.", "Arrested. You go on as somebody else."], log: 1 },
  caught: { hear: ["whistle"], title: ["Massa-arrestatie", "Mass arrest"], more: ["{n} spelers zitten vast. De ME gaat weer.", "{n} players are locked up. The riot police leave."] },
  freed: { line: ["{a} is weer vrij. De cel was vol.", "{a} is free again. The cell was full."] },
  pubgo: { hear: ["crowd", "laugh"], title: ["Naar de kroeg", "Off to the pub"], more: ["Heel {team} loopt weg. Tot over tien minuten.", "All of {team} walks off. Back in ten minutes."], log: 1 },
  pubback: { hear: ["crowd", "laugh"], roar: 1, title: ["Terug uit de kroeg", "Back from the pub"], more: ["{team} staat er weer. Bezopen, allemaal.", "{team} is back. Drunk, all of them."] },
  bladder: { you: ["Je moet heel nodig. {pee} is plassen.", "You really have to go. {pee} to pee."], d: 0 },
  wetself: { hear: ["spray"], line: ["{a} plast in zijn broek", "{a} wets his pants"], you: ["Te laat. Je broek is nat.", "Too late. Your pants are wet."], d: 40, log: 1 },
  pee: { hear: ["spray"], line: ["{a} plast op het veld", "{a} pees on the pitch"], d: 30, log: 1 },
  nopee: { you: ["Je hoeft niet", "You do not need to go"], d: 0 },
  sugar: { hear: ["monitor", "ooh"], title: ["{a} heeft diabetes", "{a} has diabetes"], more: ["Hij wordt dikker en dikker, tot hij knalt", "He gets bigger and bigger, until he blows"], log: 1 },
  insulin: { hear: ["spray"], you: ["Prik gezet. Nog {n} over.", "Shot taken. {n} left."], d: 10 },
  creak: { hear: ["crack"], line: ["De knie van {a} houdt het niet", "{a}’s knee gives in"], you: ["Je knie houdt je niet meer", "Your knee cannot carry you"], d: 26 },
  hypo: { hear: ["thud"], line: ["{a} valt flauw: te weinig suiker", "{a} faints: not enough sugar"], you: ["Te weinig suiker. Je valt flauw.", "Not enough sugar. You faint."], d: 40 },
  rollup: { hear: ["thud"], line: ["{a} is rond genoeg om te rollen", "{a} is round enough to roll"], you: ["Lopen gaat niet meer. Rollen wel.", "Walking is over. Rolling works."] },
  strike: { hear: ["clang", "crowd"], line: ["Strike! {b} ligt om.", "Strike! {b} is down."], d: 40 },
  kaboom: { hear: ["nuke", "burstOpen", "splat"], roar: 1, splash: 10, title: ["{a} is ontploft", "{a} has exploded"], more: ["Alles wat erin zat ligt op het veld. En op de tribune.", "Everything inside is on the pitch. And on the stands."], log: 1 },
  taxi: { hear: ["horn"], line: ["De XXL-taxi haalt {a} op", "The XXL taxi picks up {a}"], log: 1 },
  taxino: { you: ["De taxi komt pas als je te dik bent om te lopen", "The taxi only comes when you are too big to walk"], d: 0 },
  scooter: { hear: ["horn", "crowd"], line: ["{a} is terug, op een scootmobiel", "{a} is back, on a mobility scooter"], log: 1 },
  pill: { hear: ["gulp"], you: ["Alles golft", "Everything is wavy"], d: 12 },
  powder: { hear: ["gasp"], you: ["Je bent snel. Je bent zo snel.", "You are fast. You are so fast."], d: 12 },
  comedown: { hear: ["groan"], you: ["Uitgewerkt. Je benen ook.", "It wore off. So did your legs."], d: 20 },
  streaker: { hear: ["crowd", "laugh"], roar: 1, title: ["Streaker", "Streaker"], more: ["Iemand rent in onderbroek het veld op", "Somebody runs onto the pitch in his pants"], log: "bare" }
};

// tools: play(name, options), say(who, kind), line(text), banner(item), log(kind), roar(value), splash(n), name(who), key(action), teams
export function createOddities({ play, say, line, banner, log, roar, splash, name, key, team }) {
  return function odd(type, by, value, { d, me, g }) {
    const row = TABLE[type]; if (!row) return false;
    const mine = by === me && by >= 0, close = !row.d || d < row.d || mine, power = Math.max(.15, 1 - d / 50);
    const fill = pair => pair && t(...pair).replace("{a}", by === -1 ? t("Iemand", "Somebody") : name(by)).replace("{b}", () => name(value)).replace("{jump}", () => key("jump")).replace("{pee}", () => key("pee")).replace("{n}", value).replace("{team2}", () => team(value)).replace("{team}", () => team(value)).replace("{organ}", () => t(...ORGANS[value % 10 % ORGANS.length]));
    const up = text => text && text.charAt(0).toUpperCase() + text.slice(1);
    if (row.log) log(row.log === 1 ? type : row.log);
    if (!close) return true;
    row.hear?.forEach(sound => play(sound, { power }));
    if (row.roar) roar(row.roar);
    if (row.splash) splash(row.splash); if (mine && row.splashYou) splash(row.splashYou);
    if (type === "bees") { banner({ title: value ? t("Hoornaars", "Hornets") : t("Bijen", "Bees"), more: value ? t("Het hele nest is wakker, en boos", "The whole nest is awake, and angry") : t("Een bijenkorf is opengebroken. Wegwezen.", "A beehive broke open. Get out of there."), kind: "arms", long: true }); return true; }
    if (type === "stash") { if (mine) line(value === 16 ? t(`Flesje. ${key("use")} is drinken.`, `A bottle. ${key("use")} to drink.`) : t(`Een joint. ${key("use")} is roken.`, `A joint. ${key("use")} to smoke.`)); return true; }
    if (type === "drink" || type === "smoke") { if (mine) line(type === "drink" ? value > 2 ? t("Je ziet drie ballen. Kies er een.", "You can see three balls. Pick one.") : t("Proost", "Cheers") : t("Alles is ineens heel interessant", "Everything is suddenly very interesting")); return true; }
    if (type === "pubno") { if (mine) { play("dry"); line(value ? t(`De kroeg is over ${value} seconden weer open`, `The pub opens again in ${value} seconds`) : t("De kroeg is nu dicht", "The pub is closed now")); } return true; }
    if (type === "empty") { if (mine) { play("dry"); line(t("Je zakken zijn leeg", "Your pockets are empty")); } return true; }
    if (type === "patience") { if (mine) { play("dry"); line(t(`Over ${value} seconden kan het weer`, `You can do that again in ${value} seconds`)); } return true; }
    if (mine && row.you) line(up(fill(row.you)), 3200);
    if (row.title) banner({ title: up(fill(row.title)), more: up(fill(row.more)), kind: "arms", long: true });
    else if (row.line && !(mine && row.you)) line(up(fill(row.line)), 2400);
    if (row.say) say(by, row.say);
    return true;
  };
}
TABLE.empty = {}; TABLE.patience = {}; TABLE.pubno = {};
