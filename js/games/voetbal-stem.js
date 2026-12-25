// Everybody on the pitch talks: to each other, to you, and to whoever else is in his head. The
// sentences are put together on the spot and spoken by the browser itself (speechSynthesis), so
// nothing is sent anywhere. Without a voice on this device the text over the heads stays.
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const any = list => list[Math.floor(Math.random() * list.length)];
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });

/* Sentences ------------------------------------------------------------------------------------- */
// {word} is replaced by something from WORDS, or by a name that came along.
const WORDS = {
  nl: {
    part: ["knie", "schedel", "ribben", "milt", "onderkaak", "scheenbeen", "darmen", "linkerlong", "sleutelbeen", "heup"], kin: ["mijn moeder", "mijn hamster", "mijn accountant", "mijn oude gymleraar", "mijn buurman Gerrit", "mijn tandarts"], thing: ["een friteuse", "een natte krant", "een parkeerkaartje", "een zak grind", "een kapotte koelkast", "drie kilo gehakt", "een clubsjaal"],
    odd: ["de cornervlag", "de middenstip", "de bal", "het gras", "de lat", "vak 12", "de reservebank"], act: ["bijt hem", "geef hem een knuffel", "trap erop", "ren weg", "vraag naar zijn verzekering", "zing het volkslied", "ga even liggen", "tel tot zeven"], soft: ["Rustig ademen", "Denk aan de zee", "Je doet het goed", "Drink genoeg water", "Vergeef hem"], sum: ["zeven", "negen", "vier", "elf", "drieëntwintig"],
    au: ["AU!", "AAH!", "Mijn {part}!", "Auauau!", "DAT DEED PIJN!", "Kijk! KIJK DAN!"], who2: ["de deep state", "de vogels", "de gemeente", "de grasmaffia", "het weerbericht", "de hagedismensen", "de belastingdienst", "de grensrechters", "het koelkastlampje", "de maan", "Big Cornervlag", "de mollen", "de wifi", "de duiven", "het ministerie van Knieën"],
    lie: ["De aarde is plat, en dit veld hangt er scheef aan!", "Vogels bestaan niet! Het zijn camera's!", "De maanlanding is HIER opgenomen! Achter het doel!", "Er zit een chip in het gras!", "Mijn {part} wist te veel!", "Die strepen in de lucht zijn van het shampoomerk!", "Australië is verzonnen!", "Atlantis ligt onder de middenstip!", "Finland is een hologram!", "Dinosaurussen fluiten deze competitie!", "De bal zendt signalen uit!", "De piramides waren eerst tribunes!", "Winter is een verzinsel van de sjaalindustrie!", "De tijd is {sum} minuten teruggezet!", "Er zijn maar {sum} echte mensen! De rest is karton!", "De binnenkant van de aarde is ook een stadion!", "Slaap is uitgevonden door matrassen!", "Alle klokken zijn van één man!"]
  },
  en: {
    part: ["knee", "skull", "ribs", "spleen", "jaw", "shin", "guts", "left lung", "collarbone", "hip"], kin: ["my mother", "my hamster", "my accountant", "my old PE teacher", "my neighbour Gerrit", "my dentist"], thing: ["a deep fryer", "a wet newspaper", "a parking ticket", "a bag of gravel", "a broken fridge", "three kilos of mince", "a club scarf"],
    odd: ["the corner flag", "the centre spot", "the ball", "the grass", "the crossbar", "block 12", "the bench"], act: ["bite him", "give him a hug", "step on it", "run away", "ask about his insurance", "sing the anthem", "have a lie down", "count to seven"], soft: ["Breathe slowly", "Think of the sea", "You are doing fine", "Drink enough water", "Forgive him"], sum: ["seven", "nine", "four", "eleven", "twenty-three"],
    au: ["OW!", "AAH!", "My {part}!", "Owowow!", "THAT HURT!", "Look! JUST LOOK!"], who2: ["the deep state", "the birds", "the council", "the grass mafia", "the weather forecast", "the lizard people", "the tax office", "the linesmen", "the little light in the fridge", "the moon", "Big Corner Flag", "the moles", "the wifi", "the pigeons", "the Ministry of Knees"],
    lie: ["The earth is flat, and this pitch is hanging off it!", "Birds aren't real! They're cameras!", "They filmed the moon landing HERE! Behind the goal!", "There's a chip in the grass!", "My {part} knew too much!", "Those lines in the sky are shampoo!", "Australia is made up!", "Atlantis is under the centre spot!", "Finland is a hologram!", "Dinosaurs referee this league!", "The ball is sending signals!", "The pyramids used to be stands!", "Winter was invented by the scarf industry!", "Time was put back {sum} minutes!", "There are only {sum} real people! The rest is cardboard!", "The inside of the earth is a stadium too!", "Sleep was invented by mattresses!", "One man owns all the clocks!"]
  }
};
const LINES = {
  beg: { nl: ["Nee! Alsjeblieft! Niet mijn {part}!", "Genade, {who}, genade!", "Ik heb kinderen! Drie! Nou ja, een konijn!", "Bel {kin}! Zeg dat ik {kin} ook miste!", "Ik voel mijn {part} niet meer…", "Maak het af. Nee, wacht, toch niet!", "Ik geef je de bal! Neem de bal!", "Mama… het is zo koud op de zestien…", "Stop het terug! Stop mijn {part} terug!", "Ik wil niet dood in een uitshirt…", "Wissel! Trainer! WISSEL!"], en: ["No! Please! Not my {part}!", "Mercy, {who}, mercy!", "I have children! Three! Well, a rabbit!", "Call {kin}! Tell them I missed them too!", "I can't feel my {part} any more…", "Finish it. No, wait, don't!", "You can have the ball! Take the ball!", "Mum… it's so cold in the box…", "Put it back! Put my {part} back!", "I don't want to die in an away shirt…", "Sub! Coach! SUB!"] },
  pain: { nl: ["AU! Mijn {part}!", "Dat kraakte!", "Hoorde je dat? Dat was mijn {part}!", "Scheids! SCHEIDS!", "Dat voelt als {thing} in mijn {part}!", "Waarom?!", "Hij is eraf! IS HIJ ERAF?"], en: ["OW! My {part}!", "That cracked!", "Did you hear that? That was my {part}!", "Ref! REF!", "That feels like {thing} in my {part}!", "Why?!", "Is it off? IS IT OFF?"] },
  // Whoever is in pain knows exactly who is behind it.
  plot: { nl: ["{au} Hier zit {who2} achter! {lie}", "{au} {lie}", "{au} ZIE JE WEL! {who2}!", "Mijn {part} is besteld door {who2}! {lie}", "{au} Ik zei het toch! {lie} En niemand luistert!", "Dat was geen ongeluk! Dat komt door {who2}!", "{au} Vraag je eens af: wie verdient er aan mijn {part}?! {who2}!", "{lie} Daarom! DAAROM DOET HET PIJN!", "Ze willen niet dat je dit weet! {lie}", "{au} Doe je eigen onderzoek! {lie}", "Toeval?! {who2}, {odd}, mijn {part}… DENK NA!"], en: ["{au} This was {who2}! {lie}", "{au} {lie}", "{au} I KNEW IT! {who2}!", "{who2} ordered my {part}! {lie}", "{au} I told you! {lie} And nobody listens!", "That was no accident! That was {who2}!", "{au} Ask yourself: who makes money off my {part}?! {who2}!", "{lie} That's why! THAT'S WHY IT HURTS!", "They don't want you to know! {lie}", "{au} Do your own research! {lie}", "Coincidence?! {who2}, {odd}, my {part}… THINK!"] },
  burn: { nl: ["IK STA IN DE FIK!", "WATER! BIER! MAAKT NIET UIT!", "Het is warm! HET IS HEEL WARM!"], en: ["I'M ON FIRE!", "WATER! BEER! ANYTHING!", "It's warm! IT'S VERY WARM!"] },
  kill: { nl: ["Hahaha! Blijf liggen! Hahaha!", "Sorry! Hahaha! Nee, geen sorry!", "Dat was {odd}, niet ik! Hahaha!", "Nog een keer! NOG EEN KEER!", "Hij keek me aan. Ze kijken allemaal.", "Kijk, hij lacht ook! Hahaha!", "Stil nu. Eindelijk stil. Hahaha!", "Tel mee: {sum}! Nee, {sum}! Hahaha!", "Dat is voor {kin}!"], en: ["Hahaha! Stay down! Hahaha!", "Sorry! Hahaha! No, not sorry!", "That was {odd}, not me! Hahaha!", "Again! AGAIN!", "He looked at me. They all look at me.", "Look, he's laughing too! Hahaha!", "Quiet now. Quiet at last. Hahaha!", "Count along: {sum}! No, {sum}! Hahaha!", "That one's for {kin}!"] },
  hit: { nl: ["HOU JE MOND!", "Wie zei dat?! WIE ZEI DAT?", "Uit mijn hoofd!", "Dit is ook voetbal!", "Trap, trap, trap!", "Ik ben heel rustig!"], en: ["SHUT UP!", "Who said that?! WHO SAID THAT?", "Get out of my head!", "This is football too!", "Kick, kick, kick!", "I am very calm!"] },
  head: { nl: ["{soft}. En daarna: {act}.", "{act}. Nee. Niet doen. Wel doen.", "{odd} praat over je.", "Hij heeft jouw {part}. Pak het terug.", "Niemand ziet het. Iedereen ziet het.", "Schiet. Niet schieten. Te laat.", "Je bent {odd}. Je bent altijd {odd} geweest.", "Er zijn {sum} ballen. Kies de goede.", "Zeg niets. Zeg {sum}.", "Wij winnen. Wij verliezen. Wij zijn met te veel."], en: ["{soft}. And after that: {act}.", "{act}. No. Don't. Do.", "{odd} is talking about you.", "He has your {part}. Take it back.", "Nobody sees it. Everybody sees it.", "Shoot. Don't shoot. Too late.", "You are {odd}. You have always been {odd}.", "There are {sum} balls. Pick the right one.", "Say nothing. Say {sum}.", "We win. We lose. There are too many of us."] },
  talk: { nl: ["Ik speel geweldig. Ik speel vreselijk. IK SPEEL!", "Jongens, wie heeft {thing} in mijn schoen gelegd?", "Niet nu, {kin}, ik ben aan het werk!", "Ja. Nee. JA! Oké. NEE!", "Stil even, {odd} wil iets zeggen.", "Speel die bal! Niet naar mij! NAAR MIJ!", "Ik hou van jullie allemaal. BLIJF VAN ME AF!", "Hahaha… wat? Hahaha.", "We zijn met {sum} man. Waarom tel ik er {sum}?"], en: ["I'm playing brilliantly. I'm playing terribly. I'M PLAYING!", "Lads, who put {thing} in my boot?", "Not now, {kin}, I'm working!", "Yes. No. YES! Okay. NO!", "Quiet, {odd} wants to say something.", "Pass the ball! Not to me! TO ME!", "I love you all. DON'T TOUCH ME!", "Hahaha… what? Hahaha.", "There are {sum} of us. Why do I count {sum}?"] },
  goal: { nl: ["DOELPUNT! WIE WAS DAT? IK!", "Hahaha! Ze zeiden dat het niet mocht!", "Die was voor {kin}! En voor {odd}!"], en: ["GOAL! WHO WAS THAT? ME!", "Hahaha! They said it wasn't allowed!", "That was for {kin}! And for {odd}!"] },
  saved: { nl: ["Ik leef! IK LEEF! Ik voel me super!", "Ik heb licht gezien. Het was {thing}.", "Niks aan de hand, jongens! Helemaal ni—"], en: ["I'm alive! I'M ALIVE! I feel great!", "I saw a light. It was {thing}.", "Nothing wrong with me, lads! Nothing at a—"] },
  thug: { nl: ["Wij komen voor de gezelligheid.", "Wie van jullie heeft {thing} besteld?", "Niet persoonlijk bedoeld!", "Volgende!", "Achterin is nog plek!"], en: ["We're here for the atmosphere.", "Who ordered {thing}?", "Nothing personal!", "Next!", "There's room in the back!"] },
  fan: { nl: ["VOOR DE CLUB!", "Mijn seizoenkaart was {sum}honderd euro!", "Zo speel je niet in MIJN shirt!", "Geef me je {part}!"], en: ["FOR THE CLUB!", "My season ticket cost a fortune!", "Not in MY shirt you don't!", "Give me your {part}!"] },
  ref: { nl: ["Dat staat niet in het reglement!", "Ik geef gewoon geel, jongens! GEEL!", "Dit gaat in het rapport!"], en: ["That's not in the rule book!", "I'm only giving yellow, lads! YELLOW!", "This is going in my report!"] },
  medic: { nl: ["Hij ademt! Denk ik!", "Wie heeft er weer op de batterijen gezeten?", "Drukken! Harder! Nee, daar!"], en: ["He's breathing! I think!", "Who used the batteries again?", "Push! Harder! No, there!"] },
  wheel: { nl: ["Gas is rechts, toch?", "Ik heb geen rijbewijs! Hahaha!", "Aan de kant! OF NIET!", "Wie heeft {thing} op de bijrijdersstoel gelegd?"], en: ["The pedal on the right, yes?", "I have no licence! Hahaha!", "Out of the way! OR DON'T!", "Who left {thing} on the passenger seat?"] },
  pocket: { nl: ["Ik heb een mes! Een klein mes, maar een mes!", "Achteruit! Dit ding kan ook flessen openen!", "Van {kin} gekregen. Voor appels.", "Pas op, hij is roestig!"], en: ["I've got a knife! A small one, but a knife!", "Get back! It opens bottles too!", "Got it from {kin}. For apples.", "Careful, it's rusty!"] },
  bare: { nl: ["VRIJHEID!", "Het was warm!", "Kijk, mama!"], en: ["FREEDOM!", "It was hot!", "Look, mum!"] },
  clean: { nl: ["We krijgen hier te weinig voor.", "Een emmer is niet genoeg."], en: ["We don't get paid enough for this.", "One bucket won't do."] }
};
// For when Gemini has not written anything yet, or cannot be reached. Filled in the same way.
const SCENES = [
  ["maten", [0, "Speel de bal!", "Pass the ball!"], [1, "Welke bal? Ik zie er {sum}.", "Which ball? I see {sum}."], [0, "Die ronde!", "The round one!"], [1, "Ze zijn allemaal rond, {ander}. ALLEMAAL!", "They're all round, {ander}. ALL OF THEM!"]],
  ["maten", [0, "Heb jij geparkeerd bij {odd}?", "Did you park by {odd}?"], [1, "Ja. Hoezo?", "Yes. Why?"], [0, "Er ligt nu iemand op je motorkap.", "There's someone on your bonnet now."], [1, "Leeft hij nog? Dan betaalt hij mee.", "Is he alive? Then he can chip in."]],
  ["maten", [0, "Ik stop ermee na vandaag.", "I'm quitting after today."], [1, "Dat zei je vorige week ook.", "You said that last week too."], [0, "Toen had ik nog {sum} vingers.", "Back then I had {sum} fingers."], [1, "Zwaai eens?", "Give us a wave?"], [0, "HOU JE MOND!", "SHUT UP!"]],
  ["rivalen", [0, "Dat was mijn {part}!", "That was my {part}!"], [1, "Was. Goed gezien.", "Was. Well spotted."], [0, "Ik ken jouw moeder!", "I know your mother!"], [1, "Doe haar de groeten. Ze belt nooit terug.", "Say hello. She never calls back."]],
  ["rivalen", [0, "Kom dan!", "Come on then!"], [1, "Ik sta hier al.", "I'm already here."], [0, "Kom dan verder!", "Come closer then!"], [1, "Waarom fluister je?", "Why are you whispering?"], [0, "Ze luisteren mee. {odd} luistert mee.", "They're listening. {odd} is listening."]],
  ["sterven", [0, "Help me, {ander}. Mijn {part} ligt daar.", "Help me, {ander}. My {part} is over there."], [1, "Waar daar?", "Where there?"], [0, "DAAR!", "THERE!"], [1, "Dat is een broodje.", "That's a sandwich."], [0, "Dan ben ik nog erger af dan ik dacht.", "Then I'm worse off than I thought."]],
  ["sterven", [0, "Zeg tegen {kin} dat ik van haar hield.", "Tell {kin} I loved her."], [1, "Kun je dat even appen?", "Could you text that?"], [0, "Ik heb geen handen meer!", "I have no hands left!"], [1, "Smoesjes. Altijd smoesjes.", "Excuses. Always excuses."]],
  ["moord", [0, "Zag je dat? ZAG JE DAT?", "Did you see that? DID YOU SEE THAT?"], [1, "Ik zag niks. Ik zie nooit wat.", "I saw nothing. I never see anything."], [0, "Hij maakte het geluid van {thing}!", "He made the sound of {thing}!"], [1, "Mooi. Mag ik nu naar huis?", "Lovely. Can I go home now?"]],
  ["hoofd", [0, "Ga liggen. Het gras is zacht.", "Lie down. The grass is soft."], [1, "NIET LIGGEN! RENNEN! RENNEN!", "DON'T LIE DOWN! RUN! RUN!"], [0, "Waarheen dan?", "Where to?"], [1, "WEET IK VEEL! JIJ HEBT DE BENEN!", "HOW SHOULD I KNOW! YOU HAVE THE LEGS!"]],
  ["hoofd", [1, "Hij keek! Die daar! Hij keek naar je {part}!", "He looked! That one! He looked at your {part}!"], [0, "Iedereen kijkt. Het is een wedstrijd.", "Everyone looks. It's a match."], [1, "TE VEEL OGEN! ER ZIJN {sum} OGEN!", "TOO MANY EYES! THERE ARE {sum} EYES!"], [0, "Knipper dan terug.", "Then blink back."]],
  ["knokploeg", [0, "Heb jij je uren al ingevuld?", "Have you filled in your hours?"], [1, "Valt dit onder overwerk?", "Does this count as overtime?"], [0, "Alleen de benen. Het hoofd is regulier.", "Only the legs. The head is regular."], [1, "Dan doe ik nog een paar benen.", "Then I'll do a few more legs."]],
  ["hooligans", [0, "Wij zijn hier voor het voetbal!", "We're here for the football!"], [1, "Wie speelt er eigenlijk?", "Who's playing, actually?"], [0, "Geen idee! SLAAN!", "No idea! HIT HIM!"]],
  ["dokters", [0, "Ligt het hart links of rechts?", "Is the heart left or right?"], [1, "Van hem of van mij?", "His or mine?"], [0, "Laat maar. Ik heb iets gevonden dat klopt.", "Never mind. I found something that beats."], [1, "Dat is mijn telefoon.", "That's my phone."]],
  ["scheids", [0, "Dit is de laatste waarschuwing!", "This is the last warning!"], [1, "Dat zei u bij {thing} ook al.", "You said that about {thing} too."], [0, "Toen meende ik het niet.", "I didn't mean it then."], [1, "Er ligt een arm op uw schoen, scheids.", "There's an arm on your shoe, ref."]],
  ["doelpunt", [0, "ZAG JE HEM ZITTEN?", "DID YOU SEE IT GO IN?"], [1, "Ik hield {thing} vast, sorry.", "I was holding {thing}, sorry."], [0, "Mooiste moment van mijn leven!", "Best moment of my life!"], [1, "Volgende keer waarschuwen.", "Warn me next time."]]
];
export function ownScene(kinds) {
  const list = SCENES.filter(([kind]) => kinds.includes(kind)); if (!list.length) return null;
  let found = any(list); for (let i = 0; i < 4 && lasts.get("scene") === found; i += 1) found = any(list); lasts.set("scene", found);
  const n = Math.floor(Math.random() * 97), fill = (text, lang) => text.replace(/\{(\w+)\}/g, (all, word) => (WORDS[lang][word] ? WORDS[lang][word][n % WORDS[lang][word].length] : all));
  return { kind: found[0], lines: found.slice(1).map(([who, nl, en]) => [who, fill(nl, "nl"), fill(en, "en")]) };
}
const lasts = new Map();
export function sentence(kind, names = {}) {
  const lang = english() ? "en" : "nl", list = LINES[kind]?.[lang]; if (!list) return "";
  // Not the same one twice in a row.
  let line = any(list); for (let i = 0; i < 4 && lasts.get(kind) === line; i += 1) line = any(list); lasts.set(kind, line);
  const fill = (text, deep = 0) => text.replace(/\{(\w+)\}/g, (_, word) => names[word] || (deep < 3 ? fill(any(WORDS[lang][word] || [lang === "nl" ? "jij" : "you"]), deep + 1) : "")), text = fill(line);
  return text.replace(/^(\p{Ll})/u, letter => letter.toUpperCase()).replace(/([.!?…] )(\p{Ll})/gu, (_, gap, letter) => gap + letter.toUpperCase());
}

