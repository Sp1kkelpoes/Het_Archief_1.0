import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { assignment, dossier, order, SYSTEM } from "./write.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Schizo Voetbal: one dossier per order, written by Gemini and kept for everybody.
// Refusals come back as { error } with status 200, so the page can say what is wrong.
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

    const wanted = order(await req.json().catch(() => null));
    if (!wanted) return json({ error: "invalid" });
    const { data: allowed, error: claimError } = await admin.rpc("schizo__claim", { p_user: user.id });
    if (claimError) throw claimError;
    if (allowed !== "ok") return json({ error: allowed });

    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": geminiKey },
      signal: AbortSignal.timeout(45000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: "user", parts: [{ text: assignment(wanted) }] }],
        generationConfig: { temperature: 1.2, topP: 0.95, maxOutputTokens: 4000, responseMimeType: "application/json" },
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("schizo-voetbal gemini", response.status, String(result?.error?.message || "").slice(0, 300));
      return json({ error: "gemini" });
    }
    const body = dossier((result?.candidates?.[0]?.content?.parts || []).map((part: { text?: string }) => part.text || "").join(""));
    if (!body) { console.error("schizo-voetbal: unreadable answer", result?.candidates?.[0]?.finishReason); return json({ error: "gemini" }); }
    const { data, error } = await admin.from("schizo_dossiers").insert({ user_id: user.id, ...wanted, body }).select("id,user_id,created_at,match,decade,obsession,length,body").single();
    if (error) throw error;
    return json({ dossier: data });
  } catch (error) {
    console.error("schizo-voetbal", error instanceof Error ? error.message : "unknown");
    return json({ error: "server" }, 500);
  }
});
