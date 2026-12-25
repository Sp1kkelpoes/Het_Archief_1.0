const cfg = window.ARCHIVE_CONFIG || {};
// Deel de auth-client met app.js zodat er maar één GoTrueClient bestaat.
window.ARCHIVE_SUPABASE ||= window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
const supabase = window.ARCHIVE_SUPABASE;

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

// Zonder accenten, streepjes en hoofdletters, zodat "over the horizon" ook Over_the_Horizon vindt.
function searchable(text) {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function renderCommunityMusic() {
  const words = searchable(searchInput?.value || "").split(" ").filter(Boolean);
  const filteredSongs = communitySongs.filter(song => { const name = searchable(displayName(song)); return words.every(word => name.includes(word)); });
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

    const cover = document.createElement("img");
    cover.className = "community-music-cover";
    cover.alt = "";
    cover.src = song.cover_url || "";
    if(!song.cover_url)cover.classList.add("is-empty");
    const info = document.createElement("div");
    info.className = "community-music-info";
    const title = document.createElement("strong");
    title.textContent = displayName(song);
    const ext = document.createElement("small");
    ext.textContent = extensionOf(song.path).replace(".", "").toUpperCase();
    info.append(title, ext);

    const actions = document.createElement("div");
    actions.className = "community-music-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "secondary community-rename-button";
    edit.textContent = "Naam wijzigen"; edit.dataset.ico = "bewerken";
    edit.addEventListener("click", () => showRenameEditor(row, song, title, edit));
    const coverInput = document.createElement("input");
    coverInput.type = "file";
    coverInput.accept = "image/png,image/jpeg,image/webp,image/gif";
    coverInput.className = "community-cover-input";
    coverInput.setAttribute("aria-label","Cover kiezen voor "+displayName(song));
    const coverButton = document.createElement("button");
    coverButton.type = "button";
    coverButton.className = "secondary community-cover-button";
    coverButton.textContent = "Cover wijzigen"; coverButton.dataset.ico = "afbeelding";
    coverButton.addEventListener("click",()=>coverInput.click());
    const gifButton = document.createElement("button");
    gifButton.type = "button";
    gifButton.className = "secondary community-cover-gif-button";
    gifButton.textContent = "GIF zoeken";
    gifButton.dataset.path = song.path;
    gifButton.addEventListener("click",()=>window.dispatchEvent(new CustomEvent("archive:klipy-open",{detail:{context:"music-cover",path:song.path}})));
    const coverStatus = document.createElement("small");
    coverStatus.className = "community-cover-status";
    coverInput.addEventListener("change",()=>uploadSongCover(song,coverInput,cover,coverStatus,coverButton));
    actions.append(coverButton,gifButton,edit,coverInput,coverStatus);
    row.append(cover,info,actions);
    musicList.append(row);
  }
}

async function uploadSongCover(song,input,preview,status,button,providedFile=null){
  const file=providedFile||input.files?.[0];if(!file)return;
  const allowed=["image/png","image/jpeg","image/webp","image/gif"];
  if(!allowed.includes(file.type)){status.textContent="Kies JPG, PNG, WebP of GIF.";input.value="";return;}
  if(file.size>5*1024*1024){status.textContent="Een cover mag maximaal 5 MB zijn.";input.value="";return;}
  button.disabled=true;status.textContent="Cover uploaden...";
  try{
    const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
    if(sessionError||!sessionData.session)throw new Error("Je moet ingelogd zijn.");
    const key=btoa(unescape(encodeURIComponent(song.path))).replace(/[+/=]/g,"_");
    const ext=file.type==="image/gif"?"gif":file.type==="image/png"?"png":file.type==="image/webp"?"webp":"jpg";
    const storagePath="covers/"+key+"."+ext;
    const {error:uploadError}=await supabase.storage.from("music-covers").upload(storagePath,file,{upsert:true,contentType:file.type,cacheControl:"3600"});
    if(uploadError)throw uploadError;
    const {data:publicData}=supabase.storage.from("music-covers").getPublicUrl(storagePath);
    const coverUrl=publicData.publicUrl+"?v="+Date.now();
    const {error:saveError}=await supabase.from("music_covers").upsert({path:song.path,cover_url:coverUrl,storage_path:storagePath,updated_by:sessionData.session.user.id,updated_at:new Date().toISOString()},{onConflict:"path"});
    if(saveError)throw saveError;
    song.cover_url=coverUrl;preview.src=coverUrl;preview.classList.remove("is-empty");
    window.dispatchEvent(new CustomEvent("archive:music-cover-updated",{detail:{path:song.path,cover_url:coverUrl}}));
    status.textContent=file.type==="image/gif"?"Geanimeerde GIF-cover opgeslagen!":"Cover opgeslagen!";
  }catch(error){console.error("Cover upload mislukt:",error);status.textContent=error.message||"Cover uploaden mislukt.";}
  finally{button.disabled=false;if(input)input.value="";}
}

