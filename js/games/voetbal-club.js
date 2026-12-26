// The page of a club: banner, badge, motto, story, members and a wall of photos and GIFs. The rules about
// who may change what are in supabase/voetbal-huis.sql; this draws it and asks.
import { crest } from "./clubs.js?v=editie-33";

const app = () => window.ArchiveApp, english = () => window.ArchiveI18n?.getLanguage() === "en", t = (nl, en) => (english() ? en : nl);
const el = (tag, className, text) => Object.assign(document.createElement(tag), { className: className || "", textContent: text ?? "" });
const button = (text, className, press) => { const node = Object.assign(el("button", className, text), { type: "button" }); node.addEventListener("click", () => press(node)); return node; };
const WRONG = {
  picture: ["Deze foto kan hier niet staan.", "This picture cannot go here."], wall_full: ["De muur hangt vol. Haal eerst iets weg.", "The wall is full. Take something down first."], no_club: ["Je zit niet in een club.", "You are not in a club."], not_found: ["Deze club bestaat niet meer.", "This club no longer exists."],
  failed: ["Het lukte niet. Probeer het opnieuw.", "That did not work. Try again."], big: ["Een foto of GIF mag hooguit 5 MB zijn.", "A photo or GIF can be 5 MB at most."], sort: ["Kies een foto of een GIF.", "Choose a photo or a GIF."]
};
const style = url => `url("${url}")`;

