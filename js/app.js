
const cfg = window.ARCHIVE_CONFIG || {};

const supabase = window.supabase.createClient(
    cfg.SUPABASE_URL,
    cfg.SUPABASE_ANON_KEY
);

const $ = id => document.getElementById(id);
const audio = $("radio-audio");

let user = null;
let profile = null;
let songs = [];
let currentView = "library";
let radioState = null;
let voted = false;
let channel = null;
let personalAudio = new Audio();

let libraryInterval = null;
let votingInterval = null;
let starting = false;

const fallbackAvatar = "data:image/svg+xml," + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
    <rect width="80" height="80" rx="40" fill="#26382b"/>
    <text x="40" y="52" text-anchor="middle" font-size="38" fill="#1ed760">☺</text>
    </svg>`
);

const toast = msg => {
    $("toast").textContent = msg;
    $("toast").classList.add("show");
    setTimeout(() => $("toast").classList.remove("show"), 2600);
};

const fmt = s => {
    if (!Number.isFinite(s)) return "0:00";
    return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

function configReady() {
    return cfg.SUPABASE_URL?.startsWith("https://") &&
        !cfg.SUPABASE_URL.includes("YOUR-") &&
        cfg.SUPABASE_ANON_KEY &&
        !cfg.SUPABASE_ANON_KEY.includes("YOUR_");
}

function setAvatar(url) {
    $("side-avatar").src = url || fallbackAvatar;
    $("top-avatar").src = url || fallbackAvatar;
}

function showApp() {
    $("auth-screen").classList.add("hidden");
    $("app").classList.remove("hidden");
}

function showAuth() {
    $("app").classList.add("hidden");
    $("auth-screen").classList.remove("hidden");
}

function setView(view) {
    currentView = view;

    $("library-view").classList.toggle("hidden", view !== "library");
    $("radio-view").classList.toggle("hidden", view !== "radio");

    $("page-label").textContent =
        view === "library" ? "MUZIEK" : "ARCHIEF RADIO";

    document.querySelectorAll(".nav-link").forEach(b =>
        b.classList.toggle("active", b.dataset.view === view)
    );
}

document.querySelectorAll("[data-view]").forEach(b => {
    b.addEventListener("click", () => setView(b.dataset.view));
});

// LOGIN
$("auth-form").addEventListener("submit", async e => {
    e.preventDefault();

    if (!configReady()) {
        $("auth-message").textContent =
            "Vul eerst je Supabase URL en anon key in js/config.js.";
        return;
    }

    const { error } = await supabase.auth.signInWithPassword({
        email: $("auth-email").value.trim(),
        password: $("auth-password").value
    });

    $("auth-message").textContent =
        error?.message || "Ingelogd.";
});

// ACCOUNT AANMAKEN
$("signup-btn").addEventListener("click", async () => {
    if (!configReady()) {
        $("auth-message").textContent =
            "Vul eerst je Supabase URL en anon key in js/config.js.";
        return;
    }

    const email = $("auth-email").value.trim();
    const password = $("auth-password").value;

    if (!email || !password) {
        $("auth-message").textContent =
            "Vul eerst je e-mailadres en wachtwoord in.";
        return;
    }

    $("auth-message").textContent = "Account wordt aangemaakt...";

    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            emailRedirectTo:
                "https://sp1kkelpoes.github.io/Het_Archief_1.0/"
        }
    });

    if (error) {
        $("auth-message").textContent = error.message;
        return;
    }

    if (data.user && !data.session) {
        $("auth-message").textContent =
            "Account aangemaakt! Controleer je e-mail om je account te bevestigen.";
    } else {
        $("auth-message").textContent =
            "Account aangemaakt en ingelogd!";
    }
});

// GOOGLE LOGIN
const googleButton = $("google-login-btn");

if (googleButton) {
    googleButton.addEventListener("click", async () => {
        const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo:
                    "https://sp1kkelpoes.github.io/Het_Archief_1.0/"
            }
        });

        if (error) {
            $("auth-message").textContent = error.message;
        }
    });
}

// UITLOGGEN
$("logout-btn").addEventListener("click", async () => {
    await supabase.auth.signOut();
});

// PROFIEL
$("profile-open").addEventListener("click", () => {
    $("profile-name").value = profile?.username || "";
    $("profile-modal").classList.remove("hidden");
});

$("profile-close").addEventListener("click", () => {
    $("profile-modal").classList.add("hidden");
});

$("profile-form").addEventListener("submit", saveProfile);
$("refresh-library").addEventListener("click", loadLibrary);
$("song-search").addEventListener("input", renderSongs);

$("chat-image").addEventListener("change", () => {
    $("image-name").textContent =
        $("chat-image").files[0]?.name || "";
});

// RADIO
$("radio-play").addEventListener("click", () => {
    if (!radioState?.current_path) {
        return toast("De radio heeft nog geen nummer.");
    }

    if (audio.paused) {
        audio.play().catch(() =>
            toast("Klik nogmaals op afspelen.")
        );
    } else {
        audio.pause();
    }
});

audio.addEventListener("play", () => {
    $("radio-play").textContent = "Ⅱ";
});

audio.addEventListener("pause", () => {
    $("radio-play").textContent = "▶";
});

audio.addEventListener("timeupdate", () => {
    const p = audio.duration
        ? audio.currentTime / audio.duration * 100
        : 0;

    $("radio-progress").style.width = p + "%";
    $("radio-current-time").textContent = fmt(audio.currentTime);
});

audio.addEventListener("loadedmetadata", () => {
    $("radio-duration").textContent = fmt(audio.duration);
});

audio.addEventListener("ended", async () => {
    await openVoting();
});

// PROFIEL OPSLAAN
async function saveProfile(e) {
    e.preventDefault();

    const username = $("profile-name").value.trim();
    if (!username) return;

    let avatar_url = profile?.avatar_url || null;
    const file = $("profile-image").files[0];

    if (file) {
        if (file.size > 3 * 1024 * 1024) {
            return $("profile-message").textContent =
                "Afbeelding is groter dan 3 MB.";
        }

        const path =
            `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

        const up = await supabase.storage
            .from("avatars")
            .upload(path, file, { upsert: true });

        if (up.error) {
            return $("profile-message").textContent = up.error.message;
        }

        avatar_url = supabase.storage
            .from("avatars")
            .getPublicUrl(path).data.publicUrl;
    }

    const { error } = await supabase.from("profiles").upsert({
        id: user.id,
        username,
        avatar_url,
        updated_at: new Date().toISOString()
    });

    if (error) {
        return $("profile-message").textContent = error.message;
    }

    profile = { ...profile, username, avatar_url };

    updateProfileUI();
    $("profile-modal").classList.add("hidden");

    toast("Profiel opgeslagen.");
}

