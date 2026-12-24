// The six boxes: names and looks. Prices and odds come from the database (supabase/kist.sql).
export const BOX = {
  "bananendoos": { nl: "Bananendoos", en: "Banana box", about: "Van de straat. Vaak zit er iets in.", color: "#ffb300", mark: "M46 74q16 22 44 12l4 8q-36 16-56-14z" },
  "kleedhok": { nl: "Kleedhok", en: "Changing room", about: "Tenues, schoenen en kapsels voor voetbal.", color: "#e60012", mark: "m54 66 8 4 8-4 16 10-7 13-6-3v18H57V86l-6 3-7-13z" },
  "drukkerij": { nl: "Drukkerijkist", en: "Printer's crate", about: "Platen, proppen en mascottes voor Tegenslag.", color: "#f6f3ec", mark: "m46 66 10-2 3 38-10 2zM70 78l12-6 8 9-5 12-13-1z" },
  "alles-of-niets": { nl: "Alles of Niets", en: "All or Nothing", about: "Bijna altijd niets.", color: "#3a3a3d", mark: "M58 64h14l-3 22h-8zM60 91h10v10H60z" },
  "var-kluis": { nl: "VAR-kluis", en: "VAR vault", about: "Niets gewoons. Na lang terugkijken.", color: "#4fb3ff", mark: "M42 68h46v28H42zM50 75v14h14V75zM72 75v14h9V75z" },
  "demiurg": { nl: "Kist van de Demiurg", en: "Demiurge's chest", about: "Hij kijkt terug.", color: "#c45cff", mark: "M38 84q27-28 54 0-27 26-54 0ZM65 74a10 10 0 1 0 .1 0Z" }
};
export function boxArt(id) {
  const { color, mark } = BOX[id] || BOX.bananendoos, dark = color === "#3a3a3d";
  const body = `<path d="M16 48 118 42 112 116 24 120Z"/><path d="M10 30 122 20 124 44 12 52Z"/>`;
  return `<svg viewBox="0 0 134 134" aria-hidden="true"><g fill="none" stroke-linejoin="round"><g stroke="#050505" stroke-width="16">${body}</g><g stroke="#f6f3ec" stroke-width="8">${body}</g></g><path fill="${color}" d="M16 48 118 42 112 116 24 120Z"/><path fill="${dark ? "#e60012" : "#050505"}" d="M10 30 122 20 124 44 12 52Z"/><path fill="${color}" d="m52 27 26-2 1 22-26 2z"/><path fill="${dark ? "#fff" : "#050505"}" fill-rule="evenodd" d="${mark}"/></svg>`;
}
