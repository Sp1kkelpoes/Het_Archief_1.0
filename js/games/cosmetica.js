// Everything you can wear. One list for the wardrobe, the boxes, football and pong; the
// database holds the same ids with their rarity and value (supabase/kist.sql is checked
// against this file by docs/KIST.md's test). No code runs from here, it is only data.
export const RARITY = [null,
  { nl: "Gewoon", en: "Common", color: "#b9b4a8" }, { nl: "Bijzonder", en: "Uncommon", color: "#ffffff" }, { nl: "Zeldzaam", en: "Rare", color: "#4fb3ff" },
  { nl: "Episch", en: "Epic", color: "#c45cff" }, { nl: "Legendarisch", en: "Legendary", color: "#ffb300" }, { nl: "Jaldabaoth", en: "Yaldabaoth", color: "#ff1420" }];
export const SLOTS = { hoofd: ["Hoofd", "Head"], shirt: ["Shirt", "Shirt"], schoenen: ["Schoenen", "Shoes"], rug: ["Rug", "Back"], spoor: ["Balspoor", "Ball trail"], plaat: ["Pong-plaat", "Pong plate"], prop: ["Pong-prop", "Pong ball"] };

// Shapes for hats, backs and shoes: [form, sizes, colour, [x, y, z], [rotations]].
// x is forward, y up, z to the side; the head has a radius of about .27 and y 0 is its top.
const K = "#0b0b0c", W = "#f6f3ec", R = "#e60012", G = "#ffb300", S = "#c9ccd1", B = "#2a6fdb", N = "#2f9e44", P = "#ff6fae", O = "#ff7a00", T = "#6b4226";
const eye = (x, y, z, r = .06) => [["ball", [r], W, [x, y, z]], ["ball", [r * .5], K, [x + r * .75, y, z]]];
const HATS = {
  pet: (a, b) => [["dome", [.29], a, [0, -.12, 0]], ["box", [.26, .03, .34], b, [.3, -.1, 0]], ["ball", [.035], b, [0, .17, 0]]],
  muts: (a, b) => [["dome", [.3], a, [0, -.12, 0]], ["ring", [.28, .055], b, [0, -.1, 0], [1.57]], ["ball", [.085], b, [0, .22, 0]]],
  hoge: (a, b) => [["cyl", [.42, .42, .03], a, [0, -.03, 0]], ["cyl", [.27, .25, .42], a, [0, .18, 0]], ["cyl", [.258, .256, .08], b, [0, .03, 0]]],
  pion: () => [["box", [.5, .05, .5], O, [0, -.03, 0]], ["cone", [.22, .62], O, [0, .28, 0]], ["cyl", [.1, .14, .12], W, [0, .28, 0]]],
  kroon: (a, b) => [["cyl", [.28, .26, .14], a, [0, 0, 0]], ...[0, 1, 2, 3, 4, 5].flatMap(i => { const q = i * Math.PI / 3; return [["cone", [.07, .2], a, [Math.cos(q) * .24, .16, Math.sin(q) * .24]], ["ball", [.035], b, [Math.cos(q) * .24, .28, Math.sin(q) * .24]]]; })],
  folie: () => [["cone", [.33, .46], S, [0, .14, 0]], ["ring", [.3, .035], S, [0, -.07, 0], [1.4]], ["box", [.05, .2, .02], "#eef1f5", [.12, .2, .1], [0, .4, .5]]],
  emmer: (a) => [["cyl", [.24, .33, .4], a, [0, .06, 0]], ["ring", [.3, .012], S, [0, -.12, 0], [0, 0, .5]]],
  heiligenkrans: (a) => [["ring", [.27, .035], a, [0, .27, 0], [1.57]]],
  duif: () => [["ball", [.17, 1.35, .9, 1], "#8f97a3", [0, .13, 0]], ["ball", [.095], "#6d7683", [.2, .28, 0]], ["cone", [.03, .09], O, [.31, .27, 0], [0, 0, -1.57]], ["box", [.2, .02, .12], "#6d7683", [-.27, .13, 0]], ...eye(.24, .31, .06, .025)],
  rooster: () => [["box", [.44, .3, .3], S, [0, .1, 0]], ["box", [.3, .2, .05], "#d9a066", [0, .3, .06]], ["box", [.3, .2, .05], "#d9a066", [0, .27, -.06]], ["box", [.03, .06, .06], K, [.23, .1, 0]]],
  hoorns: (a) => [["cone", [.075, .34], a, [.02, .1, .2], [.45, 0, 0]], ["cone", [.075, .34], a, [.02, .1, -.2], [-.45, 0, 0]]],
  propeller: (a, b) => [["dome", [.29], a, [0, -.12, 0]], ["cyl", [.015, .015, .12], K, [0, .22, 0]], ["spin", [.52, .015, .08], b, [0, .28, 0]]],
  lamp: (a) => [["cyl", [.15, .36, .36], a, [0, .1, 0]], ["ball", [.09], "#fff3b0", [0, -.06, 0]]],
  vis: (a) => [["ball", [.17, 1.7, .9, .6], a, [0, .13, 0]], ["cone", [.13, .2], a, [-.36, .13, 0], [0, 0, -1.57]], ...eye(.2, .18, .08, .035), ...eye(.2, .18, -.08, .035)],
  pot: (a) => [["cyl", [.33, .3, .28], a, [0, .06, 0]], ["box", [.46, .035, .06], K, [-.5, .13, 0]], ["cyl", [.34, .34, .025], a, [0, .2, 0]]],
  cactus: () => [["cyl", [.2, .15, .16], "#b5541c", [0, 0, 0]], ["cyl", [.085, .1, .42], N, [0, .26, 0]], ["cyl", [.05, .05, .18], N, [.02, .32, .15]], ["cyl", [.05, .05, .15], N, [.02, .25, -.14]], ["ball", [.04], P, [0, .49, 0]]],
  helm: (a, b) => [["dome", [.32], a, [0, -.13, 0]], ["cyl", [.36, .36, .03], a, [.03, -.12, 0]], ["box", [.5, .06, .06], b, [0, .16, 0]]],
  krant: () => [["cone", [.34, .34, 4], W, [0, .08, 0], [0, .78, 0]], ["box", [.02, .02, .4], K, [.16, .06, 0]], ["box", [.02, .02, .3], K, [.13, .13, 0]]],
  oog: () => [["ball", [.23], W, [0, .16, 0]], ["ball", [.12], R, [.14, .17, 0]], ["ball", [.065], K, [.225, .175, 0]]],
  frituur: () => [["box", [.36, .28, .36], R, [0, .1, 0]], ...[-.12, -.04, .05, .12].flatMap((x, i) => [["box", [.045, .3, .045], G, [x, .3, (i % 2 ? .08 : -.07)], [(i - 1.5) * .12, 0, .1]], ["box", [.045, .26, .045], G, [x, .28, (i % 2 ? -.1 : .03)], [.1, 0, (i - 1.5) * .1]]])],
  tv: () => [["box", [.38, .34, .44], "#5a4636", [0, .15, 0]], ["box", [.02, .24, .3], "#9fe8ff", [.195, .16, .04]], ["cyl", [.008, .008, .3], S, [0, .42, .08], [.5, 0, 0]], ["cyl", [.008, .008, .3], S, [0, .42, -.08], [-.5, 0, 0]]],
  bliksem: (a) => [["box", [.06, .3, .1], a, [0, .3, .05], [.5, 0, 0]], ["box", [.06, .06, .2], a, [0, .2, 0]], ["box", [.06, .3, .1], a, [0, .06, -.04], [.5, 0, 0]]],
  masker: (a, b) => [["box", [.05, .17, .5], a, [.27, -.27, 0]], ["cone", [.05, .2], a, [.25, -.12, .22], [.7, 0, 0]], ["cone", [.05, .2], a, [.25, -.12, -.22], [-.7, 0, 0]], ["box", [.06, .05, .12], b, [.275, -.27, .12], [.3, 0, 0]], ["box", [.06, .05, .12], b, [.275, -.27, -.12], [-.3, 0, 0]]],
  jaldabaoth: () => [["ball", [.2, 1.1, 1, 1], G, [0, .2, 0]], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => { const q = i * Math.PI / 4; return ["cone", [.07, .34], i % 2 ? G : R, [0, .2 + Math.cos(q) * .34, Math.sin(q) * .34], [q, 0, 0]]; }), ["ball", [.1], W, [.17, .22, 0]], ["ball", [.055], R, [.25, .22, 0]], ["ring", [.44, .02], G, [-.05, .2, 0], [0, 1.57, 0]]]
};
const BACKS = {
  cape: (a, b) => [["box", [.03, .95, .62], a, [-.27, -.1, 0], [0, 0, .16]], ["box", [.06, .1, .5], b, [-.18, .34, 0]]],
  vleugels: (a) => [1, -1].flatMap(q => [["box", [.03, .5, .3], a, [-.26, .22, q * .3], [q * -.7, 0, 0]], ["box", [.03, .36, .24], a, [-.27, .1, q * .52], [q * -1.1, 0, 0]]]),
  rugzak: (a, b) => [["box", [.24, .46, .42], a, [-.32, .08, 0]], ["box", [.08, .2, .3], b, [-.46, 0, 0]]],
  jetpack: () => [1, -1].flatMap(q => [["cyl", [.1, .1, .46], S, [-.32, .08, q * .13]], ["cone", [.1, .14], R, [-.32, .38, q * .13]], ["cone", [.08, .3], O, [-.32, -.3, q * .13], [Math.PI, 0, 0]]]),
  klok: () => [["cyl", [.34, .34, .07], W, [-.3, .1, 0], [0, 0, 1.57]], ["ring", [.34, .035], K, [-.31, .1, 0], [0, 1.57, 0]], ["box", [.03, .24, .03], K, [-.35, .2, 0]], ["box", [.03, .03, .2], R, [-.35, .1, .08]]],
  ballon: (a) => [["cyl", [.006, .006, .9], W, [-.3, .7, 0]], ["ball", [.26, 1, 1.2, 1], a, [-.3, 1.4, 0]]],
  nietmachine: () => [["box", [.12, .62, .2], K, [-.3, .1, 0], [0, 0, .12]], ["box", [.09, .56, .16], R, [-.42, .13, 0], [0, 0, -.12]], ["box", [.1, .03, .12], S, [-.4, -.2, 0]]],
  frikandel: () => [["cyl", [.1, .1, .86], T, [-.32, .1, 0], [.6, 0, 0]], ["ball", [.1], T, [-.32, .45, .24]], ["ball", [.1], T, [-.32, -.25, -.24]], ["box", [.03, .7, .04], G, [-.42, .1, 0], [.6, 0, 0]]],
  armen: () => [0, 1, 2].flatMap(i => [1, -1].map(q => ["cyl", [.05, .04, .62], G, [-.26, .3 - i * .2, q * .36], [q * (1.9 - i * .5), 0, 0]]))
};
const SHOES = {
  kicks: (a, b) => [["box", [.3, .11, .16], a, [.05, .055, 0]], ["box", [.31, .03, .17], b, [.05, .012, 0]]],
  klomp: (a) => [["ball", [.13, 1.45, .75, .85], a, [.05, .07, 0]], ["cone", [.07, .16], a, [.24, .11, 0], [0, 0, -1.2]]],
  skates: (a, b) => [["box", [.28, .16, .15], a, [.03, .14, 0]], ["cyl", [.05, .05, .05], b, [.13, .045, 0], [1.57]], ["cyl", [.05, .05, .05], b, [-.07, .045, 0], [1.57]]],
  flippers: (a) => [["box", [.56, .04, .3], a, [.2, .03, 0]], ["box", [.2, .1, .15], a, [0, .06, 0]]],
  veer: (a) => [["box", [.28, .1, .16], a, [.04, .2, 0]], ["ring", [.07, .016], S, [.04, .13, 0], [1.57]], ["ring", [.07, .016], S, [.04, .08, 0], [1.57]], ["ring", [.07, .016], S, [.04, .03, 0], [1.57]]],
  brood: () => [["box", [.36, .16, .2], "#d9a066", [.05, .08, 0]], ["box", [.3, .03, .16], "#f0d9a8", [.05, .165, 0]]],
  slof: (a) => [["ball", [.14, 1.4, .7, .9], a, [.05, .07, 0]], ["ball", [.045], W, [.18, .17, .05]], ["ball", [.045], W, [.18, .17, -.05]], ["ball", [.022], K, [.22, .175, .05]], ["ball", [.022], K, [.22, .175, -.05]]]
};
export const MODELS = { hoofd: HATS, rug: BACKS, schoenen: SHOES };

