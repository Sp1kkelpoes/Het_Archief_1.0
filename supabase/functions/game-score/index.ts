import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
// Exact copy of js/games/tegenslag-engine.js: the run is played again here.
import { MAX_STEPS, RATE, replay } from "./engine.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY = 1_500_000;

// The client never sends a score, only what the player did. The score that is
// stored is the one that comes out of replaying those moves with the server's seed.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user }, error: authError } = await admin.auth.getUser(token);
    if (authError || !user) return json({ error: "not_signed_in" }, 401);

    const text = await req.text();
    if (text.length > MAX_BODY) return json({ error: "too_large" }, 413);
    const { run, steps, log } = JSON.parse(text);
    if (typeof run !== "string" || !UUID.test(run) || !Number.isInteger(steps) || steps < 1 || steps > MAX_STEPS || !Array.isArray(log)) {
      return json({ error: "invalid" }, 400);
    }
    const { data: ticket, error: seedError } = await admin.rpc("game_run_seed", { p_run: run, p_user: user.id });
    if (seedError) throw seedError;
    if (!ticket) return json({ error: "unknown_run" }, 404);
    // Nobody can have played longer than the time since the run was handed out.
    if (Number(ticket.age) + 2 < steps / RATE) return json({ error: "too_fast" }, 422);

    const result = replay(Number(ticket.seed), log, steps);
    if (!result) return json({ error: "does_not_match" }, 422);
    const { data, error } = await admin.rpc("game_run_finish", {
      p_run: run, p_user: user.id, p_score: result.score, p_edition: result.edition, p_rally: result.bestRally,
    });
    if (error) throw error;
    return json(data);
  } catch (error) {
    console.error("game-score", error instanceof Error ? error.message : "unknown");
    return json({ error: "server" }, 500);
  }
});
