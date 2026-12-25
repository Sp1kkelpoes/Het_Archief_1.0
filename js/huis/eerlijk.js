// The sums behind every draw, the same as in the database (supabase/kist.sql, huis.sql).
// With the server seed that is shown afterwards, everybody can do them again here.
const text = new TextEncoder(), hex = buffer => [...new Uint8Array(buffer)].map(b => b.toString(16).padStart(2, "0")).join("");
export const hash = async value => hex(await crypto.subtle.digest("SHA-256", text.encode(value)));

// count numbers from 0 up to 1: HMAC-SHA256 over "client:nonce:0", ":1"...; 4 bytes each.
export async function draw(server, client, nonce, count) {
  const key = await crypto.subtle.importKey("raw", text.encode(server), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), out = [];
  for (let c = 0; out.length < count; c += 1) {
    const view = new DataView(await crypto.subtle.sign("HMAC", key, text.encode(`${client}:${nonce}:${c}`)));
    for (let i = 0; i < 8 && out.length < count; i += 1) out.push(view.getUint32(i * 4) / 4294967296);
  }
  return out;
}
export function places(f, from, n, k) {
  const pool = Array.from({ length: n }, (_, i) => i), got = [];
  for (let i = 0; i < k; i += 1) got.push(...pool.splice(Math.floor(f[from + i] * (n - i)), 1));
  return got;
}
// What is in a box, and which thing two numbers give. items: the whole catalogue.
export const poolOf = (box, level, items) => items.filter(item => item.pool !== false && item.rarity === level && (!box.slots || box.slots.includes(item.slot))).map(item => item.id).sort((a, b) => (a < b ? -1 : 1));
export function pull(box, first, second, items) {
  let roll = Math.floor(first * 100000), level = 0;
  const parts = box.items ? box.weights : box.odds;
  while ((roll -= parts[level]) >= 0) level += 1;
  if (box.items) return box.items[level];
  const pool = poolOf(box, level + 1, items);
  return pool[Math.floor(second * pool.length)];
}
export const TOWER = { makkelijk: [4, 1], gewoon: [3, 1], moeilijk: [2, 1], expert: [3, 2], meester: [4, 3] };
export const crashAt = f => Math.min(5000, Math.max(1, Math.floor(99 / (1 - f)) / 100));

// One draw of somebody's own seeds, by game.
export async function outcome(kind, server, client, nonce, set = {}) {
  if (kind === "plinko") { const f = await draw(server, client, nonce, set.rows); return { path: f.map(x => (x >= .5 ? 1 : 0)), slot: f.filter(x => x >= .5).length }; }
  if (kind === "keno") return { draw: places(await draw(server, client, nonce, 10), 0, 40, 10).map(n => n + 1) };
  if (kind === "mijnen") return { hide: places(await draw(server, client, nonce, set.mines), 0, 25, set.mines) };
  if (kind === "toren") { const [n, k] = TOWER[set.level], f = await draw(server, client, nonce, 9 * k); return { hide: Array.from({ length: 9 }, (_, r) => places(f, r * k, n, k)) }; }
  if (kind === "blackjack") return { deck: (await draw(server, client, nonce, 52)).map(x => Math.floor(x * 52)) };
  return { roll: (await draw(server, client, nonce, 1))[0] };
}
export async function box(definition, server, client, nonce, count, items) {
  const f = await draw(server, client, nonce, count * 2);
  return Array.from({ length: count }, (_, i) => pull(definition, f[i * 2], f[i * 2 + 1], items));
}
export async function round(kind, server, id) { const [f] = await draw(server, id, 0, 1); return kind === "crash" ? crashAt(f) : Math.floor(f * 15); }
// A whole battle: every find, and what the coin or the wheel said.
export async function battle(b, items) {
  const client = `${b.id}:${b.users.map(user => user || "bot").join(",")}`, seats = b.users.length;
  const pulls = await Promise.all(b.boxes.map(async (id, r) => { const f = await draw(b.seed, client, r + 1, seats * 2); return Array.from({ length: seats }, (_, s) => pull(b.kit[id], f[s * 2], f[s * 2 + 1], items)); }));
  return { hash: await hash(b.seed), pulls, roll: (await draw(b.seed, client, 2001, 1))[0] };
}