/* Speaking --------------------------------------------------------------------------------------- */
// box: where the balloons go. place(i): where somebody's head is on the screen, or null.
// allowed(): may there be sound now?
// duck(yes): the music makes room, because a browser voice cannot be louder than it is.
export function createVoices(box, { place, allowed, duck = () => {} }) {
  const synth = window.speechSynthesis, balloons = new Map(), quiet = new Map();
  let release = 0; const room = ms => { duck(true); clearTimeout(release); release = setTimeout(() => duck(false), ms); };
  let voices = [], mode = "on", busyUntil = 0, weight = 0, open = true;
  const gather = () => { const lang = english() ? "en" : "nl", every = synth?.getVoices() || []; voices = every.filter(v => v.lang.toLowerCase().startsWith(lang)); if (!voices.length) voices = every.slice(0, 3); };
  if (synth) { gather(); synth.addEventListener?.("voiceschanged", gather); }
  const loudness = d => Math.max(0, Math.min(1, 1.12 - d / 34));
  function balloon(i, text, kind, ms) {
    let node = balloons.get(i)?.node;
    if (!node) { if (balloons.size > 5) { const [first, old] = balloons.entries().next().value; old.node.remove(); balloons.delete(first); } node = el("p", "sv-say"); box.append(node); }
    node.className = `sv-say is-${kind}`; node.textContent = text; balloons.set(i, { node, until: performance.now() + ms });
  }
  // i: who, d: how far from you, important: may interrupt. inner: a voice only he hears.
  function speak(i, kind, { d = 0, names, important = 0, inner = 0, text } = {}) {
    if (!open || mode === "off" || document.hidden) return false;
    const now = performance.now(); if (d > 30 || now < (quiet.get(i) || 0)) return false;
    if (now < busyUntil && important <= weight) return false;
    const line = text || sentence(kind, names); if (!line) return false;
    quiet.set(i, now + 3200); weight = important; busyUntil = now + 700 + line.length * 42; balloon(i, line, inner ? `head${inner}` : kind, 1300 + line.length * 55);
    if (mode === "on" && synth && allowed()) {
      if (important > 1 || synth.pending) synth.cancel();
      const words = new SpeechSynthesisUtterance(line.replace(/HAHAHA|Hahaha/g, "ha ha ha")), dying = kind === "beg", own = ((i * 37) % 11) / 11;
      if (voices.length) words.voice = voices[i % voices.length]; words.lang = words.voice?.lang || (english() ? "en-GB" : "nl-NL");
      words.pitch = inner === 1 ? .1 : inner === 2 ? 1.9 : kind === "thug" ? .3 : Math.max(.2, Math.min(2, .55 + own * .9 + (dying ? .45 : 0) + (kind === "kill" ? .3 : 0)));
      words.rate = inner === 1 ? .72 : inner === 2 ? 1.55 : dying ? .82 : kind === "kill" || kind === "burn" ? 1.35 : .95 + own * .4;
      words.volume = Math.max(.7, Math.min(1, .45 + loudness(d))); words.onstart = () => room(1500 + line.length * 130); words.onend = words.onerror = () => { room(350); busyUntil = Math.min(busyUntil, performance.now() + 250); };
      try { synth.resume?.(); synth.speak(words); } catch { /* this browser has no voice after all */ }
    }
    return true;
  }
  /* Conversations: one says something, and the other one answers ------------------------------------ */
  // cast: the two who talk; inner: both are voices in the head of the first. left(i) tells whether he still can.
  let scene = null;
  function converse(talk, cast, { inner = false, names = [], left = () => true, far = () => 0 } = {}) { scene = { talk, cast, inner, names, left, far, at: 0, next: performance.now() + 120 }; }
  function carryOn() {
    if (!scene || !open || mode === "off") { scene = null; return; }
    const now = performance.now(); if (now < scene.next || now < busyUntil || (mode === "on" && synth?.speaking && now < scene.next + 4000)) return;
    const line = scene.talk.lines[scene.at]; if (!line) { scene = null; return; }
    const [who, nl, en] = line, i = scene.cast[who], d = scene.inner ? 0 : scene.far(i);
    if (!scene.left(i) || d > 27) { scene = null; return; }
    const text = (english() ? en : nl).replaceAll("{ander}", scene.names[1 - who] || (english() ? "you" : "jij")); quiet.delete(i);
    if (speak(i, scene.talk.kind === "moord" && !who ? "kill" : scene.talk.kind === "sterven" && !who ? "beg" : scene.talk.kind, { d, important: 1, inner: scene.inner ? who + 1 : 0, text })) { scene.next = now + 450 + text.length * 40; scene.at += 1; } else scene.next = now + 300;
  }
  // The balloons stay over the heads they belong to.
  function update() {
    carryOn(); const now = performance.now();
    for (const [i, item] of balloons) { const at = now < item.until ? place(i) : null; if (now >= item.until) { item.node.remove(); balloons.delete(i); continue; } item.node.classList.toggle("is-off", !at?.seen); if (at?.seen) item.node.style.translate = `${Math.round(at.x)}px ${Math.round(at.y)}px`; }
  }
  const hush = () => { clearTimeout(release); duck(false); try { synth?.cancel(); } catch { /* nothing to stop */ } balloons.forEach(item => item.node.remove()); balloons.clear(); quiet.clear(); busyUntil = 0; scene = null; };
  return { speak, converse, talking: () => !!scene, update, hush, choose(next) { if (next !== mode && next !== "on") { try { synth?.cancel(); } catch { /* fine */ } } mode = next; if (next === "off") hush(); }, refresh: gather, open(yes) { open = yes; if (!yes) hush(); }, voices: () => voices.length };
}