// Smaller and as webp, except a GIF: that has to keep moving. Into your own folder.
async function upload(file) {
  if (!/^image\/(png|jpe?g|webp|gif|avif)$/.test(file.type)) throw new Error("sort");
  let body = file, type = "gif";
  if (file.type !== "image/gif") {
    const image = await createImageBitmap(file).catch(() => { throw new Error("sort"); }), scale = Math.min(1, 1600 / Math.max(image.width, image.height)), canvas = Object.assign(document.createElement("canvas"), { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height); image.close?.();
    body = await new Promise(done => canvas.toBlob(done, "image/webp", .86)); type = body?.type === "image/webp" ? "webp" : "png"; if (!body) throw new Error("failed");
  }
  if (body.size > 5 * 1024 * 1024) throw new Error("big");
  const { supabase } = app(), path = `${app().getUser().id}/club-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${type}`, { error } = await supabase.storage.from("chat-images").upload(path, body, { contentType: body.type, cacheControl: "31536000" });
  if (error) { console.warn("Clubfoto:", error); throw new Error("failed"); }
  return supabase.storage.from("chat-images").getPublicUrl(path).data.publicUrl;
}

// tell(text): a note. onChange(): the badge or the name of the club may look different elsewhere now.
export function createClubPage(box, { tell, onChange = () => {} }) {
  let page = null, id = null, turn = 0, editing = false, busy = false, pick = null;
  const wrong = problem => tell(t(...(WRONG[problem] || WRONG.failed))), ask = (question, options) => (window.ArchiveDialog ? window.ArchiveDialog.ask(question, options) : Promise.resolve(window.confirm(question)));
  async function call(name, args) {
    if (busy) return false; busy = true; box.classList.add("is-busy");
    const { data, error } = await app().supabase.rpc(name, args).then(answer => answer, () => ({ error: true })); busy = false; box.classList.remove("is-busy");
    if (error || !data || data.error) { if (error) console.warn("Clubpagina:", error); wrong(data?.error || "failed"); return false; }
    page = data; id = data.id; paint(); return true;
  }
  // Where a chosen picture goes: the wall, the banner or the badge.
  const put = (place, url) => (place === "wall" ? call("voetbal_club_photo", { p_url: url }) : call("voetbal_club_profile", { p_club: id, p: { [place]: url } }).then(fine => { if (fine) onChange(); }));
  function sources(place) {
    const node = el("div", "club-buttons"), input = Object.assign(el("input", "hidden"), { type: "file", accept: "image/png,image/jpeg,image/webp,image/avif,image/gif" });
    input.addEventListener("change", async () => { const file = input.files?.[0]; input.value = ""; if (!file) return; box.classList.add("is-busy"); try { await put(place, await upload(file)); } catch (error) { wrong(error.message); } finally { box.classList.remove("is-busy"); } });
    node.append(button(t("Foto of GIF uploaden", "Upload photo or GIF"), "secondary", () => input.click()), button(t("GIF zoeken", "Find a GIF"), "secondary", () => { pick = place; window.dispatchEvent(new CustomEvent("archive:klipy-open", { detail: { context: "club" } })); }), input);
    return node;
  }
  window.addEventListener("archive:klipy-selected", event => { if (event.detail?.context === "club" && pick && page) { const place = pick; pick = null; put(place, event.detail.url); } });

  function form() {
    const node = el("form", "cp-form"), motto = Object.assign(el("input"), { type: "text", maxLength: 80, value: page.motto || "" }), about = Object.assign(el("textarea"), { maxLength: 600, rows: 4, value: page.about || "" }), foot = el("div", "club-buttons");
    const field = (text, input) => { const label = el("label", "club-field"); label.append(el("span", "", text), input); return label; }, picture = (place, title) => { const row = el("div", "cp-pick"); row.append(el("strong", "", title), sources(place)); if (page[place]) row.lastChild.append(button(t("Weghalen", "Remove"), "secondary", () => put(place, ""))); return row; };
    foot.append(Object.assign(el("button", "primary", t("Opslaan", "Save")), { type: "submit" }), button(t("Klaar", "Done"), "secondary", () => { editing = false; paint(); }));
    node.append(field(t("Clubmotto", "Club motto"), motto), field(t("Over de club", "About the club"), about), picture("banner", t("Banner", "Banner")), picture("logo", t("Clubfoto", "Club picture")), foot);
    node.addEventListener("submit", async event => { event.preventDefault(); if (await call("voetbal_club_profile", { p_club: id, p: { motto: motto.value, about: about.value } })) { editing = false; paint(); tell(t("Clubpagina opgeslagen.", "Club page saved.")); } });
    return node;
  }
  function wall() {
    const node = el("section", "cp-wall"), list = el("ul", "cp-photos"); node.append(el("h4", "", t("Aan de muur", "On the wall"))); if (page.member) node.append(sources("wall"));
    if (!page.photos.length) node.append(el("p", "club-none", page.member ? t("Nog leeg. Hang de eerste foto of GIF op.", "Still empty. Put up the first photo or GIF.") : t("Hier hangt nog niks.", "Nothing here yet.")));
    list.append(...page.photos.map((photo, i) => {
      const row = el("li"), image = Object.assign(el("img"), { src: photo.url, alt: photo.by ? t(`Geplaatst door ${photo.by}`, `Posted by ${photo.by}`) : "", loading: "lazy" }); row.style.setProperty("--n", i % 5); row.append(image); if (photo.by) row.append(el("small", "k-raw", photo.by));
      if (photo.mine || page.boss) { const off = button("×", "cp-off", async () => { if (await ask(t("Deze foto van de muur halen?", "Take this picture off the wall?"), { yes: t("Weghalen", "Remove") })) call("voetbal_club_photo_remove", { p_photo: photo.id }); }); off.setAttribute("aria-label", t("Foto weghalen", "Remove picture")); row.append(off); }
      return row;
    })); node.append(list); return node;
  }
  function paint() {
    if (!page) { box.replaceChildren(); return; }
    const head = el("header", "cp-head"), words = el("div", "cp-words"), mark = el("div", "cp-mark"), body = el("div", "cp-body"), left = el("div", "cp-left"), people = el("ul", "cp-people"), stats = el("dl", "cp-stats"), row = page.table || {};
    if (page.banner) { head.classList.add("has-banner"); head.style.setProperty("--banner", style(page.banner)); }
    head.style.setProperty("--c1", page.c1); head.style.setProperty("--c2", page.c2); mark.append(page.logo ? Object.assign(el("img"), { src: page.logo, alt: "" }) : crest(page)); words.append(el("h3", "k-raw", page.name)); if (page.motto) words.append(el("p", "cp-motto k-raw", page.motto)); head.append(mark, words);
    if (page.boss) head.append(button(editing ? t("Klaar", "Done") : t("Pagina wijzigen", "Edit page"), "secondary", () => { editing = !editing; paint(); }));
    for (const [label, value] of [[t("Gespeeld", "Played"), row.played], [t("Gewonnen", "Won"), row.won], [t("Gelijk", "Drawn"), row.drawn], [t("Verloren", "Lost"), row.lost], [t("Punten", "Points"), row.points]]) { const cell = el("div"); cell.append(el("dt", "", label), el("dd", "", String(value ?? 0))); stats.append(cell); }
    people.append(...page.members.map(person => { const item = el("li"), image = Object.assign(el("img"), { src: person.avatar_url || "./assets/icons/profiel.svg", alt: "", loading: "lazy" }); image.style.objectPosition = person.avatar_position || "50% 50%"; item.append(image, el("strong", "k-raw", person.username)); if (person.id === page.owner) item.append(el("small", "", t("Eigenaar", "Owner"))); return item; }));
    if (page.about) left.append(el("p", "cp-about k-raw", page.about)); left.append(stats);
    if (page.last?.length) { const list = el("ul", "club-last"); list.append(...page.last.map(match => { const [mine, theirs] = match.team === 1 ? [match.s1, match.s2] : [match.s2, match.s1], item = el("li", match.winner === match.team ? "is-won" : match.winner ? "is-lost" : ""); item.append(el("b", "", `${mine}–${theirs}`), el("span", "k-raw", match.foe_club || "?")); return item; })); left.append(el("h4", "", t("Laatste wedstrijden", "Last matches")), list); }
    left.append(el("h4", "", t("Selectie", "Members")), people); body.append(left, wall()); box.replaceChildren(head, ...(editing && page.boss ? [form()] : []), body);
  }
  async function open(club) {
    const mine = ++turn; if (club !== id) { editing = false; page = null; id = club; box.replaceChildren(el("p", "club-none", t("Clubpagina laden…", "Loading club page…"))); }
    const { data, error } = await app().supabase.rpc("voetbal_club", { p_club: club }).then(answer => answer, () => ({ error: true })); if (mine !== turn) return;
    if (error || !data) { page = null; id = null; box.replaceChildren(el("p", "club-none", t(...WRONG[error ? "failed" : "not_found"]))); return; }
    page = data; if (!editing) paint();
  }
  return { open, close() { turn += 1; page = null; id = null; editing = false; box.replaceChildren(); }, shown: () => id };
}
