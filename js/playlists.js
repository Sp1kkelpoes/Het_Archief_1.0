const app = window.ArchiveApp;
const $p = id => document.getElementById(id);

let playlists = [];
let selectedPlaylist = null;
let selectedTracks = [];
let loading = false;

const status = (message, detail = false) => {
  const element = $p(detail ? "playlist-detail-status" : "playlist-status");
  if (element) element.textContent = message || "";
};

const escapeText = value => String(value ?? "");

function makeButton(label, className, action, disabled = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.disabled = disabled;
  button.addEventListener("click", action);
  return button;
}

function makePlaylistCard(playlist, own) {
  const card = document.createElement("article");
  card.className = "playlist-card";

  const heading = document.createElement("h3");
  heading.textContent = escapeText(playlist.name);

  const visibility = document.createElement("p");
  visibility.className = "tiny muted";
  visibility.textContent = own
    ? (playlist.is_public ? "Openbaar · jouw playlist" : "Privé · alleen zichtbaar voor jou")
    : "Openbare playlist";

  const actions = document.createElement("div");
  actions.className = "playlist-card-actions";
  actions.append(makeButton("Openen", "secondary", () => openPlaylist(playlist)));

  if (own) {
    actions.append(makeButton(
      playlist.is_public ? "Privé maken" : "Openbaar maken",
      "secondary",
      () => toggleVisibility(playlist)
    ));
    actions.append(makeButton("Naam wijzigen", "secondary", () => renamePlaylist(playlist)));
    actions.append(makeButton("Verwijderen", "playlist-danger", () => deletePlaylist(playlist)));
  }

  card.append(heading, visibility, actions);
  return card;
}

function renderPlaylistCards() {
  const mine = $p("my-playlists");
  const shared = $p("public-playlists");
  mine.replaceChildren();
  shared.replaceChildren();

  const own = playlists.filter(item => item.user_id === app.getUser()?.id);
  const others = playlists.filter(item => item.user_id !== app.getUser()?.id && item.is_public);

  if (!own.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Je hebt nog geen playlists gemaakt.";
    mine.append(empty);
  } else {
    own.forEach(item => mine.append(makePlaylistCard(item, true)));
  }

  if (!others.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Er zijn nog geen openbare playlists van anderen.";
    shared.append(empty);
  } else {
    others.forEach(item => shared.append(makePlaylistCard(item, false)));
  }
}

async function load() {
  if (!app?.getUser() || loading) return;
  loading = true;
  status("Playlists laden...");

  try {
    const { data, error } = await app.supabase
      .from("playlists")
      .select("id,user_id,name,description,is_public,created_at,updated_at")
      .order("updated_at", { ascending: false });

    if (error) throw error;
    playlists = data || [];
    renderPlaylistCards();
    status("");
    if (selectedPlaylist) {
      const refreshed = playlists.find(item => item.id === selectedPlaylist.id);
      if (refreshed) await openPlaylist(refreshed, false);
      else closePlaylist();
    }
  } catch (error) {
    status("Playlists laden mislukt: " + error.message);
  } finally {
    loading = false;
  }
}

async function createPlaylist(event) {
  event.preventDefault();
  const name = $p("playlist-name").value.trim();
  if (!name) return;

  const user = app.getUser();
  if (!user) return status("Je moet ingelogd zijn.");

  status("Playlist aanmaken...");
  const { error } = await app.supabase.from("playlists").insert({
    user_id: user.id,
    name,
    is_public: $p("playlist-public").checked
  });

  if (error) return status("Aanmaken mislukt: " + error.message);

  $p("playlist-create-form").reset();
  status("Playlist aangemaakt.");
  window.dispatchEvent(new CustomEvent("archive:celebrate",{detail:{level:2,kicker:"PLAYLIST",title:"Nieuwe playlist",sub:name,art:"stamp"}}));
  await load();
}

async function toggleVisibility(playlist) {
  const { error } = await app.supabase
    .from("playlists")
    .update({ is_public: !playlist.is_public, updated_at: new Date().toISOString() })
    .eq("id", playlist.id);

  if (error) return status("Wijzigen mislukt: " + error.message);
  await load();
}

async function renamePlaylist(playlist) {
  const name = await window.ArchiveDialog.ask("Nieuwe naam voor je playlist:", { value: playlist.name, max: 60, yes: "Opslaan" });
  if (name === null) return;
  const clean = name.trim();
  if (!clean || clean.length > 60) return status("De naam moet 1 tot 60 tekens bevatten.");

  const { error } = await app.supabase
    .from("playlists")
    .update({ name: clean, updated_at: new Date().toISOString() })
    .eq("id", playlist.id);

  if (error) return status("Naam wijzigen mislukt: " + error.message);
  await load();
}