// [id, slot, rarity, value, Dutch, English, look]
const h = (kind, ...colors) => ({ kind, colors });
const p = (pattern, ...colors) => ({ pattern, colors });
const LIST = [
  ["pet-rood", "hoofd", 1, 12, "Rode pet", "Red cap", h("pet", R, K)], ["pet-wit", "hoofd", 1, 10, "Pet van niemand", "Nobody's cap", h("pet", W, "#8d8980")], ["muts-grijs", "hoofd", 1, 14, "Muts van oma", "Grandma's beanie", h("muts", "#8d8980", W)],
  ["muts-oranje", "hoofd", 1, 16, "Verliezersmuts", "Loser's beanie", h("muts", O, B)], ["emmer-blauw", "hoofd", 1, 18, "Emmer", "Bucket", h("emmer", B)], ["krant", "hoofd", 2, 34, "Krantenhoed", "Newspaper hat", h("krant")],
  ["pion", "hoofd", 2, 45, "Pion van de A7", "Cone from the motorway", h("pion")], ["pot", "hoofd", 2, 40, "Pannetje", "Saucepan", h("pot", S)], ["helm", "hoofd", 2, 48, "Bouwhelm", "Hard hat", h("helm", G, R)],
  ["lamp", "hoofd", 2, 52, "Lampenkap (aan)", "Lampshade (on)", h("lamp", "#e8c9a0")], ["propeller", "hoofd", 3, 120, "Propellerpet", "Propeller cap", h("propeller", B, R)], ["cactus", "hoofd", 3, 130, "Cactus Kees", "Kevin the Cactus", h("cactus")],
  ["hoge-hoed", "hoofd", 3, 145, "Hoge hoed van de notaris", "Notary's top hat", h("hoge", K, R)], ["vis", "hoofd", 3, 110, "Verse makreel", "Fresh mackerel", h("vis", "#5d8aa8")], ["folie", "hoofd", 3, 160, "Aluhoedje", "Tinfoil hat", h("folie")],
  ["rooster", "hoofd", 4, 420, "Broodrooster", "Toaster", h("rooster")], ["duif", "hoofd", 4, 460, "Gerrit zelf", "Gerrit himself", h("duif")], ["frituur", "hoofd", 4, 380, "Frietje oorlog", "Bag of fries", h("frituur")],
  ["hoorns", "hoofd", 4, 440, "Hoorns van de VAR", "Horns of the VAR", h("hoorns", R)], ["dievenmasker", "hoofd", 4, 520, "Inbrekersmasker", "Burglar's mask", h("masker", W, K)], ["krans", "hoofd", 5, 1400, "Heilige Rotonde", "Holy Roundabout", h("heiligenkrans", G)],
  ["kroon", "hoofd", 5, 1600, "Kroon van Munnekezijl", "Crown of Munnekezijl", h("kroon", G, R)], ["tv", "hoofd", 5, 1500, "Zendermast-hoofd", "Broadcast head", h("tv")], ["oog", "hoofd", 5, 1750, "Het Oog", "The Eye", h("oog")],
  ["bliksem", "hoofd", 5, 1300, "Kortsluiting", "Short circuit", h("bliksem", G)], ["jaldabaoth", "hoofd", 6, 9000, "Hoofd van Jaldabaoth", "Head of Yaldabaoth", h("jaldabaoth")],

  ["shirt-strepen", "shirt", 1, 12, "Boevenstrepen", "Crook stripes", p("hoops", W, K)], ["shirt-rood", "shirt", 1, 10, "Rood-wit", "Red and white", p("stripes", R, W)], ["shirt-blauw", "shirt", 1, 11, "Uitshirt uit 1987", "Away shirt from 1987", p("sash", B, W)],
  ["shirt-bruin", "shirt", 1, 9, "Bruin (jammer)", "Brown (shame)", p("plain", T, W)], ["shirt-stip", "shirt", 2, 38, "Halftoon", "Halftone", p("dots", W, R)], ["shirt-blok", "shirt", 2, 42, "Finishvlag", "Finish flag", p("checks", W, K)],
  ["shirt-hawaii", "shirt", 2, 50, "Hawaï in Drachten", "Hawaii in Drachten", p("flowers", "#00a896", P, G)], ["shirt-pak", "shirt", 2, 55, "Trouwpak", "Wedding suit", p("suit", K, W, R)], ["shirt-krant", "shirt", 3, 125, "Voorpagina", "Front page", p("news", W, K, R)],
  ["shirt-spiraal", "shirt", 3, 140, "Hypnose", "Hypnosis", p("spiral", W, K)], ["shirt-vlam", "shirt", 3, 150, "Vlammen", "Flames", p("flames", K, O, G)], ["shirt-luipaard", "shirt", 3, 135, "Tante Truus", "Aunt Truus", p("leopard", "#e0a24a", K)],
  ["shirt-kruiswoord", "shirt", 3, 115, "Kruiswoordpuzzel", "Crossword", p("cross", W, K)], ["shirt-ster", "shirt", 4, 430, "Sterrenregen", "Star storm", p("stars", K, G, R)], ["shirt-ogen", "shirt", 4, 480, "Duizend ogen", "Thousand eyes", p("eyes", R, W, K)],
  ["shirt-glitch", "shirt", 4, 450, "Geen signaal", "No signal", p("glitch", K, "#00e5ff", "#ff2bd6")], ["shirt-goud", "shirt", 5, 1550, "Goudfolie", "Gold foil", p("foil", G, "#fff1b8")], ["shirt-trip", "shirt", 5, 1650, "Dinsdagmiddag", "Tuesday afternoon", p("trip", "#ff2bd6", G, "#00e5ff")],
  ["shirt-demiurg", "shirt", 6, 8000, "Gewaad van de Demiurg", "Robe of the Demiurge", p("demiurge", "#1a0004", G, R)],

  ["schoen-wit", "schoenen", 1, 10, "Gympen van de markt", "Market trainers", h("kicks", W, "#8d8980")], ["schoen-rood", "schoenen", 1, 12, "Rode noppen", "Red studs", h("kicks", R, K)], ["klomp", "schoenen", 2, 46, "Klompen", "Clogs", h("klomp", G)],
  ["slof", "schoenen", 2, 40, "Konijnensloffen", "Bunny slippers", h("slof", P)], ["flippers", "schoenen", 3, 130, "Zwemvliezen", "Flippers", h("flippers", N)], ["skates", "schoenen", 3, 140, "Rolschaatsen", "Roller skates", h("skates", R, K)],
  ["brood-schoen", "schoenen", 4, 470, "Twee hele witten", "Two loaves of bread", h("brood")], ["veer", "schoenen", 4, 410, "Springveren", "Spring shoes", h("veer", B)], ["schoen-goud", "schoenen", 5, 1450, "Gouden schoen (nep)", "Golden boot (fake)", h("kicks", G, W)],

  ["rugzak", "rug", 1, 15, "Schooltas", "School bag", h("rugzak", B, K)], ["cape-rood", "rug", 2, 50, "Gordijn als cape", "Curtain cape", h("cape", R, K)], ["ballon", "rug", 2, 44, "Ballon van de opening", "Opening-day balloon", h("ballon", R)],
  ["klok", "rug", 3, 150, "Stationsklok", "Station clock", h("klok")], ["frikandel", "rug", 3, 155, "Frikandel XXL", "Sausage XXL", h("frikandel")], ["nietmachine", "rug", 4, 490, "Nietmachine der Waarheid", "Stapler of Truth", h("nietmachine")],
  ["jetpack", "rug", 4, 510, "Jetpack (leeg)", "Jetpack (empty)", h("jetpack")], ["vleugels", "rug", 5, 1600, "Vleugels van Gerrit", "Wings of Gerrit", h("vleugels", W)], ["armen", "rug", 6, 8500, "Zes armen te veel", "Six arms too many", h("armen")],

  ["spoor-rood", "spoor", 1, 14, "Rode streep", "Red streak", { colors: [R] }], ["spoor-inkt", "spoor", 2, 42, "Inktspoor", "Ink trail", { colors: [K, W] }], ["spoor-vuur", "spoor", 3, 140, "Vuur", "Fire", { colors: [R, O, G] }],
  ["spoor-ijs", "spoor", 3, 125, "Bevroren sloot", "Frozen ditch", { colors: ["#bdf0ff", B] }], ["spoor-kermis", "spoor", 4, 440, "Kermis", "Funfair", { colors: [R, G, N, B, P] }], ["spoor-goud", "spoor", 5, 1400, "Belastingteruggave", "Tax refund", { colors: [G, "#fff1b8"] }],

  ["plaat-rood", "plaat", 1, 12, "Rode plaat", "Red plate", p("plain", R, W)], ["plaat-streep", "plaat", 1, 14, "Afzetlint", "Barrier tape", p("tape", W, R)], ["plaat-hout", "plaat", 2, 36, "Snijplank", "Chopping board", p("wood", "#c98f4e", T)], ["plaat-blok", "plaat", 2, 40, "Dambord", "Chessboard", p("checks", W, K)],
  ["plaat-friet", "plaat", 3, 120, "Eén frietje", "One single fry", p("plain", G, O)], ["plaat-lat", "plaat", 3, 135, "Liniaal van de juf", "Teacher's ruler", p("ruler", G, K)], ["plaat-neon", "plaat", 4, 450, "Neonbuis", "Neon tube", p("glow", "#ff2bd6", W)], ["plaat-goud", "plaat", 5, 1500, "Goudstaaf", "Gold bar", p("foil", G, "#fff1b8")], ["plaat-zwaard", "plaat", 6, 7500, "Zwaard van de Drukpers", "Sword of the Press", p("glow", R, G)],

  ["prop-rood", "prop", 1, 12, "Rode prop", "Red paper ball", { kind: "wad", colors: [R, K] }], ["prop-kaas", "prop", 2, 44, "Blokje kaas", "Cube of cheese", { kind: "cheese", colors: [G, O] }], ["prop-bal", "prop", 2, 38, "Voetbal", "Football", { kind: "football", colors: [W, K] }],
  ["prop-oog", "prop", 3, 145, "Oogbal", "Eyeball", { kind: "eye", colors: [W, R] }], ["prop-duif", "prop", 3, 130, "Ei van Gerrit", "Gerrit's egg", { kind: "egg", colors: ["#e9f2f5", "#8f97a3"] }], ["prop-ster", "prop", 4, 460, "Ninjaster", "Throwing star", { kind: "star", colors: [W, R] }], ["prop-gehakt", "prop", 4, 400, "Gehaktbal", "Meatball", { kind: "meat", colors: [T, "#8a5a3a"] }], ["prop-zon", "prop", 5, 1550, "Kleine zon", "Small sun", { kind: "sun", colors: [G, R] }]
];
export const ITEMS = LIST.map(([id, slot, rarity, value, nl, en, look]) => ({ id, slot, rarity, value, nl, en, look }));
export const ITEM = Object.fromEntries(ITEMS.map(item => [item.id, item]));
// An outfit is { slot: id }. Unknown things are simply not worn.
export const lookOf = (outfit, slot) => { const item = ITEM[outfit?.[slot]]; return item?.slot === slot ? item.look : null; };