window.addEventListener("archive:klipy-selected",async event=>{
  const detail=event.detail||{};
  if(detail.context!=="music-cover"||!detail.path||!detail.url)return;
  const song=communitySongs.find(item=>item.path===detail.path);
  const row=[...musicList.querySelectorAll(".community-music-row")].find(item=>item.querySelector(".community-cover-gif-button")?.dataset.path===detail.path);
  if(!song||!row)return;
  const preview=row.querySelector(".community-music-cover");
  const status=row.querySelector(".community-cover-status");
  const button=row.querySelector(".community-cover-gif-button");
  const input=row.querySelector(".community-cover-input");
  button.disabled=true;status.textContent="GIF ophalen...";
  try{
    const response=await fetch(detail.url,{mode:"cors"});
    if(!response.ok)throw new Error("De GIF kon niet worden opgehaald bij KLIPY.");
    const blob=await response.blob();
    if(blob.size>5*1024*1024)throw new Error("Deze GIF is groter dan 5 MB.");
    const file=new File([blob],"klipy-cover.gif",{type:"image/gif"});
    await uploadSongCover(song,input,preview,status,button,file);
  }catch(error){
    console.error("KLIPY-muziekcover:",error);
    status.textContent=error.message||"GIF ophalen mislukt.";
    button.disabled=false;
  }
});

async function loadSongCovers(){
  const {data,error}=await supabase.from("music_covers").select("path,cover_url");
  if(error){console.warn("Muziekcovers laden:",error.message);return;}
  const covers=new Map((data||[]).map(row=>[row.path,row.cover_url]));
  communitySongs.forEach(song=>song.cover_url=covers.get(song.path)||null);
}

async function loadCommunityMusic() {
  musicList.textContent = "Muzieklijst laden...";
  try {
    const response = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${branch}/music.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Muzieklijst kon niet worden geladen.");
    const songs = await response.json();
    if (!Array.isArray(songs)) throw new Error("Ongeldige muzieklijst.");
    communitySongs = songs;
    await loadSongCovers();
    renderCommunityMusic();
  } catch (error) {
    musicList.textContent = error.message || "Muzieklijst laden mislukt.";
  }
}