async function deletePlaylist(playlist) {
  if (!await window.ArchiveDialog.ask(`Playlist "${playlist.name}" verwijderen?`, { yes: "Verwijderen" })) return;

  const { error } = await app.supabase
    .from("playlists")
    .delete()
    .eq("id", playlist.id);

  if (error) return status("Verwijderen mislukt: " + error.message);
  if (selectedPlaylist?.id === playlist.id) closePlaylist();
  await load();
}

async function openPlaylist(playlist, fetchTracks = true) {
  selectedPlaylist = playlist;
  $p("playlist-detail").classList.remove("hidden");
  $p("playlist-detail-name").textContent = playlist.name;
  $p("playlist-add-area").classList.toggle("hidden", playlist.user_id !== app.getUser()?.id);
  status("Nummers laden...", true);

  if (fetchTracks) {
    const { data, error } = await app.supabase
      .from("playlist_tracks")
      .select("id,playlist_id,track_path,position")
      .eq("playlist_id", playlist.id)
      .order("position", { ascending: true });

    if (error) return status("Nummers laden mislukt: " + error.message, true);
    selectedTracks = data || [];
  }

  renderTracks();
  fillTrackSelect();
  status("", true);
}

function renderTracks() {
  const list = $p("playlist-track-list");
  list.replaceChildren();

  if (!selectedTracks.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "Deze playlist is nog leeg.";
    list.append(empty);
    return;
  }

  const songs = app.getSongs();
  selectedTracks.forEach((track, index) => {
    const song = songs.find(item => item.path === track.track_path);
    const row = document.createElement("div");
    row.className = "song-row";

    const number = document.createElement("span");
    number.className = "song-number";
    number.textContent = String(index + 1);

    const meta = document.createElement("div");
    meta.className = "song-meta";
    const title = document.createElement("div");
    title.className = "song-title";
    title.textContent = song?.name || track.track_path.split("/").pop() || "Onbekend nummer";
    const path = document.createElement("div");
    path.className = "song-path";
    path.textContent = song ? "Beschikbaar in Het Archief" : "Niet gevonden in de huidige muziekbibliotheek";
    meta.append(title, path);

    const actions = document.createElement("div");
    actions.className = "playlist-track-actions";
    if (song) actions.append(makeButton("▶", "song-play", () => app.playSongByPath(track.track_path)));

    if (selectedPlaylist?.user_id === app.getUser()?.id) {
      actions.append(makeButton("×", "playlist-remove", () => removeTrack(track)));
    }

    row.append(number, meta, actions);
    list.append(row);
  });
}

function fillTrackSelect() {
  const select = $p("playlist-track-select");
  select.replaceChildren();

  const existing = new Set(selectedTracks.map(track => track.track_path));
  const available = app.getSongs().filter(song => !existing.has(song.path));

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = available.length ? "Kies een nummer..." : "Alle beschikbare nummers staan erin";
  select.append(placeholder);

  available.forEach(song => {
    const option = document.createElement("option");
    option.value = song.path;
    option.textContent = song.name;
    select.append(option);
  });

  $p("playlist-add-track").disabled = available.length === 0;
}

async function addTrack() {
  if (!selectedPlaylist || selectedPlaylist.user_id !== app.getUser()?.id) return;
  const path = $p("playlist-track-select").value;
  if (!path) return;

  const position = selectedTracks.reduce((max, track) => Math.max(max, track.position), -1) + 1;
  const { error } = await app.supabase.from("playlist_tracks").insert({
    playlist_id: selectedPlaylist.id,
    track_path: path,
    position
  });

  if (error) return status("Nummer toevoegen mislukt: " + error.message, true);
  await openPlaylist(selectedPlaylist);
}

async function removeTrack(track) {
  const { error } = await app.supabase
    .from("playlist_tracks")
    .delete()
    .eq("id", track.id);

  if (error) return status("Nummer verwijderen mislukt: " + error.message, true);
  await openPlaylist(selectedPlaylist);
}

function playAll() {
  if (!selectedTracks.length) return status("Deze playlist bevat nog geen nummers.", true);
  const started = app.playPlaylistByPaths(selectedTracks.map(track => track.track_path));
  if (!started) status("Geen van deze nummers staat momenteel in de muziekbibliotheek.", true);
}

function closePlaylist() {
  selectedPlaylist = null;
  selectedTracks = [];
  $p("playlist-detail").classList.add("hidden");
}

$p("playlist-create-form").addEventListener("submit", createPlaylist);
$p("playlist-refresh").addEventListener("click", load);
$p("playlist-add-track").addEventListener("click", addTrack);
$p("playlist-play-all").addEventListener("click", playAll);
$p("playlist-close").addEventListener("click", closePlaylist);

window.ArchivePlaylists = { load };

window.addEventListener("archive:ready", load);
window.addEventListener("archive:library-updated", () => {
  if (selectedPlaylist) {
    renderTracks();
    fillTrackSelect();
  }
});