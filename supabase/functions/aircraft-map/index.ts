import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" }
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "Login vereist" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Serverconfiguratie ontbreekt" }, 500);

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  // De Edge Function gateway controleert de ingelogde JWT.
  // Cache is gedeeld via één afgeschermde database-rij.
  const { data: cached } = await db
    .from("aircraft_cache")
    .select("payload,fetched_at")
    .eq("id", 1)
    .maybeSingle();

  if (cached?.payload && Date.now() - new Date(cached.fetched_at).getTime() < 90000) {
    return json(cached.payload);
  }

  try {
    const endpoint = "https://opendata.adsb.fi/api/v3/lat/52.15/lon/5.35/dist/250";
    const response = await fetch(endpoint, {
      headers: { "Accept": "application/json", "User-Agent": "HetArchief-FlightMap/1.0" }
    });

    if (!response.ok) {
      if (cached?.payload) return json({ ...cached.payload, stale: true });
      return json({ error: `ADS-B-bron gaf HTTP ${response.status}` }, 502);
    }

    const payload = await response.json();
    if (!Array.isArray(payload?.ac)) {
      if (cached?.payload) return json({ ...cached.payload, stale: true });
      return json({ error: "Ongeldig antwoord van vliegtuigbron" }, 502);
    }

    const { error: cacheError } = await db.from("aircraft_cache").upsert({
      id: 1,
      payload,
      fetched_at: new Date().toISOString()
    });
    if (cacheError) console.error("Cache opslaan mislukt:", cacheError.message);

    return json(payload);
  } catch (error) {
    console.error("Aircraft API:", error);
    if (cached?.payload) return json({ ...cached.payload, stale: true });
    return json({ error: "Vliegtuigbron tijdelijk niet bereikbaar" }, 502);
  }
});