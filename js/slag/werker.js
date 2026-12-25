// Listens to a song away from the page, so nothing on screen stutters meanwhile. One song at a time:
//   { job: "song", mono, left, right }  → { kind: "heard", heard, ratings }, then { kind: "part", part, heard, ratings } four times
//   { job: "play", id, part, speed, from, length }, { job: "more", id }  → { kind: "sound", id, sound, over }
import { hear, chart, LEVELS } from "./baan.js?v=editie-28";
import { apart, thin, stream } from "./delen.js?v=editie-28";
const ratings = heard => heard && LEVELS.map((_, level) => chart(heard, level).rating);
let left = null, right = null, split = null, playing = null;
function tell(id, length) { if (playing?.id !== id) return; const { sound, over } = playing.stream.next(length); postMessage({ kind: "sound", id, sound, over }, sound.map(row => row.buffer)); }
onmessage = ({ data }) => {
  try {
    if (data.job === "song") {
      left = data.left; right = data.right; split = playing = null; const heard = hear(data.mono); postMessage({ kind: "heard", heard, ratings: ratings(heard) }); if (!heard || !left) return;
      split = apart(left, right, heard.marks); postMessage({ kind: "apart" });
      // Between the parts it looks at its post, so a song that starts does not have to wait for all of this.
      const four = thin(left, right, split); let i = 0; const next = () => { if (i > 3 || !four[i]) return; const one = hear(four[i], heard); four[i] = 1; i += 1; postMessage({ kind: "part", part: i, heard: one, ratings: ratings(one) }); setTimeout(next); }; next();
    }
    if (data.job === "play" && split) { playing = { id: data.id, stream: stream(left, right, split, data.part, data.speed, data.from || 0) }; tell(data.id, data.length); }
    if (data.job === "more") tell(data.id, data.length);
  } catch (error) { postMessage({ kind: "error", error: String(error?.stack || error) }); }
};
