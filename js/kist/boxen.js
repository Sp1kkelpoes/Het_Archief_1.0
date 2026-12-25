// The boxes: names and looks. What is in them and what they cost comes from the database
// (supabase/kist.sql); boxes made by players come from there completely.
export const BOX = {
  "vuilniszak": { nl: "Vuilniszak", en: "Bin bag", about: "Voor als je bijna niets meer hebt.", color: "#3a3a3d", mark: "M50 66q14-10 28 0l-6 6q18 8 14 26-22 10-44 0-4-18 14-26z" },
  "bananendoos": { nl: "Bananendoos", en: "Banana box", about: "Van de straat. Vaak zit er iets in.", color: "#ffb300", mark: "M46 74q16 22 44 12l4 8q-36 16-56-14z" },
  "schoenendoos": { nl: "Schoenendoos", en: "Shoebox", about: "Alleen schoenen. Soms een paar.", color: "#2a6fdb", mark: "M40 70h16l10 12 24 6v10H40z" },
  "kapsalon": { nl: "Kapsalon", en: "Barber shop", about: "Kapsels. Geen friet, geen kaas.", color: "#ff6fae", mark: "M42 64h46v10H82v24h-6V74h-6v24h-6V74h-6v24h-6V74h-6v24h-4z" },
  "ballenbak": { nl: "Ballenbak", en: "Ball pit", about: "Ballen en strepen voor Tegenslag.", color: "#4fb3ff", mark: "M54 66a10 10 0 1 0 .1 0ZM78 70a10 10 0 1 0 .1 0ZM64 84a10 10 0 1 0 .1 0Z" },
  "kruitvat": { nl: "Kruitvat", en: "Powder keg", about: "Bijna alles is rood. Niet bij roken.", color: "#e60012", mark: "M65 62q16 14 14 26a14 14 0 0 1-28 0q0-8 6-12 0 8 5 8 6-8 3-22z" },
  "kleedhok": { nl: "Kleedhok", en: "Changing room", about: "Tenues, schoenen en kapsels voor voetbal.", color: "#e60012", mark: "m54 66 8 4 8-4 16 10-7 13-6-3v18H57V86l-6 3-7-13z" },
  "drukkerij": { nl: "Drukkerijkist", en: "Printer's crate", about: "Platen, proppen en mascottes voor Tegenslag.", color: "#f6f3ec", mark: "m46 66 10-2 3 38-10 2zM70 78l12-6 8 9-5 12-13-1z" },
  "mutsenmand": { nl: "Mutsenmand", en: "Hat basket", about: "Dingen voor op je hoofd. Of eronder.", color: "#ffb300", mark: "M42 92q0-26 23-26t23 26zM38 94h54v8H38z" },
  "snackbar": { nl: "Snackbar", en: "Chip shop", about: "Frikandellen, kaas en een verse makreel.", color: "#ffb300", mark: "M46 78h38l-5 26H51zM49 60h6v15h-6zM58 56h6v19h-6zM67 60h6v15h-6zM76 57h6v18h-6z" },
  "muntje": { nl: "Kop of Munt", en: "Heads or Tails", about: "Een pet of een aluhoedje. Precies de helft.", color: "#f6f3ec", mark: "M65 62a20 20 0 1 0 .1 0ZM63 70h5v24h-5z" },
  "alles-of-niets": { nl: "Alles of Niets", en: "All or Nothing", about: "Bijna altijd niets.", color: "#3a3a3d", mark: "M58 64h14l-3 22h-8zM60 91h10v10H60z" },
  "tenuekist": { nl: "Tenuekist", en: "Kit chest", about: "Alleen shirts, en geen gewone.", color: "#2f9e44", mark: "m50 62 10 5h10l10-5 14 10-8 13-6-3v20H50V82l-6 3-8-13z" },
  "platenkoffer": { nl: "Platenkoffer", en: "Plate case", about: "Alleen platen, en geen gewone.", color: "#e60012", mark: "m44 64 10-1 2 38-10 1zM60 63h10v38H60zM76 63l10 1-2 38-10-1z" },
  "tien-procent": { nl: "Tien Procent", en: "Ten Per Cent", about: "Negen emmers. En dan een kroon.", color: "#2a6fdb", mark: "M46 66h7v34h-7zM68 65a10 17 0 1 0 .1 0ZM68 73a4 9 0 1 0 .1 0Z" },
  "slagerij": { nl: "Slagerij", en: "Butcher's", about: "Alles komt rood uit de was.", color: "#a30010", mark: "M40 68h40q8 0 8 12v8H56v-6H40zM56 90h8v12h-8z" },
  "gifkast": { nl: "Gifkast", en: "Poison cabinet", about: "Niet likken.", color: "#7bff2b", mark: "M65 60a17 17 0 0 1 9 31v9H56v-9a17 17 0 0 1 9-31zM57 74a5 5 0 1 0 .1 0ZM73 74a5 5 0 1 0 .1 0Z" },
  "var-kluis": { nl: "VAR-kluis", en: "VAR vault", about: "Niets gewoons. Na lang terugkijken.", color: "#4fb3ff", mark: "M42 68h46v28H42zM50 75v14h14V75zM72 75v14h9V75z" },
  "gemaskerd-bal": { nl: "Gemaskerd bal", en: "Masked ball", about: "Hoeden en maskers. Niemand kent je.", color: "#c45cff", mark: "M38 72q27-12 54 0-2 24-18 22-6-2-9-10-3 8-9 10-16 2-18-22zM50 78l12 3-10 5zM80 78l-12 3 10 5z" },
  "duiventil": { nl: "Duiventil", en: "Pigeon loft", about: "Gerrit is thuis.", color: "#8f97a3", mark: "M44 86q4-18 20-18l4-6q10 0 10 9l8 3-8 3q0 15-14 17l-2 8h-6v-8q-10-2-20 2z" },
  "goudkoorts": { nl: "Goudkoorts", en: "Gold rush", about: "Goud, of een pan.", color: "#ffd76a", mark: "M48 84h14l5 14H43zM68 84h14l5 14H63zM58 66h14l5 14H53z" },
  "demiurg": { nl: "Kist van de Demiurg", en: "Demiurge's chest", about: "Hij kijkt terug.", color: "#c45cff", mark: "M38 84q27-28 54 0-27 26-54 0ZM65 74a10 10 0 1 0 .1 0Z" },
  "laatste-oordeel": { nl: "Laatste Oordeel", en: "Last Judgement", about: "Een op tien haalt het. De rest krijgt een pet.", color: "#3a3a3d", mark: "M62 58h6v8h18l8 18a10 10 0 0 1-20 0l6-14H50l6 14a10 10 0 0 1-20 0l8-18h18v36h-8v6h20v-6h-6z" },
  "bankkluis": { nl: "Bankkluis", en: "Bank vault", about: "Episch of beter. Altijd.", color: "#9aa4b0", mark: "M65 60a21 21 0 1 0 .1 0ZM65 68a13 13 0 1 1-.1 0ZM62 76h6v4h6v5h-6v5h-6v-5h-6v-5h6z" },
  "miljonair": { nl: "Miljonairsdoos", en: "Millionaire's box", about: "Legendarisch of mythisch. Meer smaken zijn er niet.", color: "#ffb300", mark: "m65 58 24 20-24 28-24-28zM65 67 52 79l13 15 13-15z" },
  "level-1": { nl: "Levelbox", en: "Level box", about: "", color: "#f6f3ec", mark: "m65 60 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2z" }
};
BOX["level-2"] = { ...BOX["level-1"], color: "#ffb300" }; BOX["level-3"] = { ...BOX["level-1"], color: "#e60012" };
// Every definition that came by from the database, by id.
export const defs = {};
export function define(list) { for (const box of list || []) defs[box.id] = box; }
// The name in the language of the page.
export const boxName = id => looksOf(id)[window.ArchiveI18n?.getLanguage?.() === "en" ? "en" : "nl"];
export const looksOf = id => BOX[id] || (defs[id]?.name ? { nl: defs[id].name, en: defs[id].name, about: "", color: defs[id].color, mark: "M52 74q2-14 14-14 15 0 15 13 0 8-9 12v7h-9V80q9-3 9-8 0-4-6-4-5 0-6 7zM62 96h11v9H62z" } : BOX.bananendoos);
export function boxArt(id) {
  const { color, mark } = looksOf(id), dark = /^#(3|0|1|2)/.test(color) && color !== "#2a6fdb" && color !== "#2f9e44";
  const body = `<path d="M16 48 118 42 112 116 24 120Z"/><path d="M10 30 122 20 124 44 12 52Z"/>`;
  return `<svg viewBox="0 0 134 134" aria-hidden="true"><g fill="none" stroke-linejoin="round"><g stroke="#050505" stroke-width="16">${body}</g><g stroke="#f6f3ec" stroke-width="8">${body}</g></g><path fill="${color}" d="M16 48 118 42 112 116 24 120Z"/><path fill="${dark ? "#e60012" : "#050505"}" d="M10 30 122 20 124 44 12 52Z"/><path fill="${color}" d="m52 27 26-2 1 22-26 2z"/><path fill="${dark ? "#fff" : "#050505"}" fill-rule="evenodd" d="${mark}"/></svg>`;
}
// What is in a box with the chance of each thing, best first: [[item, part of 1]].
export function contents(box, items) {
  if (box.items) return box.items.map((id, i) => [items.find(item => item.id === id), box.weights[i] / 100000]).filter(([item]) => item).sort((a, b) => b[0].value - a[0].value);
  const inside = items.filter(item => box.odds[item.rarity - 1] && (!box.slots || box.slots.includes(item.slot))), size = {};
  inside.forEach(item => { size[item.rarity] = (size[item.rarity] || 0) + 1; });
  return inside.map(item => [item, box.odds[item.rarity - 1] / size[item.rarity] / 100000]).sort((a, b) => b[0].value - a[0].value);
}
