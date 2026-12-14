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

function encodeBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value.replace(/\s/g, ""));
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json({ error: "Login vereist" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const githubToken = Deno.env.get("GITHUB_TOKEN");

  if (!supabaseUrl || !serviceKey || !githubToken) {
    return json({ error: "Serverconfiguratie ontbreekt. Controleer de Supabase Secrets." }, 500);
  }

  const db = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  const jwt = authorization.slice(7);
  const { data: authData, error: authError } = await db.auth.getUser(jwt);
  if (authError || !authData.user) return json({ error: "Je moet ingelogd zijn om muziek te uploaden." }, 401);

  let body: {
    action?: string;
    path?: string;
    name?: string;
    filename?: string;
    content?: string;
    files?: Array<{ filename?: string; content?: string }>;
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Ongeldige uploadgegevens." }, 400);
  }

  const owner = "sp1kkelpoes";
  const repo = "Het_Archief_1.0";
  const branch = "main";
  const apiBase = `https://api.github.com/repos/${owner}/${repo}`;
  const headers = {
    "Accept": "application/vnd.github+json",
    "Authorization": `Bearer ${githubToken}`,
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json"
  };

  if (body.action === "rename") {
    // Validate the folder and extension, but do not restrict valid Unicode/special
    // characters in existing filenames. The exact path is checked against music.json below.
    const requestedPath = body.path;
    const requestedFile = typeof requestedPath === "string" ? requestedPath.slice("music/".length) : "";
    if (
      typeof requestedPath !== "string" ||
      !requestedPath.startsWith("music/") ||
      !requestedFile ||
      requestedFile.includes("/") ||
      requestedFile.includes("\\") ||
      !/\.(mp3|webm|mp4)$/i.test(requestedFile)
    ) {
      return json({ error: "Ongeldig muziekbestand." }, 400);
    }
    if (typeof body.name !== "string") return json({ error: "Vul een nieuwe naam in." }, 400);
    const cleanName = body.name.normalize("NFKC")
      .replace(/\.(mp3|webm|mp4)$/i, "")
      .replace(/[\/\\]/g, "")
      .replace(/[^\p{L}\p{N} ._()'!&,-]/gu, "")
      .trim().replace(/\s+/g, " ").slice(0, 100);
    if (!cleanName) return json({ error: "De naam is ongeldig." }, 400);

    for (let attempt = 0; attempt < 5; attempt++) {
      const manifestResponse = await fetch(`${apiBase}/contents/music.json?ref=${branch}`, { headers });
      if (!manifestResponse.ok) return json({ error: "Muzieklijst ophalen mislukt." }, 502);
      const manifestFile = await manifestResponse.json();
      const library = JSON.parse(new TextDecoder().decode(decodeBase64(manifestFile.content || "")));
      if (!Array.isArray(library)) return json({ error: "Ongeldige muzieklijst." }, 500);
      const song = library.find((entry: { path?: string }) => entry.path === body.path);
      if (!song) return json({ error: "Dit nummer staat niet (meer) in de muzieklijst." }, 404);

      song.name = cleanName;
      const updatedBytes = new TextEncoder().encode(JSON.stringify(library, null, 2) + "\n");
      const saveResponse = await fetch(`${apiBase}/contents/music.json`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: `Wijzig muzieknaam: ${cleanName}`,
          content: encodeBase64(updatedBytes),
          sha: manifestFile.sha,
          branch
        })
      });
      if (saveResponse.ok) return json({ success: true, name: cleanName });
      if (saveResponse.status !== 409 && saveResponse.status !== 422) {
        return json({ error: `Naam wijzigen mislukt (HTTP ${saveResponse.status}).` }, 502);
      }
    }
    return json({ error: "De muzieklijst veranderde tegelijk. Probeer het nog een keer." }, 409);
  }

  if (typeof body.filename !== "string" || typeof body.content !== "string") {
    return json({ error: "Bestandsnaam of bestand ontbreekt." }, 400);
  }

  const extension = body.filename.toLowerCase().match(/\.(mp3|webm|mp4)$/)?.[1];
  if (!extension) return json({ error: "Alleen MP3-, WEBM- en MP4-bestanden zijn toegestaan." }, 400);

  const safeName = body.filename
    .normalize("NFKC")
    .replace(/[\/\\]/g, "")
    .replace(/[^\p{L}\p{N}._ -]/gu, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 120);

  if (!safeName || !safeName.toLowerCase().endsWith(`.${extension}`)) {
    return json({ error: "Ongeldige bestandsnaam." }, 400);
  }

  let bytes: Uint8Array;
  try {
    bytes = decodeBase64(body.content);
  } catch {
    return json({ error: "Het bestand kon niet worden gelezen." }, 400);
  }

  if (bytes.length === 0) return json({ error: "Het bestand is leeg." }, 400);
  if (bytes.length > 20 * 1024 * 1024) return json({ error: "Maximale bestandsgrootte is 20 MB." }, 413);

  const filename = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}`;
  try {
    const uploadResponse = await fetch(`${apiBase}/contents/music/${encodeURIComponent(filename)}`, {
      method: "PUT",
      headers,
      body: JSON.stringify({
        message: `Community muziek upload: ${safeName}`,
        content: encodeBase64(bytes),
        branch
      })
    });

    if (!uploadResponse.ok) {
      const detail = await uploadResponse.text();
      console.error("GitHub upload mislukt:", uploadResponse.status, detail);
      return json({ error: `GitHub kon het bestand niet opslaan (HTTP ${uploadResponse.status}).` }, 502);
    }

    let manifestUpdated = false;
    let lastError = "";

    for (let attempt = 0; attempt < 3; attempt++) {
      const manifestResponse = await fetch(`${apiBase}/contents/music.json?ref=${branch}`, { headers });
      if (!manifestResponse.ok) {
        lastError = `music.json ophalen mislukt (HTTP ${manifestResponse.status}).`;
        break;
      }

      const manifestFile = await manifestResponse.json();
      const manifestBytes = decodeBase64(manifestFile.content || "");
      let library: unknown;

      try {
        library = JSON.parse(new TextDecoder().decode(manifestBytes));
      } catch {
        lastError = "music.json bevat geen geldige JSON.";
        break;
      }

      if (!Array.isArray(library)) {
        lastError = "music.json heeft niet het verwachte formaat.";
        break;
      }

      library.push({
        name: safeName.replace(/\.(mp3|webm|mp4)$/i, ""),
        path: `music/${filename}`,
        url: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/music/${encodeURIComponent(filename)}`
      });

      const updatedBytes = new TextEncoder().encode(JSON.stringify(library, null, 2) + "\n");
      const saveResponse = await fetch(`${apiBase}/contents/music.json`, {
        method: "PUT",
        headers,
        body: JSON.stringify({
          message: `Voeg community muziek toe: ${safeName}`,
          content: encodeBase64(updatedBytes),
          sha: manifestFile.sha,
          branch
        })
      });

      if (saveResponse.ok) {
        manifestUpdated = true;
        break;
      }

      lastError = `music.json bijwerken mislukt (HTTP ${saveResponse.status}).`;
      if (saveResponse.status !== 409 && saveResponse.status !== 422) break;
    }

    if (!manifestUpdated) {
      console.error("Manifest niet bijgewerkt:", lastError);
      return json({
        error: `Het bestand staat mogelijk al in GitHub, maar de muzieklijst kon niet worden bijgewerkt: ${lastError}`
      }, 502);
    }

    return json({ success: true, filename, message: "Muziek is toegevoegd aan Het Archief." });
  } catch (error) {
    console.error("Uploadfunctie:", error);
    return json({ error: "Upload mislukt door een tijdelijke serverfout." }, 500);
  }
});
