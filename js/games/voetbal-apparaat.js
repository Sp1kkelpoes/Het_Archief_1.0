// Which computer is this, and how much can it draw? First a guess from what the browser tells
// about it, then the truth: how fast the match really runs. All of it stays in this browser.
const SAVED = "ha-voetbal-apparaat";
export const TIERS = ["weak", "low", "mid", "full"];

// What the browser calls the graphics card, without the packaging around it.
export function cardName() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2"), more = gl?.getExtension("WEBGL_debug_renderer_info");
    const name = String(gl?.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return (/ANGLE \([^,]*, (.*?)(?: \(0x[0-9a-f]+\))?(?: Direct3D| OpenGL| Vulkan|, |\))/i.exec(name)?.[1] || name).replace(/ANGLE Metal Renderer: /, "").replace(/\((R|TM)\)/gi, "").replace(/\s+/g, " ").trim().slice(0, 60);
  } catch { return ""; }
}
const CARDS = [
  ["weak", /swiftshader|llvmpipe|softpipe|software|basic render|paravirtual|virgl|\bgma\b|hd graphics( family| [2-4]\d{3})?$|mali-(4|t)|mali-g(31|51|52)\b|adreno.* [1-5]\d\d\b|powervr|videocore|tegra/i],
  ["mid", /iris.* xe|geforce mx|quadro|radeon (graphics|vega|6\d0m|7\d0m|8\d0m)|vega \d|adreno.* (6[4-9]\d|[7-9]\d\d)\b|mali-g(7\d|6\d\d|7\d\d)|immortalis|xclipse|apple (a1[2-9]|gpu)/i],
  ["full", /rtx|gtx (9|1)\d{2,3}|radeon rx|radeon pro|\barc\b|apple m\d|titan|geforce gt[xs]? (9|1)\d{2,3}/i],
  ["low", /intel|uhd|iris|hd graphics|geforce|radeon|adreno|mali|nvidia|amd/i]
];
// The guess, from plain facts, so that it can be checked without a browser.
export function guess({ card = "", cores = 0, memory = 0, touch = false } = {}) {
  let at = TIERS.indexOf(CARDS.find(([, looks]) => looks.test(card))?.[0] || "mid");
  const most = tier => { at = Math.min(at, TIERS.indexOf(tier)); };
  if (touch) most("mid");
  if (cores && cores <= 4) most(memory && memory <= 4 ? "low" : "mid");
  if (cores && cores <= 2 || memory && memory <= 2) most("weak");
  return TIERS[at];
}
const facts = () => ({ card: cardName(), cores: navigator.hardwareConcurrency || 0, memory: navigator.deviceMemory || 0, touch: window.matchMedia("(pointer: coarse)").matches });

// One slow evening should not count for ever: after a while it looks again.
const WEEK = 5 * 864e5;
let own = null;
const store = () => { try { localStorage.setItem(SAVED, JSON.stringify({ ...own, when: Date.now() })); } catch { /* private window */ } };
// again: forget what was measured and look once more.
export function device(again = false) {
  if (own && !again) return own;
  let saved = null; try { saved = again ? null : JSON.parse(localStorage.getItem(SAVED)); } catch { /* private window, or somebody's typing */ }
  const now = facts();
  own = saved && saved.card === now.card && TIERS.includes(saved.tier) && Date.now() - saved.when < WEEK ? { ...now, tier: saved.tier, sure: !!saved.sure } : { ...now, tier: guess(now), sure: false };
  store(); return own;
}

// What a light picture leaves out. "Slow device" always leaves all of this out, whatever else is chosen.
const LESS = { weak: { shader: "none", shadow: "off", crowd: "none", soft: "off", goalcam: "off" }, low: { shadow: "off", crowd: "half", goalcam: "off" }, mid: {}, full: {} };
const least = (look, less) => { const all = { ...look, ...less }; if (less.crowd === "half" && look.crowd === "none") all.crowd = "none"; return all; };
export function graphics(look) {
  if (look.quality === "weak") return least(look, LESS.weak);
  if (look.quality !== "auto") return { ...look };
  const { tier } = device();
  return { ...least(look, LESS[tier]), quality: tier === "full" ? "auto" : tier === "mid" ? "fair" : tier };
}

// Keeps an eye on how fast it really goes. Too slow: one step lighter. If even the lightest is no faster,
// then something else holds it back, such as a battery saver, and the picture it had comes back.
export function createPace({ get = device, change = () => {} } = {}) {
  const ROUND = 90, SLOW = 1 / 42, EASY = 1 / 56;
  let warm = 4, frames = 0, sum = 0, slow = 0, easy = 0, first = null, done = false, raised = false;
  const fresh = () => { warm = 2.5; frames = sum = slow = easy = 0; };
  const go = (tier, sure) => { const it = get(); Object.assign(it, { tier, sure }); fresh(); change(tier); };
  return {
    fresh,
    tick(seconds) {
      if (done || !(seconds > 0)) return;
      if (warm > 0) { warm -= seconds; return; }
      sum += Math.min(.1, seconds); if ((frames += 1) < ROUND) return;
      const each = sum / frames, at = TIERS.indexOf(get().tier); frames = sum = 0;
      slow = each > SLOW ? slow + 1 : 0; easy = each < EASY ? easy + 1 : 0;
      if (slow >= 2) {
        if (at > 0) { first ||= { tier: get().tier, each }; go(TIERS[at - 1], true); if (raised) done = true; }
        else { if (first && each > first.each * .92) go(first.tier, true); done = true; }
      } else if (easy >= 6 && !get().sure && !raised && !first && at < TIERS.length - 1) { raised = true; go(TIERS[at + 1], false); }
    }
  };
}
export const keep = store;
