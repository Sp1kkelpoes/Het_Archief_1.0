const cfg = window.ARCHIVE_CONFIG || {};
const supabase = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

const form = document.getElementById("community-upload-form");
const fileInput = document.getElementById("community-music-file");
const button = document.getElementById("community-upload-button");
const status = document.getElementById("community-upload-status");
const musicList = document.getElementById("community-music-list");
const refreshButton = document.getElementById("community-music-refresh");
const searchInput = document.getElementById("community-music-search");
let communitySongs = [];

const repo = cfg.GITHUB_REPO || "Het_Archief_1.0";
const owner = cfg.GITHUB_OWNER || "sp1kkelpoes";
const branch = cfg.GITHUB_BRANCH || "main";

function extensionOf(path) {
  return path.match(/\.(mp3|webm|mp4)$/i)?.[0] || "";
}

function displayName(song) {
  const raw = song.name || song.path.split("/").pop();
  const ext = extensionOf(song.path);
  return ext && raw.toLowerCase().endsWith(ext.toLowerCase())
    ? raw.slice(0, -ext.length)
    : raw;
}

function renderCommunityMusic() {
  const query = (searchInput?.value || "").trim().toLocaleLowerCase();
  const filteredSongs = communitySongs.filter(song => displayName(song).toLocaleLowerCase().includes(query));
  musicList.replaceChildren();

  if (!filteredSongs.length) {
    musicList.textContent = communitySongs.length
      ? "Geen nummers gevonden voor deze zoekopdracht."
      : "Nog geen communitymuziek.";
    return;
  }

  for (const song of filteredSongs) {
    const row = document.createElement("div");
    row.className = "community-music-row";

    const info = document.createElement("div");
    info.className = "community-music-info";
    const title = document.createElement("strong");
    title.textContent = displayName(song);
    const ext = document.createElement("small");
    ext.textContent = extensionOf(song.path).replace(".", "").toUpperCase();
    info.append(title, ext);

    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "secondary community-rename-button";
    edit.textContent = "✎ Naam wijzigen";
    edit.addEventListener("click", () => showRenameEditor(row, song, title, edit));

    row.append(info, edit);
    musicList.append(row);
  }
}

async function loadCommunityMusic() {
  musicList.textContent = "Muzieklijst laden...";
  try {
    const response = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/music.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Muzieklijst kon niet worden geladen.");
    const songs = await response.json();
    if (!Array.isArray(songs)) throw new Error("Ongeldige muzieklijst.");
    communitySongs = songs;
    renderCommunityMusic();
  } catch (error) {
    musicList.textContent = error.message || "Muzieklijst laden mislukt.";
  }
}

function showRenameEditor(row, song, title, editButton) {
  if (row.querySelector(".community-rename-form")) return;
  const form = document.createElement("form");
  form.className = "community-rename-form";

  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = 100;
  input.required = true;
  input.autocomplete = "off";
  input.value = displayName(song);
  input.setAttribute("aria-label", "Nieuwe naam van het nummer");

  const save = document.createElement("button");
  save.type = "submit";
  save.className = "primary";
  save.textContent = "Opslaan";

  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "secondary";
  cancel.textContent = "Annuleren";
  cancel.addEventListener("click", () => form.remove());

  form.append(input, save, cancel);
  row.append(form);
  input.focus();
  input.select();

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const name = input.value.trim().replace(/\.(mp3|webm|mp4)$/i, "").trim();
    if (!name) {
      input.setCustomValidity("Vul een naam in.");
      input.reportValidity();
      return;
    }
    save.disabled = true;
    cancel.disabled = true;
    save.textContent = "Opslaan...";
    try {
      const { data, error } = await supabase.functions.invoke("upload-music", {
        body: { action: "rename", path: song.path, name }
      });
      if (error) {
        let message = error.message || "Naam wijzigen mislukt.";
        try {
          const details = await error.context.json();
          if (details.error) message = details.error;
        } catch {}
        throw new Error(message);
      }
      if (data?.error) throw new Error(data.error);
      song.name = name;
      title.textContent = name;
      window.dispatchEvent(new CustomEvent("archive:music-renamed", { detail: { path: song.path, name } }));
      editButton.textContent = "✓ Opgeslagen";
      form.remove();
      window.dispatchEvent(new Event("archive:music-uploaded"));
      setTimeout(() => { editButton.textContent = "✎ Naam wijzigen"; }, 1800);
    } catch (error) {
      alert(error.message || "Naam wijzigen mislukt.");
      save.disabled = false;
      cancel.disabled = false;
      save.textContent = "Opslaan";
    }
  });
}

refreshButton?.addEventListener("click", loadCommunityMusic);
searchInput?.addEventListener("input", renderCommunityMusic);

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
    await loadCommunityMusic();
  } catch (error) {
    console.error("Community muziek upload:", error);
    status.textContent = error.message || "Upload mislukt.";
  } finally {
    button.disabled = false;
  }
});

loadCommunityMusic();
