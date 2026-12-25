// Everything you can win. One list for the wardrobe, the boxes, football and pong; the
// database holds the same ids with their rarity and value (supabase/kist.sql is made from
// this file). Football gear is what a footballer wears; the nonsense belongs to pong, where
// it sits on your plate as a mascot. No code runs from here, it is only data.
export const RARITY = [null,
  { nl: "Gewoon", en: "Common", color: "#b9b4a8" }, { nl: "Bijzonder", en: "Uncommon", color: "#ffffff" }, { nl: "Zeldzaam", en: "Rare", color: "#4fb3ff" },
  { nl: "Episch", en: "Epic", color: "#c45cff" }, { nl: "Legendarisch", en: "Legendary", color: "#ffb300" }, { nl: "Mythisch", en: "Mythic", color: "#ff1420" }];
export const SLOTS = { shirt: ["Tenue", "Kit"], schoenen: ["Voetbalschoenen", "Boots"], haar: ["Kapsel", "Hair"], armen: ["Armen", "Arms"], plaat: ["Plaat", "Plate"], prop: ["Bal", "Ball"], spoor: ["Balspoor", "Ball trail"], mascotte: ["Mascotte", "Mascot"] };
export const FOOTBALL = ["shirt", "schoenen", "haar", "armen"], PONG = ["plaat", "prop", "spoor", "mascotte"];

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
export const MASCOTS = { ...HATS, ...BACKS, ...SHOES };