function updateProfileUI() {
    const name = profile?.username || "Archiefgebruiker";

    $("side-name").textContent = name;
    $("top-name").textContent = name;

    setAvatar(profile?.avatar_url);
}

async function getProfile() {
    const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

    if (error) console.warn(error);

    profile = data || {
        id: user.id,
        username: "Archiefgebruiker",
        avatar_url: null
    };

    if (!data) {
        await supabase.from("profiles").insert({
            id: user.id,
            username: "Archiefgebruiker"
        });
    }

    updateProfileUI();
}

// MUZIEKBIBLIOTHEEK
// Leest music.json rechtstreeks. Geen GitHub API nodig.
async function loadLibrary() {
    if (!cfg.GITHUB_OWNER || !cfg.GITHUB_REPO) {
        $("library-status").textContent =
            "Controleer GITHUB_OWNER en GITHUB_REPO in js/config.js.";
        return;
    }

    $("library-status").textContent = "Muziekbibliotheek laden...";

    try {
        const branch = cfg.GITHUB_BRANCH || "main";

        const musicJsonUrl =
            `https://raw.githubusercontent.com/${cfg.GITHUB_OWNER}/${cfg.GITHUB_REPO}/${branch}/music.json`;

        const response = await fetch(musicJsonUrl, {
            cache: "no-store"
        });

        if (!response.ok) {
            throw new Error(
                `music.json laden mislukt: HTTP ${response.status}`
            );
        }

        const data = await response.json();

        if (!Array.isArray(data)) {
            throw new Error("music.json bevat geen geldige muzieklijst.");
        }

        songs = data
            .filter(song =>
                song &&
                typeof song.path === "string" &&
                song.path.startsWith(cfg.MUSIC_FOLDER || "music/")
            )
            .map(song => {
                const encodedPath = song.path
                    .split("/")
                    .map(encodeURIComponent)
                    .join("/");

                return {
                    name: song.name || song.path.split("/").pop(),
                    path: song.path,
                    url:
                        `https://raw.githubusercontent.com/${cfg.GITHUB_OWNER}/${cfg.GITHUB_REPO}/${branch}/${encodedPath}`
                };
            })
            .sort((a, b) => a.path.localeCompare(b.path));

        $("library-status").textContent =
            `${songs.length} nummers gevonden in ${cfg.MUSIC_FOLDER || "music/"}`;

        renderSongs();
        renderVotes();

        if (radioState?.current_path) {
            syncRadioTrack();
        }

    } catch (e) {
        console.error("Muziekbibliotheek:", e);

        $("library-status").textContent =
            "Muziek laden mislukt: " + e.message;
    }
}

