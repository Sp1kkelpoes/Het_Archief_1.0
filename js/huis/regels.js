// The rules of the House Games that the page needs to show them. The database decides (supabase/
// huis.sql); the tables are the same in both places.
import { TOWER } from "./eerlijk.js?v=editie-24";

export const TABLES = {"plinko":{"laag-8":[5.5,2.6,1.3,0.8,0.5,0.8,1.3,2.6,5.5],"laag-12":[10,5.5,3,1.8,1.1,0.7,0.5,0.7,1.1,1.8,3,5.5,10],"laag-16":[16,9,5.5,3,2.3,1.5,1,0.7,0.5,0.7,1,1.5,2.3,3,5.5,9,16],"midden-8":[13,3.5,1.3,0.6,0.4,0.6,1.3,3.5,13],"midden-12":[33,11.5,4,2,1,0.6,0.4,0.6,1,2,4,11.5,33],"midden-16":[110,39,15,6.5,2.9,1.4,0.8,0.5,0.4,0.5,0.8,1.4,2.9,6.5,15,39,110],"hoog-8":[29,4.5,1.1,0.4,0.2,0.4,1.1,4.5,29],"hoog-12":[170,31.5,6.5,1.8,0.6,0.3,0.2,0.3,0.6,1.8,6.5,31.5,170],"hoog-16":[1000,179.5,38.5,9.5,2.5,1.2,0.5,0.3,0.2,0.3,0.5,1.2,2.5,9.5,38.5,179.5,1000]},"keno":{"laag-1":[0.5,2.4],"laag-2":[0.5,1.3,3.5],"laag-3":[0,1.1,2.9,7.5],"laag-4":[0,0.7,2.1,5,13],"laag-5":[0,0.5,1.4,3.5,9.5,24],"laag-6":[0,0,1,3.5,7.5,19,52],"laag-7":[0,0,0.8,2.1,5.5,14,37,95],"laag-8":[0,0,0.5,1.5,4,10,26,68,180],"laag-9":[0,0,0.4,1.1,2.8,7.5,19,50,130,330],"laag-10":[0,0,0.3,0.8,2.1,5.5,14,37,96,250,650],"midden-1":[0,4],"midden-2":[0,1.6,6.5],"midden-3":[0,0,5.5,19.5],"midden-4":[0,0,2.6,9,33],"midden-5":[0,0,1.4,5,18,65],"midden-6":[0,0,0,4,14.5,53,190],"midden-7":[0,0,0,2.3,8,29,110,380],"midden-8":[0,0,0,1.3,5,17.5,63,230,820],"midden-9":[0,0,0,0,4,14,51,180,660,2000],"midden-10":[0,0,0,0,2.3,8.5,31,110,400,1420,2000],"hoog-1":[0,4],"hoog-2":[0,1.4,7.5],"hoog-3":[0,0,5,26],"hoog-4":[0,0,2.1,10.5,55],"hoog-5":[0,0,0,7,37,190],"hoog-6":[0,0,0,3,16.5,85,440],"hoog-7":[0,0,0,0,11.5,59,310,1600],"hoog-8":[0,0,0,0,5,29,150,760,2000],"hoog-9":[0,0,0,0,0,21,110,560,2000,2000],"hoog-10":[0,0,0,0,0,10,53,280,1430,2000,2000]}};
export const RISKS = ["laag", "midden", "hoog"];
export const LEVELS = ["makkelijk", "gewoon", "moeilijk", "expert", "meester"];
const cents = value => Math.floor(value * 100 + 1e-6) / 100;
export const towerTimes = (level, k) => (k ? cents(.98 * (TOWER[level][0] / (TOWER[level][0] - TOWER[level][1])) ** k) : 1);
export function mineTimes(mines, k) { let r = .985; for (let i = 0; i < k; i += 1) r *= (25 - i) / (25 - i - mines); return k ? cents(r) : 1; }
export const upgradeChance = (bet, value) => Math.min(.9, .95 * bet / value);
export function hand(cards) {
  let sum = 0, aces = 0;
  for (const card of cards) { const r = card % 13; sum += Math.min(r + 1, 10); if (!r) aces += 1; }
  return aces && sum + 10 <= 21 ? sum + 10 : sum;
}
export const levelOf = wager => Math.floor(Math.sqrt(wager / 100));
export const wagerFor = level => 100 * level * level;
