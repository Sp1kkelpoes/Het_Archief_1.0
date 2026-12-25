// GEM talks to you in the middle of a rally: a question with two normal answers and one deadpan.
// Everybody in the room gets the same one at the same moment, and the ball does not wait.
const $ = id => document.getElementById(id);
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const TIME = 7000;

const SILENCE = [["Stilte. Ook een antwoord.", "Silence. Also an answer."], ["Hallo? Praat ik tegen een plank?", "Hello? Am I talking to a plank?"], ["Prima. Dan niet.", "Fine. Be like that."]];

// The same words give everybody the same number between 0 and 1.
export function chance(text) {
  let state = 2166136261;
  for (const c of text) state = Math.imul(state ^ c.codePointAt(0), 16777619);
  state = Math.imul(state ^ (state >>> 15), 2246822507);
  state = Math.imul(state ^ (state >>> 13), 3266489909);
  return ((state ^ (state >>> 16)) >>> 0) / 4294967296;
}

export function createTalk({ stage, noise, portrait, onPick }) {
  const box = $("gs-talk"), words = $("tk-words"), choices = $("tk-choices"), others = $("tk-others");
  const face = box.querySelector(".tk-face"), name = box.querySelector(".tk-name");
  let guest = null, number = -1, open = false, timers = [];
  const later = (work, ms) => timers.push(setTimeout(work, ms));
  const texts = () => guest.texts;

  function say(text) {
    words.replaceChildren(...[...text].map((letter, i) => {
      const node = document.createElement("i");
      node.textContent = letter;
      node.style.setProperty("--i", i);
      return node;
    }));
    // Screen readers get whole sentences.
    $("tk-live").textContent = text;
  }
  function end() {
    timers.forEach(clearTimeout);
    timers = [];
    open = false;
    box.classList.add("hidden");
    box.classList.remove("is-asking", "is-leaving");
    others.replaceChildren();
  }
  function choose(pick) {
    if (!open) return;
    open = false;
    timers.forEach(clearTimeout);
    timers = [];
    [...choices.children].forEach((node, i) => { node.disabled = true; node.classList.add(i === pick ? "is-picked" : "is-dropped"); });
    if (pick >= 0) { noise.play("stamp"); onPick(number, pick); }
    const silence = SILENCE[number % SILENCE.length];
    later(() => { box.classList.remove("is-asking"); say(pick < 0 ? silence[english() ? 1 : 0] : texts()[1][pick]); voice(1.1, .5); }, 420);
    later(() => box.classList.add("is-leaving"), 2500);
    later(end, 2700);
  }
  const voice = (rate, volume) => noise.play("note", { rate: rate * .6, volume });
  // other: { texts, face, name } of whoever is asking.
  function ask(which, me, other) {
    end();
    guest = other;
    number = which;
    face.src = other.face;
    box.classList.add("is-guest");
    name.textContent = other.name;
    const [question, ...answers] = texts()[0];
    $("tk-me").replaceChildren(portrait(me));
    choices.replaceChildren(...answers.map((answer, i) => {
      const button = Object.assign(document.createElement("button"), { type: "button" });
      const key = document.createElement("kbd"), text = document.createElement("span");
      key.textContent = i + 1;
      text.textContent = answer;
      button.style.setProperty("--i", i);
      button.append(key, text);
      // A click here is an answer, not a counter; the plate keeps following the mouse.
      button.addEventListener("pointerdown", event => { event.preventDefault(); event.stopPropagation(); choose(i); });
      button.addEventListener("click", () => choose(i));
      return button;
    }));
    box.classList.remove("hidden");
    void box.offsetWidth;
    box.classList.add("is-asking");
    open = true;
    say(question);
    voice(1, .8);
    later(() => choose(-1), TIME);
  }
  // Somebody else's answer.
  function heard(which, pick, looks) {
    if (which !== number || others.children.length > 2 || box.classList.contains("hidden") || !texts()[0][pick + 1]) return;
    const item = document.createElement("li"), text = document.createElement("span");
    text.textContent = texts()[0][pick + 1];
    item.append(portrait(looks), text);
    others.append(item);
    noise.play("pop");
  }
  document.addEventListener("keydown", event => {
    if (!open || stage.dataset.screen !== "play" || event.ctrlKey || event.metaKey || event.altKey) return;
    const pick = ["1", "2", "3"].indexOf(event.key);
    if (pick >= 0) { event.preventDefault(); choose(pick); }
  });
  return {
    ask, heard, end,
    isBusy: () => !box.classList.contains("hidden"),
    reset: end
  };
}