function renderSongs() {
    const q = $("song-search").value.toLowerCase();
    const list = $("song-list");

    list.replaceChildren();

    const filtered = songs.filter(s =>
        s.name.toLowerCase().includes(q)
    );

    if (!filtered.length) {
        list.innerHTML =
            '<div class="empty-state">Geen nummers gevonden.</div>';
        return;
    }

    filtered.forEach((s, i) => {
        const row = document.createElement("div");
        row.className = "song-row";

        const n = document.createElement("span");
        n.className = "song-number";
        n.textContent = String(i + 1).padStart(2, "0");

        const meta = document.createElement("div");

        meta.innerHTML =
            '<div class="song-title"></div><div class="song-path"></div>';

        meta.querySelector(".song-title").textContent = s.name;
        meta.querySelector(".song-path").textContent = s.path;

        const b = document.createElement("button");

        b.className = "song-play";
        b.textContent = "▶";
        b.title = "Persoonlijk afspelen";

        b.onclick = () => {
            personalAudio.src = s.url;

            personalAudio.play().catch(() =>
                toast("Dit audioformaat wordt mogelijk niet ondersteund.")
            );

            toast("Persoonlijk afspelen: " + s.name);
        };

        row.append(n, meta, b);
        list.append(row);
    });
}

// GEZAMENLIJKE RADIO
async function loadRadioState() {
    const { data, error } = await supabase
        .from("radio_state")
        .select("*")
        .eq("id", 1)
        .maybeSingle();

    if (error) {
        $("radio-status").textContent =
            "Radio-database nog niet ingesteld. Controleer supabase.sql.";
        return;
    }

    radioState = data;

    syncRadioTrack();
    renderVotes();
}

function syncRadioTrack() {
    if (!radioState?.current_path) return;

    const song = songs.find(s =>
        s.path === radioState.current_path
    );

    if (!song) {
        $("radio-track-name").textContent =
            radioState.current_path.split("/").pop();

        $("radio-status").textContent =
            "Nummer staat niet in de huidige bibliotheek.";

        return;
    }

    $("radio-track-name").textContent = song.name;

    $("radio-track-sub").textContent =
        "Archief Radio · gezamenlijke luistersessie";

    if (audio.dataset.path !== song.path) {
        audio.src = song.url;
        audio.dataset.path = song.path;

        if (radioState.started_at) {
            const elapsed = Math.max(
                0,
                (Date.now() - new Date(radioState.started_at).getTime()) / 1000
            );

            audio.addEventListener("loadedmetadata", () => {
                if (
                    Number.isFinite(audio.duration) &&
                    elapsed < audio.duration
                ) {
                    audio.currentTime = elapsed;
                }

                audio.play().catch(() => {});
            }, { once: true });
        }
    }

    if (radioState.status === "playing" && audio.paused) {
        audio.play().catch(() => {});
    }

    if (radioState.status !== "playing" && !audio.paused) {
        audio.pause();
    }

    $("radio-status").textContent =
        radioState.status === "voting"
            ? "Stemronde geopend."
            : "Radio gesynchroniseerd.";
}

