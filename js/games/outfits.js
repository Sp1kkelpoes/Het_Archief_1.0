// What somebody wears. Known at once or a moment later, after "changed" was called.
const known = new Map(), waiting = new Map();
const app = () => window.ArchiveApp;
export function outfitOf(user, changed) {
  if (!user) return null;
  if (known.has(user)) { if (changed && waiting.has(user)) waiting.get(user).add(changed); return known.get(user); }
  known.set(user, null);
  waiting.set(user, new Set(changed ? [changed] : []));
  app().supabase.from("kist_outfits").select("user_id,outfit").eq("user_id", user).maybeSingle().then(({ data }) => {
    const calls = waiting.get(user) || [];
    waiting.delete(user);
    if (data) { known.set(user, data.outfit); calls.forEach(call => call()); }
  }, () => { waiting.delete(user); known.delete(user); });
  return null;
}
// Somebody changed clothes: ask again next time.
export const forget = user => { known.delete(user); waiting.delete(user); };
window.addEventListener("archive:session-ended", () => { known.clear(); waiting.clear(); });