async function invokeMusicUpload(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  const content = btoa(binary);
  // Eén bestand per Edge Function-request voorkomt pieken in het geheugengebruik.
  const { data, error } = await supabase.functions.invoke("upload-music", {
    body: { filename: file.name, content }
  });
  if (error) {
    let message = error.message || "Upload mislukt.";
    try {
      const response = error.context;
      if (response?.clone) {
        const raw = await response.clone().text();
        try {
          const details = JSON.parse(raw);
          message = details?.error || details?.message || message;
        } catch {
          if (raw.trim()) message = raw.trim().slice(0, 500);
        }
      }
    } catch {}
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

async function renameCommunitySong(song, newName) {
  const { data, error } = await supabase.functions.invoke("upload-music", {
    body: { action: "rename", path: song.path, name: newName }
  });
  if (error) {
    let message = error.message || "Naam wijzigen mislukt.";
    try {
      const details = await error.context?.json();
      if (details?.error) message = details.error;
    } catch {}
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

function showRenameEditor(row, song, title, editButton) {
  if (row.querySelector(".community-rename-form")) return;
  const renameForm = document.createElement("form");
  renameForm.className = "community-rename-form";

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
  cancel.addEventListener("click", () => renameForm.remove());

  renameForm.append(input, save, cancel);
  row.append(renameForm);
  input.focus();
  input.select();

  renameForm.addEventListener("submit", async event => {
    event.preventDefault();
    const newName = input.value.trim();
    if (!newName) return;
    save.disabled = true;
    cancel.disabled = true;
    save.textContent = "Opslaan...";
    try {
      const result = await renameCommunitySong(song, newName);
      song.name = result.name || newName;
      title.textContent = displayName(song);
      window.dispatchEvent(new CustomEvent("archive:music-renamed", { detail: { path: song.path, name: displayName(song) } }));
      renameForm.remove();
    } catch (error) {
      console.error("Muzieknaam wijzigen mislukt:", error);
      save.disabled = false;
      cancel.disabled = false;
      save.textContent = "Opnieuw proberen";
      input.setCustomValidity(error.message || "Naam wijzigen mislukt.");
      input.reportValidity();
      input.setCustomValidity("");
    }
  });
}

if (form) {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;

    const files = Array.from(fileInput?.files || []);
    if (!files.length) {
      status.textContent = "Kies eerst een of meer muziekbestanden.";
      return;
    }

        const invalidFiles = files.filter(file => !/\.(mp3|webm|mp4)$/i.test(file.name));
    if (invalidFiles.length) {
      status.textContent = "Niet toegestaan: " + invalidFiles.map(file => file.name).join(", ") +
        ". Alleen MP3-, WEBM- en MP4-bestanden zijn toegestaan.";
      return;
    }

    const oversizedFiles = files.filter(file => file.size === 0 || file.size > 10 * 1024 * 1024);
    if (oversizedFiles.length) {
      status.textContent = "Leeg of te groot: " + oversizedFiles.map(file => file.name).join(", ") +
        ". Elk bestand moet groter zijn dan 0 bytes en maximaal 10 MB zijn.";
      return;
    }

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError || !sessionData.session) {
      status.textContent = "Je moet ingelogd zijn om muziek te uploaden.";
      return;
    }

    button.disabled = true;
    const originalButtonText = button.textContent;
    const progress = document.getElementById("community-upload-progress");
    const progressFill = document.getElementById("community-upload-progress-fill");
    const progressLabel = document.getElementById("community-upload-progress-label");
    const progressPercent = document.getElementById("community-upload-progress-percent");
    const progressTrack = progress?.querySelector('[role="progressbar"]');
    const uploaded = [];
    const failed = [];

    if (progress) progress.classList.remove("hidden");
    if (progressFill) progressFill.style.width = "0%";
    if (progressPercent) progressPercent.textContent = "0%";
    if (progressTrack) progressTrack.setAttribute("aria-valuenow", "0");

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const percentBefore = Math.round((i / files.length) * 100);
        if (progressFill) progressFill.style.width = percentBefore + "%";
        if (progressPercent) progressPercent.textContent = percentBefore + "%";
        if (progressTrack) progressTrack.setAttribute("aria-valuenow", String(percentBefore));
        if (progressLabel) progressLabel.textContent = "Bestand " + (i + 1) + " van " + files.length + ": " + file.name;
        status.textContent = "Uploaden " + (i + 1) + "/" + files.length + " · " + file.name;
        button.textContent = "Uploaden " + (i + 1) + "/" + files.length + "...";

        try {
          const result = await invokeMusicUpload(file);
          if (result?.uploaded?.length) uploaded.push(...result.uploaded);
          if (result?.failed?.length) failed.push(...result.failed);
          if (!result?.uploaded?.length && !result?.failed?.length) {
            failed.push({ filename: file.name, error: result?.error || "Upload gaf geen bevestiging terug." });
          }
        } catch (error) {
          failed.push({ filename: file.name, error: error.message || "Upload mislukt." });
        }

        const percentAfter = Math.round(((i + 1) / files.length) * 100);
        if (progressFill) progressFill.style.width = percentAfter + "%";
        if (progressPercent) progressPercent.textContent = percentAfter + "%";
        if (progressTrack) progressTrack.setAttribute("aria-valuenow", String(percentAfter));
      }

      fileInput.value = "";
      if (uploaded.length) {
        window.dispatchEvent(new Event("archive:music-uploaded"));
        window.dispatchEvent(new CustomEvent("archive:celebrate",{detail:{level:uploaded.length>=5?3:2,kicker:"NIEUW IN HET ARCHIEF",title:uploaded.length===1?"Nummer toegevoegd":uploaded.length+" nummers erbij",sub:"Klaar om te draaien",art:"stamp"}}));
        await loadCommunityMusic();
      }

      const summary = "Klaar: " + uploaded.length + " van " + files.length + " nummers geüpload.";
      const failures = failed.length
        ? "\\nMislukt (" + failed.length + "): " + failed.map(item => item.filename + " (" + item.error + ")").join("; ")
        : "";
      if (progressLabel) progressLabel.textContent = "Upload voltooid · " + uploaded.length + "/" + files.length + " geslaagd";
      status.textContent = summary + failures;
    } catch (error) {
      console.error("Bulk-upload mislukt:", error);
      status.textContent = error.message || "Bulk-upload mislukt.";
    } finally {
      button.disabled = false;
      button.textContent = originalButtonText;
    }
  });
}

searchInput?.addEventListener("input", renderCommunityMusic);
refreshButton?.addEventListener("click", async () => {
  refreshButton.disabled = true;
  await loadCommunityMusic();
  refreshButton.disabled = false;
});
loadCommunityMusic();