async function openVoting() {
    if (!radioState || radioState.status !== "playing") return;

    const { error } = await supabase.rpc("archive_open_voting");

    if (error) {
        $("radio-status").textContent = error.message;
        return;
    }

    await loadRadioState();

    toast("Stemronde geopend! Je hebt 30 seconden om te stemmen.");
}

async function maybeFinishVoting() {
    if (!radioState || radioState.status !== "voting") return;

    const opened = new Date(radioState.updated_at).getTime();

    if (Date.now() - opened < 30000) return;

    const { error } = await supabase.rpc("archive_finish_voting");

    if (!error) {
        await loadRadioState();
        toast("Stemronde gesloten. Het volgende nummer start.");
    }
}

async function renderVotes() {
    const list = $("vote-list");

    list.replaceChildren();

    if (!songs.length) {
        list.innerHTML =
            '<div class="empty-state">Voeg eerst nummers toe aan music/.</div>';
        return;
    }

    const { data: votes } = await supabase
        .from("radio_votes")
        .select("track_path");

    const counts = {};

    (votes || []).forEach(v => {
        counts[v.track_path] = (counts[v.track_path] || 0) + 1;
    });

    const { data: mine } = user
        ? await supabase.from("radio_votes")
            .select("track_path")
            .eq("user_id", user.id)
            .eq(
                "round_id",
                radioState?.round_id ||
                "00000000-0000-0000-0000-000000000000"
            )
            .maybeSingle()
        : { data: null };

    voted = !!mine;

    $("vote-description").textContent =
        radioState?.status === "voting"
            ? (voted
                ? "Je hebt al gestemd. De uitslag volgt zodra de ronde wordt afgesloten."
                : "Stem op het nummer dat hierna moet spelen.")
            : "Stemmen worden geopend zodra het huidige nummer is afgelopen.";

    songs.slice(0, 30).forEach(s => {
        const b = document.createElement("button");

        b.className = "vote-option" +
            (mine?.track_path === s.path ? " selected" : "");

        const strong = document.createElement("strong");
        strong.textContent = s.name;

        const span = document.createElement("span");
        span.textContent = `${counts[s.path] || 0} stemmen`;

        b.append(strong, span);

        b.disabled =
            radioState?.status !== "voting" || voted;

        b.onclick = () => castVote(s.path);

        list.append(b);
    });
}

async function castVote(path) {
    if (!radioState?.round_id) return;

    const { error } = await supabase.rpc(
        "archive_cast_vote",
        { p_track_path: path }
    );

    if (error) {
        toast(error.message);
        return;
    }

    voted = true;

    toast("Stem uitgebracht.");

    renderVotes();
}

// CHAT
$("chat-form").addEventListener("submit", sendMessage);