// [id, slot, rarity, value, Dutch, English, look]
const h = (kind, ...colors) => ({ kind, colors });
const p = (pattern, ...colors) => ({ pattern, colors });
const LIST = [
  // Football: your kit is what the whole team wears when you are its captain.
  ["kit-rood", "shirt", 1, 10, "Klassiek rood", "Classic red", p("plain", "#c8102e", W)], ["kit-blauw", "shirt", 1, 11, "Koningsblauw", "Royal blue", p("plain", "#1546b8", W)], ["kit-groen", "shirt", 1, 12, "Flessengroen", "Bottle green", p("plain", "#0f6b3c", W)],
  ["kit-oranje", "shirt", 1, 14, "Oranje", "Orange", p("plain", "#f26a1b", K)], ["kit-strepen", "shirt", 2, 38, "Rood-witte banen", "Red and white stripes", p("stripes", "#d0142c", W)], ["kit-zebra", "shirt", 2, 42, "Zwart-witte banen", "Black and white stripes", p("stripes", W, K)],
  ["kit-hoepel", "shirt", 2, 40, "Groene hoepels", "Green hoops", p("hoops", W, "#12804a")], ["kit-baan", "shirt", 2, 46, "Brede middenbaan", "Centre panel", p("panel", W, "#c8102e")], ["kit-helft", "shirt", 2, 44, "Half om half", "Halves", p("halves", "#7a1230", "#8fc3ea")],
  ["kit-sjerp", "shirt", 3, 125, "Rode sjerp", "Red sash", p("sash", W, "#d0142c")], ["kit-kruis", "shirt", 3, 130, "Geblokt", "Checkered", p("checks", W, "#c8102e")], ["kit-azuur", "shirt", 3, 135, "Azuur verloop", "Azure fade", p("fade", "#0f4fa8", "#63c7f2")],
  ["kit-mouw", "shirt", 3, 120, "Contrastmouwen", "Contrast sleeves", p("sleeves", "#c8102e", W)], ["kit-geo", "shirt", 4, 430, "Uittenue geometrisch", "Geometric away kit", p("geo", "#10243f", "#1fb6a6", "#f2c14e")], ["kit-schaduw", "shirt", 4, 450, "Schaduwstreep", "Shadow stripe", p("stripes", "#17181c", "#26282f")],
  ["kit-zonsop", "shirt", 4, 470, "Zonsopkomst", "Sunrise", p("fade", "#5b1a6e", "#ff8a3c")], ["kit-goudbies", "shirt", 5, 1500, "Zwart met goud", "Black and gold", p("pin", "#101012", G)], ["kit-wit-goud", "shirt", 5, 1600, "Wit met goud", "White and gold", p("pin", "#fbfaf5", "#c9962b")],
  ["kit-kampioen", "shirt", 6, 8000, "Kampioenstenue", "Champions kit", p("foil", "#d9a11d", "#fff1b8")],

  ["schoen-zwart", "schoenen", 1, 10, "Zwart leer", "Black leather", { colors: ["#141414", W] }], ["schoen-wit", "schoenen", 1, 12, "Wit", "White", { colors: ["#f4f4f2", "#30343b"] }], ["schoen-rood", "schoenen", 1, 13, "Rood", "Red", { colors: ["#d0142c", W] }],
  ["schoen-blauw", "schoenen", 2, 40, "Elektrisch blauw", "Electric blue", { colors: ["#1766ff", W] }], ["schoen-geel", "schoenen", 2, 44, "Signaalgeel", "Signal yellow", { colors: ["#e8f000", K] }], ["schoen-mint", "schoenen", 3, 130, "Mint", "Mint", { colors: ["#4fe0b5", "#0c3b34"] }],
  ["schoen-roze", "schoenen", 3, 140, "Felroze", "Hot pink", { colors: ["#ff3d8b", W] }], ["schoen-chroom", "schoenen", 4, 440, "Chroom", "Chrome", { colors: ["#cfd5dc", "#5b636e"] }], ["schoen-paars", "schoenen", 4, 420, "Ultraviolet", "Ultraviolet", { colors: ["#6a2cff", "#d6ff3d"] }],
  ["schoen-goud", "schoenen", 5, 1450, "Gouden schoenen", "Golden boots", { colors: ["#dba520", "#fff1b8"] }], ["schoen-zwartgoud", "schoenen", 6, 7800, "Zwart goud", "Black gold", { colors: ["#0c0c0d", "#ffcf4a"] }],

  ["haar-kort", "haar", 1, 10, "Kort", "Short", h("kort")], ["haar-fade", "haar", 1, 12, "Opgeschoren", "Fade", h("fade")], ["haar-kaal", "haar", 1, 11, "Kaal", "Shaved", h("kaal")], ["haar-krul", "haar", 2, 40, "Krullen", "Curls", h("krul", "#1a1411")],
  ["haar-lang", "haar", 2, 42, "Lang", "Long", h("lang", "#6b4226")], ["haar-knot", "haar", 2, 45, "Knot", "Bun", h("knot", "#3b2416")], ["haar-band", "haar", 3, 125, "Haarband", "Headband", h("band", "#3b2416", W)], ["haar-kuif", "haar", 3, 130, "Kuif", "Quiff", h("kuif", "#c79a4b")],
  ["haar-vlechten", "haar", 4, 430, "Vlechten", "Braids", h("vlechten", "#0e0b0a")], ["haar-hanenkam", "haar", 4, 410, "Hanenkam", "Mohawk", h("hanenkam", "#1a1411")], ["haar-platina", "haar", 5, 1400, "Platinablond", "Platinum blond", h("kuif", "#f3ead0")],

  ["arm-polsband", "armen", 1, 13, "Polsbanden", "Wristbands", h("polsband", W)], ["arm-zwart", "armen", 1, 14, "Zwart ondershirt", "Black undershirt", h("ondershirt", "#17181c")], ["arm-wit", "armen", 2, 38, "Wit ondershirt", "White undershirt", h("ondershirt", "#f4f4f2")],
  ["arm-handschoen", "armen", 2, 46, "Winterhandschoenen", "Winter gloves", h("handschoenen", K)], ["arm-aanvoerder", "armen", 4, 480, "Aanvoerdersband", "Captain's armband", h("aanvoerder", "#ffd400", K)], ["arm-goud", "armen", 5, 1500, "Gouden aanvoerdersband", "Golden armband", h("aanvoerder", "#dba520", "#fff1b8")],

  // Pong: the nonsense.
  ["plaat-rood", "plaat", 1, 12, "Rode plaat", "Red plate", p("plain", R, W)], ["plaat-streep", "plaat", 1, 14, "Afzetlint", "Barrier tape", p("tape", W, R)], ["plaat-hout", "plaat", 2, 36, "Snijplank", "Chopping board", p("wood", "#c98f4e", T)],
  ["plaat-blok", "plaat", 2, 40, "Dambord", "Chessboard", p("checks", W, K)], ["plaat-friet", "plaat", 3, 120, "Eén frietje", "One single fry", p("plain", G, O)], ["plaat-lat", "plaat", 3, 135, "Liniaal van de juf", "Teacher's ruler", p("ruler", G, K)],
  ["plaat-neon", "plaat", 4, 450, "Neonbuis", "Neon tube", p("glow", "#ff2bd6", W)], ["plaat-goud", "plaat", 5, 1500, "Goudstaaf", "Gold bar", p("foil", G, "#fff1b8")], ["plaat-zwaard", "plaat", 6, 7500, "Zwaard van de Drukpers", "Sword of the Press", p("glow", R, G)],
  ["prop-rood", "prop", 1, 12, "Rode prop", "Red paper ball", { kind: "wad", colors: [R, K] }], ["prop-kaas", "prop", 2, 44, "Blokje kaas", "Cube of cheese", { kind: "cheese", colors: [G, O] }], ["prop-bal", "prop", 2, 38, "Voetbal", "Football", { kind: "football", colors: [W, K] }],
  ["prop-oog", "prop", 3, 145, "Oogbal", "Eyeball", { kind: "eye", colors: [W, R] }], ["prop-duif", "prop", 3, 130, "Ei van Gerrit", "Gerrit's egg", { kind: "egg", colors: ["#e9f2f5", "#8f97a3"] }], ["prop-ster", "prop", 4, 460, "Ninjaster", "Throwing star", { kind: "star", colors: [W, R] }],
  ["prop-gehakt", "prop", 4, 400, "Gehaktbal", "Meatball", { kind: "meat", colors: [T, "#8a5a3a"] }], ["prop-zon", "prop", 5, 1550, "Kleine zon", "Small sun", { kind: "sun", colors: [G, R] }],
  ["spoor-rood", "spoor", 1, 14, "Rode streep", "Red streak", { colors: [R] }], ["spoor-inkt", "spoor", 2, 42, "Inktspoor", "Ink trail", { colors: [K, W] }], ["spoor-vuur", "spoor", 3, 140, "Vuur", "Fire", { colors: [R, O, G] }],
  ["spoor-ijs", "spoor", 3, 125, "Bevroren sloot", "Frozen ditch", { colors: ["#bdf0ff", B] }], ["spoor-kermis", "spoor", 4, 440, "Kermis", "Funfair", { colors: [R, G, N, B, P] }], ["spoor-goud", "spoor", 5, 1400, "Belastingteruggave", "Tax refund", { colors: [G, "#fff1b8"] }],
  ["pet-rood", "mascotte", 1, 12, "Rode pet", "Red cap", h("pet", R, K)], ["pet-wit", "mascotte", 1, 10, "Pet van niemand", "Nobody's cap", h("pet", W, "#8d8980")], ["muts-grijs", "mascotte", 1, 14, "Muts van oma", "Grandma's beanie", h("muts", "#8d8980", W)],
  ["muts-oranje", "mascotte", 1, 16, "Verliezersmuts", "Loser's beanie", h("muts", O, B)], ["emmer-blauw", "mascotte", 1, 18, "Emmer", "Bucket", h("emmer", B)], ["krant", "mascotte", 2, 34, "Krantenhoed", "Newspaper hat", h("krant")],
  ["pion", "mascotte", 2, 45, "Pion van de A7", "Cone from the motorway", h("pion")], ["pot", "mascotte", 2, 40, "Pannetje", "Saucepan", h("pot", S)], ["helm", "mascotte", 2, 48, "Bouwhelm", "Hard hat", h("helm", G, R)],
  ["lamp", "mascotte", 2, 52, "Lampenkap (aan)", "Lampshade (on)", h("lamp", "#e8c9a0")], ["propeller", "mascotte", 3, 120, "Propellerpet", "Propeller cap", h("propeller", B, R)], ["cactus", "mascotte", 3, 130, "Cactus Kees", "Kevin the Cactus", h("cactus")],
  ["hoge-hoed", "mascotte", 3, 145, "Hoge hoed van de notaris", "Notary's top hat", h("hoge", K, R)], ["vis", "mascotte", 3, 110, "Verse makreel", "Fresh mackerel", h("vis", "#5d8aa8")], ["folie", "mascotte", 3, 160, "Aluhoedje", "Tinfoil hat", h("folie")],
  ["rooster", "mascotte", 4, 420, "Broodrooster", "Toaster", h("rooster")], ["duif", "mascotte", 4, 460, "Gerrit zelf", "Gerrit himself", h("duif")], ["frituur", "mascotte", 4, 380, "Frietje oorlog", "Bag of fries", h("frituur")],
  ["hoorns", "mascotte", 4, 440, "Hoorns van de VAR", "Horns of the VAR", h("hoorns", R)], ["dievenmasker", "mascotte", 4, 520, "Inbrekersmasker", "Burglar's mask", h("masker", W, K)], ["krans", "mascotte", 5, 1400, "Heilige Rotonde", "Holy Roundabout", h("heiligenkrans", G)],
  ["kroon", "mascotte", 5, 1600, "Kroon van Munnekezijl", "Crown of Munnekezijl", h("kroon", G, R)], ["tv", "mascotte", 5, 1500, "Zendermast-hoofd", "Broadcast head", h("tv")], ["oog", "mascotte", 5, 1750, "Het Oog", "The Eye", h("oog")],
  ["bliksem", "mascotte", 5, 1300, "Kortsluiting", "Short circuit", h("bliksem", G)], ["jaldabaoth", "mascotte", 6, 9000, "Hoofd van Jaldabaoth", "Head of Yaldabaoth", h("jaldabaoth")], ["klomp", "mascotte", 2, 46, "Klompen", "Clogs", h("klomp", G)],
  ["slof", "mascotte", 2, 40, "Konijnensloffen", "Bunny slippers", h("slof", P)], ["flippers", "mascotte", 3, 130, "Zwemvliezen", "Flippers", h("flippers", N)], ["skates", "mascotte", 3, 140, "Rolschaatsen", "Roller skates", h("skates", R, K)],
  ["brood-schoen", "mascotte", 4, 470, "Twee hele witten", "Two loaves of bread", h("brood")], ["veer", "mascotte", 4, 410, "Springveren", "Spring shoes", h("veer", B)], ["ballon", "mascotte", 2, 44, "Ballon van de opening", "Opening-day balloon", h("ballon", R)],
  ["klok", "mascotte", 3, 150, "Stationsklok", "Station clock", h("klok")], ["frikandel", "mascotte", 3, 155, "Frikandel XXL", "Sausage XXL", h("frikandel")], ["nietmachine", "mascotte", 4, 490, "Nietmachine der Waarheid", "Stapler of Truth", h("nietmachine")],
  ["jetpack", "mascotte", 4, 510, "Jetpack (leeg)", "Jetpack (empty)", h("jetpack")], ["vleugels", "mascotte", 5, 1600, "Vleugels van Gerrit", "Wings of Gerrit", h("vleugels", W)], ["armen", "mascotte", 6, 8500, "Zes armen te veel", "Six arms too many", h("armen")],
  // The second load, for the shop and the new boxes.
  ["kit-wijn", "shirt", 1, 12, "Wijnvlek", "Wine stain", p("plain", "#5e1224", W)], ["kit-geel", "shirt", 1, 13, "Gele kaart", "Yellow card", p("plain", "#f2d21b", K)], ["kit-grijs", "shirt", 1, 10, "Regenwolk", "Rain cloud", p("plain", "#7b8088", W)],
  ["kit-wesp", "shirt", 2, 44, "Wesp", "Wasp", p("stripes", "#ffcc00", K)], ["kit-suiker", "shirt", 2, 40, "Zuurstok", "Candy cane", p("hoops", W, "#ff5c9a")], ["kit-inkt", "shirt", 2, 47, "Half inkt, half papier", "Half ink, half paper", p("halves", W, K)],
  ["kit-tape", "shirt", 2, 42, "Afgezet terrein", "Restricted area", p("tape", G, K)], ["kit-bloed", "shirt", 3, 140, "Niet meer wit", "No longer white", p("fade", W, "#a30010")], ["kit-gif", "shirt", 3, 128, "Gifdambord", "Toxic checks", p("checks", K, "#7bff2b")],
  ["kit-nacht", "shirt", 3, 132, "Nachtdienst", "Night shift", p("sash", "#0b1026", "#c9d4ff")], ["kit-plank", "shirt", 3, 122, "Van sloophout", "Reclaimed wood", p("wood", "#a8713a", "#5b3717")], ["kit-lava", "shirt", 4, 455, "Lava", "Lava", p("geo", "#2a0505", "#ff3b0a", G)],
  ["kit-neon", "shirt", 4, 440, "Neonstreep", "Neon pinstripe", p("pin", "#08080c", "#00ffd5")], ["kit-kermis", "shirt", 4, 425, "Kermistent", "Circus tent", p("stripes", "#ffd400", "#e6007a")], ["kit-zilver", "shirt", 5, 1450, "Zilverpapier", "Silver foil", p("foil", "#9aa4b0", "#ffffff")],
  ["kit-gifgoud", "shirt", 5, 1700, "Vloeibaar goud", "Liquid gold", p("fade", "#fff1b8", "#b87400")], ["kit-robijn", "shirt", 6, 8800, "Robijnenhemd", "Ruby shirt", p("foil", "#a3001b", "#ff8c9b")],
  ["schoen-bruin", "schoenen", 1, 11, "Opa's leren", "Grandpa's leathers", { colors: ["#6b4226", W] }], ["schoen-grijs", "schoenen", 1, 10, "Gymzaal", "Gym hall", { colors: ["#8d9299", W] }], ["schoen-oranje", "schoenen", 2, 42, "Fel oranje", "Bright orange", { colors: ["#ff6a00", K] }],
  ["schoen-groen", "schoenen", 2, 38, "Kikkergroen", "Frog green", { colors: ["#3bb54a", W] }], ["schoen-turkoois", "schoenen", 3, 128, "Zwembad", "Swimming pool", { colors: ["#19c3c9", W] }], ["schoen-bloed", "schoenen", 3, 145, "Slagersschoenen", "Butcher's boots", { colors: ["#7d0010", W] }],
  ["schoen-gif", "schoenen", 4, 460, "Kernafval", "Nuclear waste", { colors: ["#a6ff00", K] }], ["schoen-inkt", "schoenen", 4, 430, "Door de inkt gelopen", "Stepped in ink", { colors: ["#050507", "#e60012"] }], ["schoen-ijs", "schoenen", 5, 1550, "Diepvries", "Deep freeze", { colors: ["#dff6ff", "#69c8ff"] }],
  ["schoen-robijn", "schoenen", 6, 8300, "Robijnen schoentjes", "Ruby slippers", { colors: ["#d4002a", "#ffd2da"] }],
  ["haar-blond", "haar", 1, 13, "Kort blond", "Short blond", h("kort", "#d8b45a")], ["haar-rood", "haar", 2, 43, "Rode krullen", "Red curls", h("krul", "#9c3513")], ["haar-grijs", "haar", 2, 38, "Opa", "Grandpa", h("fade", "#b9bcc2")], ["haar-blondlang", "haar", 3, 132, "Lang en blond", "Long and blond", h("lang", "#e2c06a")],
  ["haar-zilverknot", "haar", 3, 126, "Zilveren knot", "Silver bun", h("knot", "#c4cad3")], ["haar-roze", "haar", 4, 420, "Suikerspin", "Candyfloss", h("krul", "#ff7ac0")], ["haar-groen", "haar", 4, 450, "Groene hanenkam", "Green mohawk", h("hanenkam", "#35d14c")], ["haar-inkt", "haar", 4, 435, "Rode hanenkam", "Red mohawk", h("hanenkam", "#e60012")],
  ["haar-goud", "haar", 5, 1600, "Gouden vlechten", "Golden braids", h("vlechten", "#ffc933")], ["haar-vuur", "haar", 6, 7600, "In de fik", "On fire", h("kuif", "#ff4a00")],
  ["arm-rood", "armen", 1, 12, "Rode polsbanden", "Red wristbands", h("polsband", R)], ["arm-blauw", "armen", 2, 40, "Blauw ondershirt", "Blue undershirt", h("ondershirt", "#1766ff")], ["arm-afwas", "armen", 3, 120, "Afwashandschoenen", "Washing-up gloves", h("handschoenen", "#ffd400")],
  ["arm-bloed", "armen", 4, 445, "Rood tot de ellebogen", "Red to the elbows", h("ondershirt", "#a30010")], ["arm-zilver", "armen", 5, 1400, "Zilveren aanvoerdersband", "Silver captain's armband", h("aanvoerder", "#dfe5ec", K)],
  ["plaat-groen", "plaat", 1, 12, "Groene plaat", "Green plate", p("plain", N, W)], ["plaat-blauw", "plaat", 1, 13, "Blauwe plaat", "Blue plate", p("plain", B, W)], ["plaat-wesp", "plaat", 2, 42, "Gevarenzone", "Danger zone", p("tape", G, K)], ["plaat-suiker", "plaat", 2, 38, "Zuurstok", "Candy cane", p("hoops", W, R)],
  ["plaat-gif", "plaat", 3, 130, "Rattengif", "Rat poison", p("checks", "#7bff2b", K)], ["plaat-dusk", "plaat", 3, 125, "Avondlucht", "Evening sky", p("fade", "#2b1a55", "#ff7a59")], ["plaat-lava", "plaat", 4, 440, "Lavabrok", "Lump of lava", p("geo", "#2a0505", "#ff3b0a", G)],
  ["plaat-ijs", "plaat", 4, 455, "IJspegel", "Icicle", p("glow", "#69c8ff", W)], ["plaat-zilver", "plaat", 5, 1400, "Zilveren dienblad", "Silver tray", p("foil", "#9aa4b0", W)], ["plaat-bloed", "plaat", 5, 1650, "Hakblok", "Butcher's block", p("wood", "#8f0014", "#ff5a6b")],
  ["prop-blauw", "prop", 1, 12, "Blauwe prop", "Blue paper ball", { kind: "wad", colors: [B, W] }], ["prop-geel", "prop", 1, 13, "Plakbriefje", "Sticky note", { kind: "wad", colors: ["#ffe34d", K] }], ["prop-tennis", "prop", 2, 41, "Gele bal", "Yellow ball", { kind: "football", colors: ["#d8f000", W] }],
  ["prop-schimmel", "prop", 3, 128, "Schimmelkaas", "Blue cheese", { kind: "cheese", colors: ["#eef3e2", "#3f7f73"] }], ["prop-kater", "prop", 3, 140, "Kattenoog", "Cat's eye", { kind: "eye", colors: ["#d6ff5c", "#1c5c2b"] }], ["prop-maan", "prop", 4, 450, "Kleine maan", "Small moon", { kind: "egg", colors: ["#e6e8ef", "#aab0c0"] }],
  ["prop-goudprop", "prop", 5, 1450, "Gouden prop", "Golden paper ball", { kind: "wad", colors: [G, "#fff1b8"] }], ["prop-zwart", "prop", 6, 8200, "Zwarte zon", "Black sun", { kind: "sun", colors: [K, R] }],
  ["spoor-groen", "spoor", 1, 13, "Groene streep", "Green streak", { colors: [N] }], ["spoor-roze", "spoor", 2, 40, "Kauwgom", "Chewing gum", { colors: [P, W] }], ["spoor-gif", "spoor", 3, 132, "Slakkenspoor", "Slug trail", { colors: ["#7bff2b", "#1c5c2b"] }],
  ["spoor-bloed", "spoor", 4, 460, "Bloedspoor", "Trail of blood", { colors: ["#a30010", R] }], ["spoor-nacht", "spoor", 5, 1500, "Melkweg", "Milky Way", { colors: ["#1a1040", "#7a5cff", W] }], ["spoor-alles", "spoor", 6, 7900, "Alle kleuren tegelijk", "Every colour at once", { colors: [R, O, G, N, B, "#7a5cff", P] }],
  ["pet-zwart", "mascotte", 1, 13, "Zwarte pet", "Black cap", h("pet", K, R)], ["muts-rood", "mascotte", 1, 15, "Kabouter", "Gnome", h("muts", R, W)], ["emmer-rood", "mascotte", 1, 12, "Brandemmer", "Fire bucket", h("emmer", R)], ["klomp-rood", "mascotte", 2, 44, "Rode klompen", "Red clogs", h("klomp", R)],
  ["helm-wit", "mascotte", 2, 46, "Helm van de opzichter", "Supervisor's hard hat", h("helm", W, B)], ["ballon-zwart", "mascotte", 3, 125, "Rouwballon", "Funeral balloon", h("ballon", K)], ["hoge-wit", "mascotte", 3, 150, "Hoed van de goochelaar", "Magician's hat", h("hoge", W, K)], ["lamp-rood", "mascotte", 3, 128, "Lampenkap (stuk)", "Lampshade (broken)", h("lamp", "#a30010")],
  ["slof-zwart", "mascotte", 3, 135, "Vampiersloffen", "Vampire slippers", h("slof", K)], ["vis-goud", "mascotte", 4, 480, "Goudvis", "Goldfish", h("vis", O)], ["masker-rood", "mascotte", 4, 500, "Rood masker", "Red mask", h("masker", R, K)], ["pot-goud", "mascotte", 4, 430, "Gouden pan", "Golden saucepan", h("pot", G)],
  ["hoorns-goud", "mascotte", 5, 1500, "Gouden hoorns", "Golden horns", h("hoorns", G)], ["hoge-goud", "mascotte", 5, 1650, "Hoed van de bankier", "Banker's hat", h("hoge", G, K)], ["vleugels-zwart", "mascotte", 5, 1700, "Kraaienvleugels", "Crow wings", h("vleugels", K)],
  ["kroon-zwart", "mascotte", 6, 8800, "Kroon van niemand", "Nobody's crown", h("kroon", K, R)], ["vleugels-goud", "mascotte", 6, 9500, "Vleugels van goud", "Wings of gold", h("vleugels", G)]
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
  c.fillStyle = a; c.fillRect(0, 0, w, h2);
  c.fillStyle = b;
  if (pattern === "stripes") each(8, i => c.fillRect(i * w / 8, 0, w / 16, h2));
  else if (pattern === "hoops") each(4, i => c.fillRect(0, (i + .3) * h2 / 4, w, h2 / 8));
  else if (pattern === "panel") { c.fillRect(w * .4, 0, w * .2, h2); c.fillRect(0, 0, w * .1, h2); c.fillRect(w * .9, 0, w * .1, h2); }
  else if (pattern === "halves") c.fillRect(w * .5, 0, w * .5, h2);
  else if (pattern === "fade") { const g = c.createLinearGradient(0, 0, 0, h2); g.addColorStop(.1, a); g.addColorStop(.95, b); c.fillStyle = g; c.fillRect(0, 0, w, h2); }
  else if (pattern === "sleeves") c.fillRect(0, 0, w, h2 * .1);
  else if (pattern === "pin") { each(16, i => c.fillRect(i * w / 16, 0, Math.max(1.5, w / 130), h2)); c.fillRect(0, 0, w, h2 * .07); c.fillRect(0, h2 * .93, w, h2 * .07); }
  else if (pattern === "geo") each(60, i => { c.fillStyle = i % 4 ? b : d; c.globalAlpha = i % 3 ? .35 : .9; const x = i % 10 * w / 10, y = Math.floor(i / 10) * h2 / 6; c.beginPath(); c.moveTo(x, y + (i % 2) * h2 / 6); c.lineTo(x + w / 10, y + h2 / 12); c.lineTo(x, y + h2 / 6 * (1 - i % 2)); c.fill(); c.globalAlpha = 1; });
  else if (pattern === "sash") { c.save(); c.translate(w / 2, h2 / 2); c.rotate(.7); c.fillRect(-w, -h2 * .09, w * 2, h2 * .18); c.restore(); }
  else if (pattern === "checks") each(64, i => { if ((i + Math.floor(i / 8)) % 2) c.fillRect(i % 8 * w / 8, Math.floor(i / 8) * h2 / 8, w / 8 + 1, h2 / 8 + 1); });
  else if (pattern === "foil") each(18, i => { c.globalAlpha = .55; c.beginPath(); c.moveTo(any() * w, any() * h2); c.lineTo(any() * w, any() * h2); c.lineTo(any() * w, any() * h2); c.fill(); c.globalAlpha = 1; });
  else if (pattern === "tape") { c.save(); c.translate(w / 2, h2 / 2); c.rotate(-.7); each(24, i => c.fillRect(-w - h2, (i - 12) * 26, (w + h2) * 2, 13)); c.restore(); }
  else if (pattern === "wood") each(7, i => { c.globalAlpha = .5; c.fillRect(i * w / 7 + any() * 4, 0, 2, h2); c.globalAlpha = 1; });
  else if (pattern === "ruler") each(24, i => c.fillRect(0, i * h2 / 24, i % 4 ? w * .3 : w * .6, 2));
  else if (pattern === "glow") c.fillRect(w * .34, 0, w * .32, h2);
}

