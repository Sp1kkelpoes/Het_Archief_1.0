// GEM in the game: what Gemini said, on a torn strip next to its own plate. The thinking
// happens on the server (supabase/functions/gem-game); this file asks for it and shows it.
const $ = id => document.getElementById(id);
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const PAUSE = 8200;          // the server does not answer more often either
const STALE = 9000;

export const GEM = 5;        // the bot level that means GEM
export const isGem = place => place.bot === GEM;

export function createGem({ noise, ask }) {
  const box = $("gs-gem");
  let moment = "", askedAt = 0, seen = 0, talked = 0, said = null, timer = 0, busy = false;
  const text = pair => (english() ? pair.en : pair.nl);
  function hide() { clearTimeout(timer); busy = false; box.classList.remove("is-on"); }
  return {
    hide,
    isBusy: () => busy,
    reset() { hide(); moment = ""; askedAt = seen = talked = 0; said = null; $("gs-quote").classList.add("hidden"); },
    // After every point, and once when the game is over, GEM may think again.
    think(view) {
      if (!view.asker || !["live", "done"].includes(view.status) || view.paused) return;
      const key = `${view.round}:${view.points}:${view.status}`;
      if (key === moment) return;
      const time = Date.now();
      if (view.status === "live" && time - askedAt < PAUSE) return;
      moment = key;
      askedAt = time;
      ask({ room: view.id, said });
      said = null;
    },
    // During a game: something to say, and is this a moment to say it?
    frame(view, now, free) {
      const { gem } = view;
      if (!gem?.n || gem.n <= seen || !free || busy) return;
      seen = gem.n;
      if (!gem.nl || (now - gem.n > STALE && view.points)) return;
      const line = text(gem), place = view.seats.find(isGem);
      $("gm-words").textContent = line;
      $("gs-live").textContent = `GEM: ${line}`;
      box.classList.remove("is-on");
      box.classList.toggle("is-ours", !!place?.ours);
      void box.offsetWidth;
      box.classList.add("is-on");
      busy = true;
      noise.play("note", { rate: .7, volume: .5 });
      timer = setTimeout(hide, 1500 + Math.min(2600, line.length * 42));
    },
    // A conversation nobody has had yet.
    talk(view) {
      const { gem } = view;
      if (!gem?.talk || gem.n <= talked) return null;
      talked = gem.n;
      const lines = text(gem.talk);
      return { number: gem.n, texts: [lines.slice(0, 4), lines.slice(4)] };
    },
    chose(pick) { said = pick; },
    // GEM always has the last word.
    quote(view) {
      const ready = view.status === "done" && view.gem?.nl && view.gem.last;
      $("gs-quote").classList.toggle("hidden", !ready);
      if (ready) $("gq-words").textContent = text(view.gem);
    }
  };
}
