// What you do with your own body on the pitch, for the screen: bringing somebody round on the beat of a
// song, the wheel at the start, heart and sugar, the ride with the taxi, and what is in your pockets.
// The engine decides; this shows it and passes on what you press.
import { ORDER, BEATS, FAULTS, beatOf, HEAT } from "./voetbal-leven.js?v=editie-30";
import { MATEN, STIL } from "../kist/maten.js?v=editie-30";

const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
// Seconds you may be off: roomy at first, tight for the last one.
const WIDE = .15, TIGHT = .068, SWING = .45, HOLD = 190, GAP = 60;

export function createPockets({ field, plate, play, say, key, name, level, muted }) {
  field.insertAdjacentHTML("beforeend", `
    <div id="sv-beat" class="sv-beat hidden" role="group"><header><strong></strong><span class="k-raw"></span></header><div class="sb-bar"><i class="sb-block"></i><i class="sb-mark2"></i></div><div class="sb-score"><ol></ol><ul></ul></div><p></p></div>
    <div id="sv-luck" class="sv-luck hidden" aria-hidden="true"><div class="sl-disc"></div><i class="sl-arrow"></i><p><strong></strong><span></span></p></div>
    <figure id="sv-taxi" class="sv-taxi hidden" aria-hidden="true"><svg viewBox="0 0 640 300" preserveAspectRatio="xMidYMid slice">
      <path d="M0 0H640V300H0Z" fill="#0b1a4a"/><g fill="#fff"><circle cx="70" cy="40" r="2"/><circle cx="190" cy="26" r="2"/><circle cx="330" cy="52" r="2"/><circle cx="455" cy="22" r="2"/></g><circle cx="560" cy="56" r="26" fill="#fff6dc"/>
      <g fill="#111b33"><path d="M0 120h70v90H0zM86 88h64v122H86zM166 130h90v80h-90z"/></g><g fill="#ffd84d"><path d="M14 136h12v12H14zM40 136h12v12H40zM98 104h12v12H98zM124 104h12v12h-12zM98 136h12v12H98zM184 146h12v12h-12zM214 146h12v12h-12z"/></g>
      <g><path d="M392 92h230v118H392z" fill="#c9122a"/><path d="M382 82h250v34H382z" fill="#050505"/><text x="507" y="107" text-anchor="middle" fill="#ffe14d" font-family="Anton, Impact, sans-serif" font-size="24">SCOOT &amp; ZO</text><path d="M410 130h84v58h-84z" fill="#9fd4ff"/><path d="M526 130h60v80h-60z" fill="#101216"/></g>
      <path d="M0 210H640V300H0Z" fill="#2b2e36"/><path d="M0 252h640" stroke="#fff" stroke-width="5" stroke-dasharray="38 26"/>
      <g class="tx-man"><ellipse cx="0" cy="-34" rx="33" ry="31" fill="#c8102e"/><circle cx="0" cy="-76" r="13" fill="#d9a07a"/><path d="M-18-8v12h13V-6zM6-6v10h13V-8z" fill="#d9a07a"/></g>
      <g class="tx-ride"><path d="M-40-14h74v12h-74z" fill="#d3121f"/><path d="M-46-52h12v40h-12zM-40-30h30v18h-30z" fill="#101216"/><path d="M26-52l10 40" stroke="#9aa1ab" stroke-width="6"/><circle cx="-28" cy="2" r="9" fill="#101216"/><circle cx="26" cy="2" r="9" fill="#101216"/><ellipse cx="-14" cy="-46" rx="28" ry="25" fill="#c8102e"/><circle cx="-12" cy="-80" r="12" fill="#d9a07a"/></g>
      <g class="tx-car"><path d="M-120-10V-78q0-12 14-12H44l38 44 34 8q8 2 8 12v16z" fill="#f5b301"/><path d="M-106-78h54v28h-54zM-44-78H6v28h-50zM14-78h26l24 28H14z" fill="#101622"/><path d="M-60-104h56v14h-56z" fill="#fff"/><text x="-32" y="-92" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="13" fill="#050505">TAXI</text><text x="-34" y="-24" text-anchor="middle" font-family="Anton, Impact, sans-serif" font-size="25" fill="#050505">XXL TAXI</text><circle cx="-76" cy="-6" r="18" fill="#101216"/><circle cx="74" cy="-6" r="18" fill="#101216"/><circle cx="-76" cy="-6" r="7" fill="#b9bec7"/><circle cx="74" cy="-6" r="7" fill="#b9bec7"/></g>
    </svg><figcaption></figcaption></figure>`);
  plate.insertAdjacentHTML("beforeend", `<p id="sv-puls" class="sv-vital is-puls hidden"><em></em><b></b><span><i></i></span></p><p id="sv-glu" class="sv-vital is-glu hidden"><em></em><b></b><span><i></i></span></p><p id="sv-need" class="sv-vital is-need hidden"><em></em><b></b><span><i></i></span></p>`);
  const $ = id => document.getElementById(id), put = (node, text) => { if (node.textContent !== text) node.textContent = text; };

  /* Orders: each one long enough for everybody to have heard it, with a pause in between -------------- */
  let orders = [], until = 0, rest = 0, busy = 0;
  const give = what => { if (orders.length < 4) orders.push(what); };
  function current() { const now = performance.now(); if (busy && now < until) return busy; if (busy) { busy = 0; rest = now + GAP; } if (orders.length && now >= rest) { busy = orders.shift(); until = now + HOLD; } return busy; }

  /* On the beat ----------------------------------------------------------------------------------------- */
  const beat = $("sv-beat"), [head, bar, score, help] = beat.children, block = bar.children[0], mark = bar.children[1];
  score.children[0].append(...Array.from({ length: BEATS }, () => el("li"))); score.children[1].append(...Array.from({ length: FAULTS }, () => el("li")));
  const audio = new Audio(); audio.preload = "auto"; let song = null, run = null, wasOn = false;
  // Anything out of the library with a beat you can count on, and not the ones that are too sad to joke with.
  function choose() { const all = (window.ArchiveApp?.getSongs() || []).filter(item => { const file = item.path.replace(/^music\//, ""); return MATEN[file] && !STIL.has(file) && item.url !== song?.url; }); const item = all[Math.floor(Math.random() * all.length)]; if (!item) return null; const [title, tempo, first, mood] = MATEN[item.path.replace(/^music\//, "")]; return { url: item.url, title, tempo, first, mood: mood || "" }; }
  function begin(k) {
    song = choose(); let long = 60 / (song?.tempo || 100); while (long < .56) long *= 2;
    // From somewhere it is already going, sixteen beats a figure.
    const wild = song ? [...song.mood].map(Number) : [], top = wild.map((v, i) => [v, i]).filter(([v, i]) => v >= 8 && i > 0 && i < wild.length - 3), at = top.length ? top[Math.floor(Math.random() * top.length)][1] : 0, from = song ? song.first + at * 16 * 60 / song.tempo : 0;
    run = { k, long, zero: from, now: from, seen: performance.now(), hits: 0, bad: 0, judged: -1, near: false, first: 0, flash: 0 }; level(0);
    if (song) { audio.src = song.url; audio.volume = .85; audio.muted = muted(); const go = () => { if (!run) return; try { audio.currentTime = from; } catch { /* not that far yet */ } audio.play().then(() => { if (!run) audio.pause(); }, () => { if (run) run.silent = true; }); }; if (audio.readyState > 0) go(); else audio.addEventListener("loadedmetadata", go, { once: true }); } else run.silent = true;
    put(head.children[0], say(`Reanimeer ${name(k)}`, `Bring ${name(k)} round`)); put(head.children[1], song ? song.title : "");
  }
  function stop() { if (!run) return; run = null; audio.pause(); audio.removeAttribute("src"); audio.load(); beat.classList.add("hidden"); level(1); }
  const slack = () => WIDE - (WIDE - TIGHT) * Math.min(1, run.hits / (BEATS - 1));
  function judge(good) { run.flash = performance.now(); run.good = good; if (good) { run.hits += 1; play("heart", { power: 1 }); } else { run.bad += 1; play("dry"); } give(good ? ORDER.hit : ORDER.miss); }
  function tap() {
    if (!run?.near) return false; const b = (run.now - run.zero) / run.long, n = Math.round(b); if (n <= run.judged) return true;
    run.judged = n; judge(Math.abs(b - n) * run.long <= slack()); return true;
  }
  beat.addEventListener("pointerdown", event => { if (tap()) { event.preventDefault(); event.stopPropagation(); } });
  function pump(g, m) {
    const k = m && m.hp > 0 && m.cpr ? m.cpr - 1 : -1, o = g.men[k]; if (!o?.soul) { stop(); wasOn = false; return; }
    if (!run || run.k !== k) { if (wasOn === k) return; stop(); begin(k); wasOn = k; }
    const time = performance.now(), dt = (time - run.seen) / 1000; run.seen = time; run.now += dt;
    if (!run.silent && !audio.paused && audio.readyState > 2) { const off = audio.currentTime - run.now; run.now += Math.abs(off) > .09 ? off : off * .08; } audio.muted = muted();
    const near = Math.hypot(o.x - m.x, o.z - m.z) < 1.15 && !m.down, b = (run.now - run.zero) / run.long, room = slack(); beat.classList.remove("hidden");
    // The first two beats after you kneel are for listening.
    if (near && !run.near) run.judged = Math.floor(b) + 1; run.near = near;
    if (near && b > run.judged + 1 + room / run.long + .06) { run.judged += 1; if (run.hits + run.bad) judge(false); }
    beat.classList.toggle("is-far", !near); const half = SWING * Math.sin(Math.min(.5, room / run.long) * Math.PI); block.style.left = `${(50 - half * 100).toFixed(1)}%`; block.style.width = `${(half * 200).toFixed(1)}%`;
    mark.style.left = `${(50 + Math.sin(b * Math.PI) * SWING * 100).toFixed(2)}%`; const lit = time - run.flash < 170; beat.classList.toggle("is-good", lit && run.good); beat.classList.toggle("is-bad", lit && !run.good); beat.style.setProperty("--thump", calm.matches ? 0 : Math.max(0, 1 - Math.abs(b - Math.round(b)) * 5).toFixed(2));
    const { good, bad } = beatOf(o), hits = Math.max(good, Math.min(BEATS, run.hits)), wrong = Math.max(bad, Math.min(FAULTS, run.bad)); [...score.children[0].children].forEach((pip, i) => pip.classList.toggle("is-on", i < hits)); [...score.children[1].children].forEach((pip, i) => pip.classList.toggle("is-on", i < wrong));
    put(help, near ? say(`${key("jump")} op de maat, als de streep in het blok zit`, `${key("jump")} on the beat, when the line is in the block`) : say("Je rent erheen. Je hebt geen keus.", "You are running there. You have no choice."));
  }

  /* The wheel, and the taxi --------------------------------------------------------------------------------- */
  const luck = $("sv-luck"), disc = luck.children[0], word = luck.children[2]; let luckTimer = 0;
  function spin(ill) {
    clearTimeout(luckTimer); luck.classList.remove("hidden", "is-done", "is-ill"); put(word.children[0], say("Het rad", "The wheel")); put(word.children[1], say("1 op 100: diabetes type 1", "1 in 100: type 1 diabetes"));
    // One red slice in a hundred, at the top when it stands still at zero.
    const stopAt = ill ? 0 : 3.6 * (2 + Math.floor(Math.random() * 96)); disc.style.transition = "none"; disc.style.rotate = "0deg"; void disc.offsetWidth; const wait = calm.matches ? 0 : 3200; disc.style.transition = wait ? `rotate ${wait}ms cubic-bezier(.12, .7, .12, 1)` : "none"; disc.style.rotate = `${360 * (wait ? 5 : 0) + stopAt}deg`;
    if (wait) for (let i = 0; i < 16; i += 1) setTimeout(() => play("dry"), 60 + i * i * 12);
    luckTimer = setTimeout(() => { luck.classList.add("is-done"); luck.classList.toggle("is-ill", ill); put(word.children[0], ill ? say("Raak: diabetes", "Hit: diabetes") : say("Geen suiker", "No sugar")); put(word.children[1], ill ? say("Je wordt dikker en dikker. Rond minuut 70 knal je.", "You get bigger and bigger. Around minute 70 you blow.") : say("Nog 20% kans tijdens de wedstrijd", "Still a 20% chance during the match")); play(ill ? "airraid" : "crowd", { power: .6 }); luckTimer = setTimeout(() => luck.classList.add("hidden"), ill ? 4200 : 2300); }, wait + 60);
  }
  const taxi = $("sv-taxi"); let taxiTimer = [];
  function ride() { taxiTimer.forEach(clearTimeout); taxi.classList.add("hidden"); void taxi.offsetWidth; taxi.classList.remove("hidden"); put(taxi.lastElementChild, say("Je bent te dik om te lopen. De XXL-taxi komt.", "You are too big to walk. The XXL taxi is coming.")); taxiTimer = [setTimeout(() => put(taxi.lastElementChild, say("Twintig minuten later: een eigen scootmobiel", "Twenty minutes later: a mobility scooter of your own")), 5200), setTimeout(() => taxi.classList.add("hidden"), 9200)]; }

  /* Heart, sugar, bladder ------------------------------------------------------------------------------------- */
  function meter(id, on, label, value, part, low) { const node = $(id); node.classList.toggle("hidden", !on); if (!on) return; put(node.children[0], label); put(node.children[1], value); node.style.setProperty("--part", Math.max(0, Math.min(1, part)).toFixed(3)); node.classList.toggle("is-low", low); }
  let thump = 0;
  function meters(g, m, seconds) {
    const ill = !!m?.sugar && m.hp > 0; meter("sv-puls", ill, say("Hart", "Heart"), String(Math.round(m?.puls || 0)), (m?.puls || 0) / 220, m?.puls > 165); meter("sv-glu", ill, say("Suiker", "Sugar"), ((m?.glu || 0) / 18).toFixed(1).replace(".", say(",", ".")), (m?.glu || 0) / 330, m?.glu > 210 || m?.glu < 50);
    const need = m?.need || 0; meter("sv-need", need > 480 && g.rules.runs && m.hp > 0, say("Blaas", "Bladder"), `${Math.round(need / 10)}`, need / 1000, need > 860);
    if (ill && m.puls > 140 && (thump -= seconds) <= 0) { thump = 60 / m.puls; play("heart", { power: Math.min(.7, (m.puls - 130) / 110) }); }
  }

  /* Pockets ------------------------------------------------------------------------------------------------------ */
  const LIST = [["Bier", "Beer"], ["Joint", "Joint"], ["Pil", "Pill"], ["Poeder", "Powder"], ["Insuline", "Insulin"], ["Plassen", "Pee"], ["Team naar de kroeg", "Team to the pub"], ["XXL-taxi", "XXL taxi"]], WHAT = [0, ORDER.joint, ORDER.pill, ORDER.powder, ORDER.insulin, ORDER.pee, ORDER.pub, ORDER.scooter];
  const countOf = (m, i) => [m.beer, m.weed, m.pill, m.powder, m.sugar ? m.pens : -1, -1, -1, -1][i];
  let sip = 0;
  return {
    LIST, countOf, tap, spin, ride, pump, meters, give, current, stop,
    pick(n) { if (n === 1) sip = performance.now() + 190; else if (n) give(WHAT[n - 1]); },
    pee: () => give(ORDER.pee), sips: () => performance.now() < sip,
    // How badly they want you, from 0 to 5.
    wanted: (g, m) => (!g.rules.police || !m || m.crime < 2 ? 0 : Math.min(5, Math.ceil((g.heat / HEAT) * 2 + m.crime / 5))),
    usable: (g, m, i) => (i === 4 ? !!m.sugar : i === 5 ? !!g.rules.runs : i === 6 ? !!g.rules.pub : i === 7 ? !!m.sugar : !!g.rules.booze && countOf(m, i) > 0),
    close() { stop(); orders = []; busy = 0; wasOn = false; clearTimeout(luckTimer); taxiTimer.forEach(clearTimeout); [luck, taxi].forEach(node => node.classList.add("hidden")); }
  };
}