/* The ball of TEGENSLAG, for the field and the wardrobe ------------------------------------ */
export function paintBall(c, { kind, colors: [a, b] }, x, y, r, spin = 0, edge = "#050505") {
  const path = points => { c.beginPath(); points.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); };
  const round = (n, size) => Array.from({ length: n }, (_, i) => { const q = i / n * Math.PI * 2, s = size(i) * r; return [Math.cos(q) * s, Math.sin(q) * s]; });
  const dot = (px, py, s, color) => { c.fillStyle = color; c.beginPath(); c.arc(px * r, py * r, s * r, 0, 7); c.fill(); };
  c.save(); c.translate(x, y); c.rotate(spin); c.lineJoin = "round";
  const body = kind === "cheese" ? [[-1, -.8], [1.1, -.3], [1, .9], [-1, .9]].map(([px, py]) => [px * r, py * r]) : kind === "star" ? round(8, i => (i % 2 ? .5 : 1.45)) : kind === "sun" ? round(20, i => (i % 2 ? .95 : 1.4))
    : kind === "egg" ? round(20, i => 1 + .28 * Math.max(0, Math.cos(i / 20 * Math.PI * 2))) : kind === "wad" || kind === "meat" ? round(11, i => [1.12, .94, 1.05, .9, 1.1, .97, 1.08, .88, 1.06, .95, 1.02][i]) : round(24, () => 1.05);
  path(body); c.lineWidth = Math.max(4, r * .4); c.strokeStyle = edge; c.stroke(); c.fillStyle = a; c.fill();
  if (kind === "cheese") { dot(-.4, .1, .24, b); dot(.35, .35, .3, b); dot(.3, -.15, .13, b); }
  else if (kind === "football") { dot(0, 0, .4, b); for (let i = 0; i < 5; i += 1) dot(Math.cos(i * 1.257) * .88, Math.sin(i * 1.257) * .88, .22, b); }
  else if (kind === "eye") { dot(.2, 0, .6, b); dot(.32, 0, .3, "#050505"); dot(.45, -.14, .1, "#fff"); }
  else if (kind === "egg") { dot(-.3, -.35, .14, b); dot(.3, .25, .18, b); dot(.6, -.3, .1, b); dot(-.4, .4, .1, b); }
  else if (kind === "star") { dot(0, 0, .28, b); }
  else if (kind === "sun") { dot(0, 0, .72, b); dot(-.18, -.12, .28, a); }
  else { c.fillStyle = b; path([body[0], body[2], [0, 0]]); c.fill(); path([body[5], body[7], [2, 0]]); c.fill(); }
  c.restore();
}
