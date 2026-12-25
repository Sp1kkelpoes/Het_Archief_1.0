// Press play in the wardrobe, and your own player dances on the beat of a song from the library.
// Only you hear it, and as long as it plays everything else on the site is silent for you.
import { DANCE } from "../games/lijf.js?v=editie-26";
import { settings } from "../games/voetbal-instel.js?v=editie-26";
import { beatAt, listenTo } from "./maat.js?v=editie-26";
import { MATEN, STIL } from "./maten.js?v=editie-26";

const VOLUME = .75, calm = window.matchMedia("(prefers-reduced-motion: reduce)");
export const STYLES = [["mix", "Alles"], ["step", "Stap"], ["roof", "Dak eraf"], ["kick", "Schop"], ["wave", "Golf"], ["spin", "Helikopter"], ["fit", "Spasme + schuim"], ["heart", "Hartaanval"], ["gore", "Gore"], ["knife", "Botermes"]];

/* Songs ------------------------------------------------------------------------------------------------------- */
const rank = new Map(Object.keys(MATEN).map((name, i) => [name, i])), fileOf = song => song.path.replace(/^music\//, "");
export const titleOf = song => MATEN[fileOf(song)]?.[0] || (song.name || fileOf(song)).replace(/\.\w+$/, "").replace(/^\d{9,}-[0-9a-f]+-/, "").replace(/-+/g, " ").trim();
// Jealousy first, then what is best to dance to, then whatever was added since.
export const songs = () => (window.ArchiveApp?.getSongs() || []).filter(song => !STIL.has(fileOf(song))).sort((a, b) => (rank.get(fileOf(a)) ?? 999) - (rank.get(fileOf(b)) ?? 999)).map(song => ({ path: song.path, url: song.url, title: titleOf(song) }));
// All of them, also what nobody dances to (js/games: SLAGWERK plays anything).
export const library = () => (window.ArchiveApp?.getSongs() || []).map(song => ({ path: song.path, url: song.url, title: titleOf(song), odd: STIL.has(fileOf(song)), rank: rank.get(fileOf(song)) ?? 999 })).sort((a, b) => a.odd - b.odd || a.rank - b.rank || a.title.localeCompare(b.title));
const heard = new Map();
async function beatOf(song) {
  const known = MATEN[fileOf(song)];
  if (known) return { marks: [[0, known[2]], [1, known[2] + 60 / known[1]]], mood: known[3] };
  if (!heard.has(song.path)) heard.set(song.path, listenTo(song.url).catch(error => { heard.delete(song.path); throw error; }));
  return heard.get(song.path);
}

/* Playing ----------------------------------------------------------------------------------------------------- */
let audio = null, style = "mix", on = false, told = () => {}, picked = null, song = null, beats = null, plan = [], turn = 0, since = 0, luck = 0;
export const playing = () => on;
export const chosen = () => (allowed(style) ? style : "mix");
export const listening = () => on && !beats;
export const current = () => picked || songs()[0] || null;
export const listen = call => { told = call; };
// Not the ones with blood for who switched that off.
export const allowed = id => settings.look.gore > 0 || !["gore", "knife"].includes(id);
export function choose(name) { style = name; since = on && beats ? Math.max(0, Math.ceil(place())) : 0; luck = 1 + Math.random() * 50; told(); }
export function pick(next) { picked = next; told(); return on ? play() : Promise.resolve(true); }
const place = () => beatAt(beats.marks, audio.currentTime);
export async function play() {
  const mine = turn += 1, next = current();
  if (!next) return "none";
  if (!audio) {
    audio = new Audio(); audio.volume = VOLUME; audio.preload = "auto";
    audio.addEventListener("ended", stop);
    // Headphones pulled out, or the pause key on the keyboard.
    audio.addEventListener("pause", () => { if (on && !audio.ended && audio.dataset.path === song?.path) stop(); });
  }
  // Pressing play is asking for sound.
  window.ArchiveSound?.setMuted(false);
  on = true; beats = null; since = 0; luck = 1 + Math.random() * 50; window.ArchiveSound?.solo(true); audio.muted = false;
  audio.dataset.path = ""; song = next; audio.src = next.url; told();
  // The beat of a new song has to be found first; the music does not wait for that.
  beatOf(next).then(found => { if (mine !== turn || !on) return; if (!found) throw new Error("geen maat"); beats = found; plan = routine(found.mood); told(); })
    .catch(error => { if (mine !== turn || !on) return; console.warn("Maat:", error); stop(); window.ArchiveApp?.toast("In dit nummer is geen maat te vinden."); });
  try { await audio.play(); if (mine === turn) audio.dataset.path = next.path; } catch (error) { if (mine === turn && on) { console.warn("Dans:", error); stop(); return "failed"; } }
  if (!on) audio.pause();
  return true;
}
export function stop() {
  if (!on) return;
  on = false; turn += 1; audio?.pause(); window.ArchiveSound?.solo(false); told();
}
window.addEventListener("archive:mute-changed", () => { if (audio) audio.muted = !!window.ArchiveSound?.isMuted(true); });
window.addEventListener("pagehide", stop);

/* What to dance ----------------------------------------------------------------------------------------------- */
// How many times sixteen beats a number takes.
const LONG = { heart: 2, gore: 2, knife: 3.5 };
// Everything, in a new order every time: small moves where the song is quiet, large ones where it is loud,
// and in between something that goes wrong. No blood for who switched it off on the football pitch.
function routine(mood) {
  const deal = list => list.map(item => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item), out = [];
  let wrong = [], last = "";
  for (let at = 0, n = 0; at < 90; n += 1) {
    let name;
    if (n % 3 === 2) { if (!wrong.length) wrong = deal(["fit", "heart", ...(settings.look.gore > 0 ? ["gore", "knife"] : [])]); name = wrong.pop(); }
    else { const level = Number(mood?.[Math.floor(at)] ?? 6), fits = level < 5 ? ["wave", "step"] : ["step", "roof", "kick", "wave", "spin"]; name = deal(fits.filter(item => item !== last))[0]; }
    out.push({ name, from: at * 16 }); last = name; at += LONG[name] || 1;
  }
  return out;
}
// Which limbs are gone after so many beats of gore; every round in another order.
function lost(b) {
  const round = Math.floor(b / 32), c = b % 32, order = [1, 2, 4, 8].map(bit => { const v = Math.sin(bit * 91.7 + (luck + round) * 47.3) * 43758.5; return [v - Math.floor(v), bit]; }).sort((x, y) => x[0] - y[0]);
  if (c >= 30) return 0;
  return order.reduce((mask, [, bit], i) => (c >= 6 + i * 4 ? mask | bit : mask), c >= 23 ? 16 : 0);
}
// Every frame: which move, how many beats into it, and what goes wrong meanwhile.
export function now() {
  if (!on) return null;
  if (!beats) return { dance: calm.matches ? DANCE.step : DANCE.wave, beat: audio.currentTime * 1.6 };
  const beat = Math.max(0, place()); let name = chosen(), b = Math.max(0, beat - since);
  if (calm.matches) name = "step";
  else if (name === "mix") { const part = plan.findLast(item => item.from <= beat) || plan[0]; name = part.name; b = beat - part.from; }
  const step = { dance: DANCE[name], beat: b, luck };
  if (name === "fit") { step.foam = true; step.jolt = .8; }
  if (name === "heart") { const c = b % 32; step.foam = c > 18 && c < 29; step.jolt = c > 20 && c < 29 && b % 1 < .35 ? 1.1 : 0; }
  if (name === "gore") { step.cut = lost(b); step.jolt = b % 4 < 1 && step.cut ? .9 : 0; step.swell = step.cut ? .12 + .1 * Math.max(0, Math.cos(b * 6.283)) : 0; }
  if (name === "knife") { const c = b % 56, limb = Math.floor(c / 8), done = c >= 52 ? 0 : Math.min(5, Math.floor((c + 1) / 8)); step.cut = (1 << done) - 1; step.knife = limb; step.deep = c % 8 / 7; step.jolt = limb < 5 && step.deep > .5 && step.deep <= 1 ? .35 : 0; }
  return step;
}
