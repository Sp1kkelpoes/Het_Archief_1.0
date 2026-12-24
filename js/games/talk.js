// Gerrit the pigeon interrupts rallies with questions. Everybody in the room gets the same
// question at the same moment: two normal answers and one deadpan. The ball does not wait.
const $ = id => document.getElementById(id);
const english = () => window.ArchiveI18n?.getLanguage() === "en";
const TIME = 7000;

// [question, answer, answer, deadpan], then what Gerrit says to each answer. Dutch, English.
const TALKS = [
  [["Hé. Heb jij toevallig brood bij je?", "Ja, een broodje kaas.", "Nee, sorry.", "Ik ben het brood."], ["Kaas. Ik respecteer je.", "Dan ben je nutteloos.", "…Mag ik een hapje?"],
    ["Hey. Do you happen to have bread?", "Yes, a cheese sandwich.", "No, sorry.", "I am the bread."], ["Cheese. I respect you.", "Then you are useless.", "…May I have a bite?"]],
  [["Stoor ik?", "Ja, ik ben bezig.", "Nee hoor, zeg het maar.", "Alles stoort."], ["Mooi. Dan blijf ik.", "Ik was vergeten wat ik wou zeggen.", "Eindelijk iemand die het snapt."],
    ["Am I interrupting?", "Yes, I am busy.", "Not at all, go on.", "Everything interrupts."], ["Good. Then I'll stay.", "I forgot what I wanted to say.", "Finally, someone who gets it."]],
  [["Wat is je plan na dit potje?", "Slapen.", "Nog een potje.", "Er is geen na."], ["Dat zie je aan je spel.", "Verslaafd. Mooi.", "Roekoe. Diep."],
    ["What's your plan after this game?", "Sleep.", "Another game.", "There is no after."], ["It shows in your play.", "Addicted. Lovely.", "Coo. Deep."]],
  [["Zit mijn haar goed?", "Prachtig, Gerrit.", "Je hebt geen haar.", "Haar is tijdelijk."], ["Ik wist het.", "WAT?", "Net als jouw voorsprong."],
    ["Does my hair look good?", "Beautiful, Gerrit.", "You have no hair.", "Hair is temporary."], ["I knew it.", "WHAT?", "Just like your lead."]],
  [["Snel: links of rechts?", "Links!", "Rechts!", "Nee."], ["Fout.", "Ook fout.", "Correct."],
    ["Quick: left or right?", "Left!", "Right!", "No."], ["Wrong.", "Also wrong.", "Correct."]],
  [["Er staat iemand achter je.", "Waar?!", "Leuk geprobeerd.", "Weet ik. Die woont hier."], ["Haha. Let op de bal.", "Je keek wel even.", "Doe ze de groeten."],
    ["Someone is standing behind you.", "Where?!", "Nice try.", "I know. They live here."], ["Haha. Watch the ball.", "You did look, though.", "Say hi from me."]],
  [["Hoeveel is zeven keer acht?", "56.", "54, denk ik.", "Dat gaat jou niks aan."], ["Nerd.", "En dat mag stemmen.", "Terecht. Excuses."],
    ["What is seven times eight?", "56.", "54, I think.", "None of your business."], ["Nerd.", "And you're allowed to vote.", "Fair. Apologies."]],
  [["Vind je mij leuk?", "Natuurlijk!", "Als vriend.", "Ik vind niets."], ["Dit wordt mij te serieus.", "Au.", "Same."],
    ["Do you like me?", "Of course!", "As a friend.", "I feel nothing."], ["This is getting too serious.", "Ouch.", "Same."]],
  [["Mag ik je wifi-wachtwoord?", "Dat houd ik voor me.", "Misschien later.", "Wij hebben geen wifi. Wij hebben ruzie."], ["Slim. Nooit geven.", "Ik wacht wel. Op je balkon.", "Dan kom ik niet eten."],
    ["Can I have your wifi password?", "I'll keep that to myself.", "Maybe later.", "We have no wifi. We have arguments."], ["Smart. Never share it.", "I'll wait. On your balcony.", "Then I'll skip dinner."]],
  [["Speel je altijd zo?", "Ik warm nog op.", "Ja, best goed hè?", "Dit is geen spelen. Dit is overleven."], ["Al een uur zeker.", "Goed is een groot woord.", "Ik bel iemand."],
    ["Do you always play like this?", "Still warming up.", "Yes, good, right?", "This isn't playing. This is surviving."], ["For an hour, sure.", "Good is a big word.", "I'm calling someone."]],
  [["Wat denkt je tegenstander nu?", "Dat ik win.", "Geen idee.", "Aan soep."], ["Brutaal.", "Eerlijk. Saai.", "Klopt. Tomaat."],
    ["What is your opponent thinking?", "That I'm winning.", "No idea.", "About soup."], ["Cheeky.", "Honest. Boring.", "Correct. Tomato."]],
  [["Ik heb een ei gelegd. Op je dak.", "Gefeliciteerd!", "Haal het weg.", "Ik ook."], ["Jij wordt peetouder.", "Te laat. Hij heet Kevin.", "…Dit gesprek is voorbij."],
    ["I laid an egg. On your roof.", "Congratulations!", "Take it away.", "Me too."], ["You are the godparent.", "Too late. His name is Kevin.", "…This conversation is over."]],
  [["Wist je dat tijd niet bestaat?", "Interessant!", "Jawel, kijk op de klok.", "Prima. Dan ben ik nergens te laat."], ["Ik verzon het net.", "Klokken liegen.", "Hier kan ik van leren."],
    ["Did you know time isn't real?", "Interesting!", "It is, look at the clock.", "Fine. Then I'm never late."], ["I just made that up.", "Clocks lie.", "I can learn from this."]],
  [["Geef je wel eens op?", "Nooit!", "Soms.", "Ik ben nooit begonnen."], ["Jammer.", "Nu zou een goed moment zijn.", "Dat verklaart de stand."],
    ["Do you ever give up?", "Never!", "Sometimes.", "I never started."], ["Pity.", "Now would be a good time.", "That explains the score."]],
  [["Roekoe?", "Roekoe!", "Sorry, wat?", "Roekoe is een sociale constructie."], ["Zo praat je niet over mijn moeder.", "Laat maar.", "Je hebt gestudeerd."],
    ["Coo?", "Coo!", "Sorry, what?", "Coo is a social construct."], ["Don't talk about my mother like that.", "Never mind.", "You went to college."]],
  [["Welke kleur heeft dinsdag?", "Blauw.", "Dagen hebben geen kleur.", "Dinsdag weet wat hij gedaan heeft."], ["Geel. Maar goed.", "Wat een leeg leven.", "Daar praten we niet over."],
    ["What colour is Tuesday?", "Blue.", "Days have no colour.", "Tuesday knows what it did."], ["Yellow. But okay.", "What an empty life.", "We don't talk about that."]]
];
const SILENCE = [["Stilte. Ook een antwoord.", "Silence. Also an answer."], ["Hallo? Praat ik tegen een plank?", "Hello? Am I talking to a plank?"], ["Prima. Dan niet.", "Fine. Be like that."]];
export const TALK_COUNT = TALKS.length;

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
  const face = box.querySelector(".tk-face"), name = box.querySelector(".tk-name"), gerrit = { face: face.src, name: name.innerHTML };
  let guest = null;           // GEM can take over from Gerrit, with its own words
  let number = -1, open = false, timers = [], picks = [0, 0, 0, 0];
  const later = (work, ms) => timers.push(setTimeout(work, ms));
  const texts = () => guest?.texts || (english() ? [TALKS[number][2], TALKS[number][3]] : [TALKS[number][0], TALKS[number][1]]);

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
    if (!guest) picks[pick < 0 ? 3 : pick] += 1;
    [...choices.children].forEach((node, i) => { node.disabled = true; node.classList.add(i === pick ? "is-picked" : "is-dropped"); });
    if (pick >= 0) { noise.play("stamp"); onPick(number, pick); }
    const silence = SILENCE[number % SILENCE.length];
    later(() => { box.classList.remove("is-asking"); say(pick < 0 ? silence[english() ? 1 : 0] : texts()[1][pick]); voice(1.1, .5); }, 420);
    later(() => box.classList.add("is-leaving"), 2500);
    later(end, 2700);
  }
  const voice = (rate, volume) => (guest ? noise.play("note", { rate: rate * .6, volume }) : noise.play("coo", { rate, volume }));
  // other: { texts, face, name } when somebody else than Gerrit is asking.
  function ask(which, me, other = null) {
    end();
    guest = other;
    number = other ? which : which % TALKS.length;
    face.src = other?.face || gerrit.face;
    box.classList.toggle("is-guest", !!other);
    if (other) name.textContent = other.name; else name.innerHTML = gerrit.name;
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
    reset() { end(); picks = [0, 0, 0, 0]; },
    // Gerrit's opinion for the result screen.
    verdict() {
      if (!picks.some(Boolean)) return null;
      return ["beleefd", "netjes", "dood vanbinnen", "onbeleefd"][picks.indexOf(Math.max(...picks))];
    }
  };
}
