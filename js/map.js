let map = null;
let markers = new Map();
let refreshTimer = null;
let loading = false;

const $ = id => document.getElementById(id);

function setStatus(message) {
  const el = $("aircraft-status");
  if (el) el.textContent = message;
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}

function initMap() {
  if (map || !window.L || !$("aircraft-map")) return;
  map = L.map("aircraft-map").setView([52.15, 5.35], 6);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
}

function aircraftPopup(a) {
  const callsign = String(a.flight || "").trim() || "Onbekend";
  const altitude = a.alt_baro === "ground" ? "Op de grond" :
    (Number.isFinite(Number(a.alt_baro)) ? `${Math.round(Number(a.alt_baro)).toLocaleString("nl-NL")} ft` : "Onbekend");
  const speed = Number.isFinite(Number(a.gs)) ? `${Math.round(Number(a.gs))} kn` : "Onbekend";
  return `<div class="aircraft-popup"><strong>${escapeHtml(callsign)}</strong><br>
    Type: ${escapeHtml(a.t || "Onbekend")}<br>
    Registratie: ${escapeHtml(a.r || "Onbekend")}<br>
    Hoogte: ${escapeHtml(altitude)}<br>
    Snelheid: ${escapeHtml(speed)}<br>
    Koers: ${escapeHtml(Number.isFinite(Number(a.track)) ? Math.round(Number(a.track)) + "°" : "Onbekend")}
  </div>`;
}

async function refreshAircraft() {
  if (loading) return;
  const supabase = window.ArchiveApp?.supabase;
  if (!supabase) {
    setStatus("Supabase is nog niet klaar.");
    return;
  }

  loading = true;
  setStatus("Vliegtuigen ophalen...");
  try {
    const { data, error } = await supabase.functions.invoke("aircraft-map");
    if (error) throw error;
    const aircraft = Array.isArray(data?.ac) ? data.ac : [];
    const seen = new Set();

    for (const a of aircraft) {
      const lat = Number(a.lat), lon = Number(a.lon);
      if (!a.hex || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      seen.add(a.hex);
      const heading = Number.isFinite(Number(a.track)) ? Number(a.track) : 0;
      const icon = L.divIcon({
        className: "aircraft-div-icon",
        html: `<span style="transform:rotate(${heading}deg)">✈</span>`,
        iconSize: [26, 28],
        iconAnchor: [13, 14]
      });
      const popup = aircraftPopup(a);
      if (markers.has(a.hex)) {
        markers.get(a.hex).setLatLng([lat, lon]).setIcon(icon).setPopupContent(popup);
      } else {
        markers.set(a.hex, L.marker([lat, lon], {icon}).addTo(map).bindPopup(popup));
      }
    }

    for (const [hex, marker] of markers) {
      if (!seen.has(hex)) {
        map.removeLayer(marker);
        markers.delete(hex);
      }
    }

    $("aircraft-count").textContent = `${seen.size} vliegtuigen zichtbaar`;
    setStatus(`Bijgewerkt: ${new Date().toLocaleTimeString("nl-NL")}`);
  } catch (error) {
    console.error("Vliegtuigkaart:", error);
    setStatus("Vliegtuiggegevens tijdelijk niet beschikbaar.");
  } finally {
    loading = false;
  }
}

function openMap() {
  initMap();
  if (!map) {
    setStatus("Kaart kon niet worden gestart.");
    return;
  }
  setTimeout(() => map.invalidateSize(), 100);
  refreshAircraft();
  if (!refreshTimer) refreshTimer = setInterval(refreshAircraft, 60000);
}

window.addEventListener("archive:map-open", openMap);
window.addEventListener("archive:view-changed", event => {
  if (event.detail?.view !== "map" && refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }
});