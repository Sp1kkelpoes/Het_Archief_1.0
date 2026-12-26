import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { answer, bondQuestion, BOND, question, SYSTEM } from "./write.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// After a match one browser asks for the newspaper and says what happened, in numbers. The database decides
// whether this match may have one, keeps only the numbers, and stores what comes back for good. No names go
// to Gemini: it writes [3] for the man on place 3, and the page puts the name in.
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) return json({ error: "not_configured" }, 503);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
    const { data: { user }, error: authError } = await admin.auth.getUser(token);
    if (authError || !user) return json({ error: "not_signed_in" }, 401);

    const { room, facts: seen, bond } = await req.json().catch(() => ({}));
    // The daily paper of the federation: the database knows by itself what happened yesterday.
    if (bond !== true && (typeof room !== "string" || !UUID.test(room))) return json({ error: "invalid" }, 400);
    const { data: facts, error } = bond === true ? await admin.rpc("voetbal__bond_paper_ask", { p_user: user.id }) : await admin.rpc("voetbal__paper_ask", { p_room: room, p_user: user.id, p: seen && typeof seen === "object" ? seen : {} });
    if (error) throw error;
    if (!facts) return json({ ok: false });

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
      signal: AbortSignal.timeout(40000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: facts.kind === "bond" ? BOND : SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: facts.kind === "bond" ? bondQuestion(facts) : question(facts) }] }],
        generationConfig: { temperature: 1.2, topP: 0.96, maxOutputTokens: 6000, responseMimeType: "application/json" },
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("voetbal-krant gemini", response.status, String(result?.error?.message || "").slice(0, 300));
      return json({ ok: false });
    }
    const plan = answer((result?.candidates?.[0]?.content?.parts || []).map((part: { text?: string }) => part.text || "").join(""));
    if (!plan) { console.error("voetbal-krant: unreadable answer", result?.candidates?.[0]?.finishReason); return json({ ok: false }); }
    const { data: told, error: sayError } = await admin.rpc("voetbal__paper_say", { p_id: facts.id, p_body: plan });
    if (sayError) throw sayError;
    return json({ ok: !!told });
  } catch (error) {
    console.error("voetbal-krant", error instanceof Error ? error.message : "unknown");
    return json({ error: "server" }, 500);
  }
});
