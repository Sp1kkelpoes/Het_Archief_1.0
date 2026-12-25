// Listens to a song away from the page, so nothing on screen stutters meanwhile.
import { hear, chart, LEVELS } from "./baan.js?v=editie-25";
onmessage = event => { try { const heard = hear(event.data); postMessage({ heard, ratings: heard && LEVELS.map((_, level) => chart(heard, level).rating) }); } catch (error) { postMessage({ error: String(error) }); } };
