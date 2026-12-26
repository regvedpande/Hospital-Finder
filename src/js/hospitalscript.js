const map = L.map("map-container").setView([21.1401, 79.0820], 5);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

const markers = L.layerGroup().addTo(map);
const form = document.getElementById("search-form");
const button = form.querySelector("button");
const status = document.getElementById("status");
const list = document.getElementById("hospitals-list");

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("Map provider unavailable");
  return response.json();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const city = document.getElementById("city").value.trim();
  const area = document.getElementById("area").value.trim();
  if (!city || button.disabled) return;
  button.disabled = true;
  status.textContent = "Finding the location and nearby hospitals…";
  list.replaceChildren();
  markers.clearLayers();
  try {
    const query = new URLSearchParams({q: [area, city, "India"].filter(Boolean).join(", "), format: "json", limit: "1"});
    const locations = await getJson("https://nominatim.openstreetmap.org/search?" + query);
    if (!locations.length) {
      status.textContent = "Location not found. Try another city or locality.";
      return;
    }
    const lat = Number(locations[0].lat), lon = Number(locations[0].lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("Invalid coordinates");
    map.setView([lat, lon], 12);
    const data = "[out:json][timeout:25];nwr(around:10000," + lat + "," + lon + ")[amenity=hospital];out center;";
    const result = await getJson("https://overpass-api.de/api/interpreter?" + new URLSearchParams({data}));
    const points = [];
    const seen = new Set();
    for (const item of result.elements || []) {
      const point = [item.lat ?? item.center?.lat, item.lon ?? item.center?.lon];
      if (!point.every(Number.isFinite)) continue;
      const name = item.tags?.name || "Unnamed hospital";
      const key = name + point.map(v => v.toFixed(4)).join(",");
      if (seen.has(key)) continue;
      seen.add(key);
      const popup = document.createElement("span");
      popup.textContent = name;
      const marker = L.marker(point).bindPopup(popup).addTo(markers);
      points.push(point);
      const li = document.createElement("li");
      const link = document.createElement("button");
      link.className = "hospital-item";
      link.type = "button";
      link.textContent = name;
      link.addEventListener("click", () => { map.setView(point, 16); marker.openPopup(); });
      li.append(link);
      list.append(li);
    }
    if (points.length) map.fitBounds(points, {padding: [36, 36], maxZoom: 15});
    status.textContent = points.length ? points.length + " mapped hospital records within 10 km." : "No mapped hospitals found in this area.";
  } catch {
    status.textContent = "Map services could not complete the search. Try again later.";
  } finally {
    button.disabled = false;
  }
});
