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
      if (attempt < 4) await new Promise(resolve => setTimeout(resolve, Math.min(300 * (2 ** attempt), 3000)));
    }
    return json({ error: "De muzieklijst veranderde tegelijk. Probeer het nog een keer." }, 409);
  }

  const inputFiles = Array.isArray(body.files) ? body.files : [{ filename: body.filename, content: body.content }];
  if (!inputFiles.length) return json({ error: "Kies minimaal één muziekbestand." }, 400);
  if (inputFiles.length > 1) return json({ error: "Verstuur bestanden één voor één. De website regelt de bulk-upload automatisch." }, 400);

  const failed: Array<{ filename: string; error: string }> = [];
  const uploaded: Array<{ filename: string; name: string; path: string; url: string }> = [];
  const item = inputFiles[0];
  const originalName = typeof item?.filename === "string" ? item.filename : "";
  const content = typeof item?.content === "string" ? item.content : "";
  const extension = originalName.toLowerCase().match(/\.(mp3|webm|mp4)$/)?.[1];
  if (!extension || !content) {
    failed.push({ filename: originalName || "(onbekend bestand)", error: "Alleen MP3-, WEBM- en MP4-bestanden met inhoud zijn toegestaan." });
    return json({ success: false, uploaded, failed }, 400);
  }

  const safeName = originalName.normalize("NFKC").replace(/[\/\\]/g, "")
    .replace(/[^\p{L}\p{N}._ -]/gu, "").trim().replace(/\s+/g, "-").slice(0, 120);
  if (!safeName || !safeName.toLowerCase().endsWith("." + extension)) {
    failed.push({ filename: originalName, error: "Ongeldige bestandsnaam." });
    return json({ success: false, uploaded, failed }, 400);
  }

  // De browser stuurt Base64 al aan. Decodeer en encodeer audio niet opnieuw:
  // dat maakte meerdere grote kopieën in het Edge Function-geheugen en veroorzaakte 546's.
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(content)) {
    failed.push({ filename: originalName, error: "Het bestand bevat ongeldige Base64-inhoud." });
    return json({ success: false, uploaded, failed }, 400);
  }
  const padding = content.endsWith("==") ? 2 : content.endsWith("=") ? 1 : 0;
  const fileBytes = Math.floor(content.length * 3 / 4) - padding;
  if (!fileBytes) {
    failed.push({ filename: originalName, error: "Het bestand is leeg." });
    return json({ success: false, uploaded, failed }, 400);
  }
  if (fileBytes > 10 * 1024 * 1024) {
    failed.push({ filename: originalName, error: "Maximale bestandsgrootte is 10 MB." });
    return json({ success: false, uploaded, failed }, 413);
  }

  const filename = String(Date.now()) + "-" + crypto.randomUUID().slice(0, 8) + "-" + safeName;
  let uploadResponse: Response | null = null;
  let uploadDetail = "";
  // GitHub kan de branch intussen door een andere upload zien veranderen (409).
  for (let attempt = 0; attempt < 5; attempt++) {
    uploadResponse = await fetch(apiBase + "/contents/music/" + encodeURIComponent(filename), {
      method: "PUT", headers,
      body: JSON.stringify({
        message: "Community muziek upload: " + safeName,
        content,
        branch
      })
    });
    if (uploadResponse.ok) break;
    uploadDetail = await uploadResponse.text();
    if (uploadResponse.status !== 409 || attempt === 4) break;
    console.warn("GitHub branch-conflict bij muziekbestand; nieuwe poging:", attempt + 1, uploadDetail);
    await new Promise(resolve => setTimeout(resolve, Math.min(300 * (2 ** attempt), 3000)));
  }

  if (!uploadResponse?.ok) {
    console.error("GitHub upload mislukt:", uploadResponse?.status, uploadDetail);
    failed.push({
      filename: originalName,
      error: "GitHub kon het bestand niet opslaan (HTTP " + (uploadResponse?.status || "onbekend") + ")."
    });
    return json({ success: false, uploaded, failed });
  }

  uploaded.push({
    filename: originalName,
    name: safeName.replace(/\.(mp3|webm|mp4)$/i, ""),
    path: "music/" + filename,
    url: "https://raw.githubusercontent.com/" + owner + "/" + repo + "/" + branch + "/music/" + encodeURIComponent(filename)
  });

  let manifestUpdated = false;
  let lastError = "";
  for (let attempt = 0; attempt < 6; attempt++) {
    const manifestResponse = await fetch(apiBase + "/contents/music.json?ref=" + branch, { headers });
    if (!manifestResponse.ok) {
      lastError = "music.json ophalen mislukt (HTTP " + manifestResponse.status + ").";
      if (manifestResponse.status === 409 && attempt < 5) {
        await new Promise(resolve => setTimeout(resolve, Math.min(300 * (2 ** attempt), 3000)));
        continue;
      }
      break;
    }
    const manifestFile = await manifestResponse.json();
    let library: unknown;
    try { library = JSON.parse(new TextDecoder().decode(decodeBase64(manifestFile.content || ""))); }
    catch { lastError = "music.json bevat geen geldige JSON."; break; }
    if (!Array.isArray(library)) { lastError = "music.json heeft niet het verwachte formaat."; break; }
    for (const song of uploaded) library.push({ name: song.name, path: song.path, url: song.url });
    const updatedBytes = new TextEncoder().encode(JSON.stringify(library, null, 2) + "\n");
    const saveResponse = await fetch(apiBase + "/contents/music.json", {
      method: "PUT", headers,
      body: JSON.stringify({
        message: "Voeg communitynummer toe",
        content: encodeBase64(updatedBytes), sha: manifestFile.sha, branch
      })
    });
    if (saveResponse.ok) { manifestUpdated = true; break; }
    lastError = "music.json bijwerken mislukt (HTTP " + saveResponse.status + ").";
    if (saveResponse.status !== 409 && saveResponse.status !== 422) break;
    if (attempt < 5) {
      console.warn("GitHub-conflict bij music.json; manifest opnieuw ophalen:", attempt + 1);
      await new Promise(resolve => setTimeout(resolve, Math.min(300 * (2 ** attempt), 3000)));
    }
  }
  if (!manifestUpdated) {
    console.error("Manifest niet bijgewerkt:", lastError);
    return json({
      success: false, uploaded: [],
      failed: [{
        filename: originalName,
        error: "Bestand staat mogelijk al in GitHub, maar kon niet aan de muzieklijst worden toegevoegd: " + lastError
      }]
    }, 502);
  }
  return json({
    success: failed.length === 0,
    uploaded: uploaded.map(song => ({ filename: song.filename, path: song.path })),
    failed,
    message: uploaded.length + " van " + inputFiles.length + " nummers toegevoegd aan Het Archief."
  });

});