async function sendMessage(e) {
    e.preventDefault();

    const text = $("chat-input").value.trim();
    const file = $("chat-image").files[0];

    if (!text && !file) return;

    let image_url = null;

    if (file) {
        if (file.size > 5 * 1024 * 1024) {
            return toast("Afbeelding maximaal 5 MB.");
        }

        if (!file.type.startsWith("image/")) {
            return toast("Alleen afbeeldingen toegestaan.");
        }

        const path =
            `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

        const up = await supabase.storage
            .from("chat-images")
            .upload(path, file);

        if (up.error) return toast(up.error.message);

        image_url = supabase.storage
            .from("chat-images")
            .getPublicUrl(path).data.publicUrl;
    }

    const { error } = await supabase.from("messages").insert({
        user_id: user.id,
        content: text || "",
        image_url
    });

    if (error) return toast(error.message);

    $("chat-input").value = "";
    $("chat-image").value = "";
    $("image-name").textContent = "";
}

function safeTime(v) {
    return new Date(v).toLocaleTimeString("nl-NL", {
        hour: "2-digit",
        minute: "2-digit"
    });
}

function addMessage(m) {
    if (document.querySelector(`[data-message="${m.id}"]`)) return;

    const wrap = document.createElement("div");

    wrap.className = "chat-message";
    wrap.dataset.message = m.id;

    const img = document.createElement("img");

    img.className = "avatar";
    img.src = m.profiles?.avatar_url || fallbackAvatar;
    img.alt = "";

    const body = document.createElement("div");
    body.className = "message-body";

    const top = document.createElement("div");
    top.className = "message-top";

    const name = document.createElement("strong");

    name.textContent =
        m.profiles?.username || "Archiefgebruiker";

    const time = document.createElement("time");
    time.textContent = safeTime(m.created_at);

    top.append(name, time);
    body.append(top);

    if (m.content) {
        const text = document.createElement("div");

        text.className = "message-text";
        text.textContent = m.content;

        body.append(text);
    }

    if (m.image_url) {
        const image = document.createElement("img");

        image.className = "message-image";
        image.src = m.image_url;
        image.alt = "Gedeelde afbeelding";

        body.append(image);
    }

    wrap.append(img, body);

    $("chat-messages").append(wrap);

    $("chat-messages").scrollTop =
        $("chat-messages").scrollHeight;
}

async function loadMessages() {
    const { data, error } = await supabase
        .from("messages")
        .select("id,user_id,content,image_url,created_at,profiles(username,avatar_url)")
        .order("created_at", { ascending: true })
        .limit(100);

    if (error) {
        $("chat-messages").innerHTML =
            '<div class="empty-state">Chat niet beschikbaar. Controleer de database-inrichting.</div>';

        return;
    }

    $("chat-messages").replaceChildren();

    if (!data.length) {
        $("chat-messages").innerHTML =
            '<div class="empty-state">Nog geen berichten. Begin het gesprek.</div>';
    }

    data.forEach(addMessage);
}

// REALTIME
function subscribe() {
    if (channel) {
        supabase.removeChannel(channel);
    }

    channel = supabase.channel("archive-live")
        .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "messages" },
            async payload => {
                const { data } = await supabase
                    .from("messages")
                    .select("id,user_id,content,image_url,created_at,profiles(username,avatar_url)")
                    .eq("id", payload.new.id)
                    .single();

                if (data) addMessage(data);
            }
        )
        .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "radio_state" },
            async () => {
                await loadRadioState();
                await renderVotes();
            }
        )
        .on(
            "postgres_changes",
            { event: "*", schema: "public", table: "radio_votes" },
            renderVotes
        )
        .subscribe();
}

// APP STARTEN
async function start() {
    if (starting) return;

    starting = true;

    try {
        if (!configReady()) {
            showAuth();

            $("auth-message").textContent =
                "Eerst Supabase instellen: vul js/config.js in en voer supabase.sql uit.";

            return;
        }

        const { data: { session } } =
            await supabase.auth.getSession();

        user = session?.user || null;

        if (!user) {
            showAuth();
            return;
        }

        showApp();

        await getProfile();

        await Promise.all([
            loadLibrary(),
            loadMessages(),
            loadRadioState()
        ]);

        subscribe();

        if (!libraryInterval) {
            libraryInterval = setInterval(loadLibrary, 300000);
        }

        if (!votingInterval) {
            votingInterval = setInterval(maybeFinishVoting, 3000);
        }

    } finally {
        starting = false;
    }
}

supabase.auth.onAuthStateChange((_event, session) => {
    user = session?.user || null;

    if (user) {
        start();
    } else {
        if (channel) {
            supabase.removeChannel(channel);
        }

        channel = null;

        if (libraryInterval) {
            clearInterval(libraryInterval);
            libraryInterval = null;
        }

        if (votingInterval) {
            clearInterval(votingInterval);
            votingInterval = null;
        }

        showAuth();
    }
});

start();
