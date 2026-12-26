// Who is called what on the pitch. The same names in the match, on the channel and in the papers.
import { STARS } from "./voetbal-gek.js?v=editie-30";

export const HOUSE = [null, { name: "Archief FC", short: "ARC", pattern: "stripes", c1: "#c8102e", c2: "#a80c25" }, { name: "Sporting Noord", short: "SPN", pattern: "panel", c1: "#f4f4f1", c2: "#1b2a4a" }];
export const NAMES = ["Van Dalen", "Bakker", "De Wit", "Mulder", "Janssen", "Visser", "Hendriks", "El Amrani", "Vermeer", "Okafor", "Smit",
  "Brouwer", "Kuipers", "Van Leeuwen", "Dekker", "Postma", "Yildiz", "Hoekstra", "Maas", "Silva", "Verhoeven", "Mensah"];
// The names a club gave its players go first, then the members who are not here. ranked: who gets a member.
const RANKED = [9, 8, 10, 6, 5, 7, 2, 3, 1, 4];
export function rosterOf(clubs, { stars = false, here = new Set() } = {}) {
  const roster = [...NAMES]; if (stars) for (const i in STARS) roster[i] = STARS[i];
  [1, 2].forEach(team => {
    const club = clubs?.[team - 1], first = (team - 1) * 11; if (!club) return;
    club.squad?.filter(name => !here.has(name)).forEach((name, k) => { if (RANKED[k]) roster[first + RANKED[k]] = name; });
    club.names?.forEach((name, k) => { if (name && k < 11) roster[first + k] = name; });
  });
  return roster;
}