/* Patterns, for shirts and plates ---------------------------------------------------------- */
export function paintPattern(c, { pattern, colors: [a, b = "#fff", d = b] }, w, h2) {
  const each = (n, work) => { for (let i = 0; i < n; i += 1) work(i); };
  // The same shirt always looks the same.
  let seed = 9; const any = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  const star = (x, y, r) => { c.beginPath(); each(10, i => { const q = i * Math.PI / 5, s = i % 2 ? r * .42 : r; c.lineTo(x + Math.sin(q) * s, y - Math.cos(q) * s); }); c.fill(); };
  c.fillStyle = a; c.fillRect(0, 0, w, h2);
  c.fillStyle = b;
  if (pattern === "stripes") each(8, i => c.fillRect(i * w / 8, 0, w / 16, h2));
  else if (pattern === "hoops") each(4, i => c.fillRect(0, (i + .3) * h2 / 4, w, h2 / 8));
  else if (pattern === "sash") { c.save(); c.translate(w / 2, h2 / 2); c.rotate(.7); c.fillRect(-w, -h2 * .09, w * 2, h2 * .18); c.restore(); }
  else if (pattern === "dots") each(96, i => { const x = i % 12, y = Math.floor(i / 12); c.beginPath(); c.arc((x + (y % 2) / 2 + .25) * w / 12, (y + .5) * h2 / 8, w / 12 * (.12 + y * .045), 0, 7); c.fill(); });
  else if (pattern === "checks") each(64, i => { if ((i + Math.floor(i / 8)) % 2) c.fillRect(i % 8 * w / 8, Math.floor(i / 8) * h2 / 8, w / 8 + 1, h2 / 8 + 1); });
  else if (pattern === "cross") { each(64, i => { if (any() < .3) c.fillRect(i % 8 * w / 8, Math.floor(i / 8) * h2 / 8, w / 8, h2 / 8); }); c.strokeStyle = b; c.lineWidth = 1.5; each(9, i => { c.strokeRect(i * w / 8, -2, 0, h2 + 4); c.strokeRect(-2, i * h2 / 8, w + 4, 0); }); }
  else if (pattern === "flowers") each(16, i => { c.fillStyle = i % 2 ? b : d; const x = any() * w, y = any() * h2, r = w * .045; each(5, k => { c.beginPath(); c.arc(x + Math.cos(k * 1.257) * r, y + Math.sin(k * 1.257) * r, r * .8, 0, 7); c.fill(); }); });
  else if (pattern === "suit") { const x = w * .5; c.beginPath(); c.moveTo(x - w * .11, 0); c.lineTo(x + w * .11, 0); c.lineTo(x, h2 * .55); c.fill(); c.fillStyle = d; c.beginPath(); c.moveTo(x - 4, 0); c.lineTo(x + 4, 0); c.lineTo(x + 6, h2 * .38); c.lineTo(x, h2 * .5); c.lineTo(x - 6, h2 * .38); c.fill(); }
  else if (pattern === "news") { each(9, i => c.fillRect(6, 34 + i * (h2 - 40) / 9, w - 12, 2)); c.fillStyle = d; c.fillRect(6, 8, w - 12, 18); each(3, i => { c.fillStyle = a; c.fillRect((i + 1) * w / 4 - 2, 30, 4, h2); }); }
  else if (pattern === "spiral" || pattern === "trip") each(pattern === "trip" ? 40 : 26, i => { c.strokeStyle = pattern === "trip" ? [a, b, d][i % 3] : i % 2 ? a : b; c.lineWidth = w / 30; c.beginPath(); c.ellipse(w / 2 + Math.sin(i) * 3, h2 / 2 + Math.cos(i * 1.3) * 3, i * w / 34, i * h2 / 38, i * .3, 0, 7); c.stroke(); });
  else if (pattern === "flames") each(2, k => { c.fillStyle = k ? d : b; c.beginPath(); c.moveTo(0, h2); each(17, i => c.lineTo(i * w / 16, h2 - (i % 2 ? .75 - k * .3 : .25 - k * .1) * h2 * (.8 + any() * .3))); c.lineTo(w, h2); c.fill(); });
  else if (pattern === "leopard") each(46, () => { const x = any() * w, y = any() * h2, r = 3 + any() * 5; c.beginPath(); c.arc(x, y, r, any() * 6, 5 + any() * 6); c.lineWidth = 3; c.strokeStyle = b; c.stroke(); });
  else if (pattern === "stars") each(26, i => { c.fillStyle = i % 3 ? b : d; star(any() * w, any() * h2, 4 + any() * 9); });
  else if (pattern === "eyes") each(15, i => { const x = (i % 5 + .5) * w / 5, y = (Math.floor(i / 5) + .5) * h2 / 3; c.fillStyle = b; c.beginPath(); c.ellipse(x, y, w / 13, h2 / 14, 0, 0, 7); c.fill(); c.fillStyle = d; c.beginPath(); c.arc(x + 2, y, w / 32, 0, 7); c.fill(); });
  else if (pattern === "glitch") each(34, i => { c.fillStyle = [b, d, "#fff"][i % 3]; c.fillRect(any() * w * .8, any() * h2, any() * w * .5, 2 + any() * 5); });
  else if (pattern === "foil") each(18, i => { c.globalAlpha = .55; c.beginPath(); c.moveTo(any() * w, any() * h2); c.lineTo(any() * w, any() * h2); c.lineTo(any() * w, any() * h2); c.fill(); c.globalAlpha = 1; });
  else if (pattern === "demiurge") { c.strokeStyle = b; c.lineWidth = 2; each(12, i => { c.beginPath(); c.moveTo(w / 2, h2 * .4); c.lineTo(w / 2 + Math.cos(i * .5236) * w, h2 * .4 + Math.sin(i * .5236) * w); c.stroke(); }); c.fillStyle = b; c.beginPath(); c.arc(w / 2, h2 * .4, w * .12, 0, 7); c.fill(); c.fillStyle = d; c.beginPath(); c.arc(w / 2, h2 * .4, w * .055, 0, 7); c.fill(); }
  else if (pattern === "tape") { c.save(); c.translate(w / 2, h2 / 2); c.rotate(-.7); each(24, i => c.fillRect(-w - h2, (i - 12) * 26, (w + h2) * 2, 13)); c.restore(); }
  else if (pattern === "wood") each(7, i => { c.globalAlpha = .5; c.fillRect(i * w / 7 + any() * 4, 0, 2, h2); c.globalAlpha = 1; });
  else if (pattern === "ruler") each(24, i => c.fillRect(0, i * h2 / 24, i % 4 ? w * .3 : w * .6, 2));
  else if (pattern === "glow") c.fillRect(w * .34, 0, w * .32, h2);
}
