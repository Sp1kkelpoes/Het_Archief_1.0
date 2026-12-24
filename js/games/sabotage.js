// Sabotage in TEGENSLAG: the cards in your hand, who is suffering from what, and the
// button mash between two points. Only screen and keys; the rules live in the database.
const $ = id => document.getElementById(id);

export const CARDS = {
  trip: { name: "Trip", sound: ["warp"], icon: "M12 2a10 10 0 1 1-9.6 7.2l3.9 1.1A6 6 0 1 0 12 6a4.5 4.5 0 1 0 4.5 4.8l-3.6-.4A1.2 1.2 0 1 1 12 9.5V2Z" },
  flip: { name: "Omgekeerd", sound: ["scratch"], icon: "M7 2 1 9h4v13h4V9h4L7 2Zm10 20 6-7h-4V2h-4v13h-4l6 7Z" },
  ink: { name: "Inktvlek", sound: ["boom", { rate: 1.5, volume: .6 }], icon: "m12 1 2 5 5-2-1 5 5 3-5 2 2 6-5-2-1 5-3-4-4 4v-6l-6 1 4-5-4-4 6-1-1-5 4 3 2-5Z" },
  pigeons: { name: "Duivenplaag", sound: ["coo"], icon: "M2 7 9 9l2-5 4 5 3-3 4 3-4 2-2 6-6 2-3 3-1-4-5 1 3-4-2-8Z" },
  quake: { name: "Aardbeving", sound: ["boom"], icon: "M1 9h7l2-7 2 9 3-4 1 5h7v4h-9l-1-3-3 9-3-9H1V9Z" }
};
const KEYS = ["q", "e", "r"];
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
function icon(card) {
  const holder = el("i", "sb-icon");
  holder.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${CARDS[card].icon}"/></svg>`;
  return holder;
}

/* Your hand ------------------------------------------------------------------------ */
export function createHand({ stage, onPlay }) {
  const box = $("gs-cards");
  let dealt = [], drawn = "";
  function play(card) {
    const button = box.querySelector(`[data-card="${card}"]`);
    if (!button || button.disabled) return;
    button.disabled = true;
    onPlay(card);
  }
  document.addEventListener("keydown", event => {
    if (stage.dataset.screen !== "play" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const card = dealt[KEYS.indexOf(event.key.toLowerCase())];
    if (card) { event.preventDefault(); play(card); }
  });
  return {
    deal(cards) {
      dealt = cards.filter(card => CARDS[card]);
      drawn = "";
      box.classList.toggle("hidden", !dealt.length);
      box.replaceChildren(...dealt.map((card, i) => {
        const button = Object.assign(el("button", "sb-card"), { type: "button" });
        button.dataset.card = card;
        button.style.setProperty("--i", i);
        button.append(el("kbd", "", KEYS[i].toUpperCase()), icon(card), el("span", "", CARDS[card].name));
        button.addEventListener("pointerdown", event => { event.preventDefault(); play(card); });
        button.addEventListener("click", () => play(card));
        return button;
      }));
    },
    // left: what is still in your hand. ready: may a card be played right now?
    paint(left, ready) {
      const key = left.join() + ready;
      if (key === drawn) return;
      drawn = key;
      for (const button of box.children) {
        const here = left.includes(button.dataset.card);
        button.classList.toggle("is-used", !here);
        button.disabled = !here || !ready;
      }
    }
  };
}

/* Who suffers from what ---------------------------------------------------------------- */
// list: [{ card, ours, from, until }], ours means that your own team is the victim.
export function createCurses() {
  const box = $("gs-hex");
  let drawn = "";
  return {
    paint(list, time) {
      const key = list.map(item => `${item.card}${item.ours}${item.from}`).join();
      if (key === drawn) return;
      drawn = key;
      box.replaceChildren(...list.map(item => {
        const node = el("li", item.ours ? "is-ours" : "");
        const bar = el("em");
        bar.style.animationDuration = `${Math.max(0, item.until - time)}ms`;
        node.append(icon(item.card), el("span", "", CARDS[item.card].name), bar);
        return node;
      }));
    }
  };
}

/* The button mash ------------------------------------------------------------------------ */
export const WARNING = 1200;   // how long before the start it announces itself, in ms
export function createMash({ stage, noise, portrait }) {
  const box = $("gs-mash"), title = $("mb-title"), small = $("mb-small"), key = $("mb-key");
  let open = false, live = false, over = false, count = 0, until = 0, from = 0;
  const push = event => {
    event.preventDefault();
    event.stopPropagation();
    if (!live) return;
    count += 1;
    noise.play("pick", { rate: .8 + Math.min(1, count / 40), volume: .5 });
    key.classList.toggle("is-odd");
    box.style.setProperty("--jolt", count % 2 ? 1 : -1);
  };
  // Before anything else sees it: here the space bar is a hammer, not a counter.
  document.addEventListener("keydown", event => {
    if (!open || stage.dataset.screen !== "play" || event.key !== " ") return;
    if (event.repeat) { event.preventDefault(); event.stopPropagation(); return; }
    push(event);
  }, true);
  box.addEventListener("pointerdown", push);
  const label = (big, line) => { title.textContent = big; title.style.setProperty("--n", big.length + 2); small.textContent = line; title.classList.remove("is-hit"); void title.offsetWidth; title.classList.add("is-hit"); };
  function end() { open = live = false; box.classList.add("hidden"); }
  return {
    isOn: () => open,
    count: () => count,
    start({ begins, ends, mine, foes }) {
      open = true; live = over = false; count = 0; from = begins; until = ends;
      $("mb-me").replaceChildren(...mine.map(portrait));
      $("mb-foe").replaceChildren(...foes.map(portrait));
      $("mb-me-count").textContent = $("mb-foe-count").textContent = "0";
      box.className = "gs-mash";
      box.style.setProperty("--p", "50%");
      box.style.setProperty("--left", 1);
      label("Rammen!", "Wie drukt het vaakst?");
      noise.play("tear");
      noise.speak("mash");
    },
    // me, foe: presses so far. won: 1, -1, 0 for a draw, or undefined while it goes on.
    frame(time, me, foe, won) {
      if (!open) return;
      if (!live && !over && time >= from && time < until) { live = true; box.classList.add("is-live"); label("Ram!", ""); noise.play("go"); }
      if (live && time >= until) { live = false; box.classList.remove("is-live"); }
      $("mb-me-count").textContent = Math.round(me);
      $("mb-foe-count").textContent = Math.round(foe);
      box.style.setProperty("--left", Math.max(0, Math.min(1, (until - time) / (until - from))));
      if (won === undefined) { box.style.setProperty("--p", `${50 + 38 * Math.tanh((me - foe) / 9)}%`); return; }
      if (over) return;
      over = true;
      box.style.setProperty("--p", won > 0 ? "125%" : won < 0 ? "-25%" : "50%");
      box.classList.add("is-over");
      if (won > 0) label("Te sterk!", stage.dataset.mode === "endless" ? "Geen sabotage voor jou." : "Jouw meter is vol, zij gaan trippen.");
      else if (won < 0) label("Zwak!", stage.dataset.mode === "endless" ? "Dat wordt trippen." : "Hun meter is vol, jij gaat trippen.");
      else label("Gelijk!", "Niemand krijgt iets.");
      noise.play(won > 0 ? "horn" : won < 0 ? "trombone" : "scratch", { volume: .42 });
      if (won) noise.speak(won > 0 ? "strong" : "weak");
    },
    end
  };
}
