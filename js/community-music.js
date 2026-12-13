const cfg = window.ARCHIVE_CONFIG || {};
const supabase = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

const form = document.getElementById("community-upload-form");
const fileInput = document.getElementById("community-music-file");
const button = document.getElementById("community-upload-button");
const status = document.getElementById("community-upload-status");

form.addEventListener("submit", async event => {
  event.preventDefault();

  const file = fileInput.files?.[0];
  if (!file) {
    status.textContent = "Kies eerst een muziekbestand.";
    return;
  }

  if (!/\.(mp3|webm|mp4)$/i.test(file.name)) {
    status.textContent = "Alleen MP3-, WEBM- en MP4-bestanden zijn toegestaan.";
    return;
  }

  if (file.size > 20 * 1024 * 1024) {
    status.textContent = "Het bestand mag maximaal 20 MB zijn.";
    return;
  }

  button.disabled = true;
  status.textContent = "Uploaden...";

  try {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) {
      throw new Error("Je moet ingelogd zijn om muziek te uploaden.");
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 0x8000) {
      binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
    }

    const { data, error } = await supabase.functions.invoke("upload-music", {
      body: { filename: file.name, content: btoa(binary) }
    });

    if (error) {
      let message = error.message || "Upload mislukt.";
      try {
        const details = await error.context.json();
        if (details.error) message = details.error;
      } catch {}
      throw new Error(message);
    }

    if (data?.error) throw new Error(data.error);

    status.textContent = "Gelukt! Het nummer wordt toegevoegd aan de muziekbibliotheek.";
    fileInput.value = "";
    window.dispatchEvent(new Event("archive:music-uploaded"));
  } catch (error) {
    console.error("Community muziek upload:", error);
    status.textContent = error.message || "Upload mislukt.";
  } finally {
    button.disabled = false;
  }
});
