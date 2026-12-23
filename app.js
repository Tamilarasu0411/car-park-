const loginView = document.querySelector("#login-view");
const dashboardView = document.querySelector("#dashboard-view");
const loginForm = document.querySelector("#login-form");
const emailInput = document.querySelector("#email");
const passwordInput = document.querySelector("#password");
const formMessage = document.querySelector("#form-message");
const toast = document.querySelector("#toast");
const profileMenu = document.querySelector("#profile-menu");
const sidebar = document.querySelector("#sidebar");

document.querySelector("#dashboard-date").textContent = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "Asia/Kolkata",
}).format(new Date()).toUpperCase();
document.querySelector("#copyright-year").textContent = String(new Date().getFullYear());

const parkingSpaces = {
  "A-24": {
    name: "MG Road Parking Hub",
    address: "MG Road, Bengaluru, Karnataka 560001",
    rate: "₹40 / hr",
    price: "₹40",
  },
  "B-12": {
    name: "Church Street Parking",
    address: "Church Street, Bengaluru, Karnataka 560001",
    rate: "₹50 / hr",
    price: "₹50",
  },
  "C-08": {
    name: "Cubbon Park Parking",
    address: "Kasturba Road, Bengaluru, Karnataka 560001",
    rate: "₹30 / hr",
    price: "₹30",
  },
};

let activeReservation = null;
let toastTimeout;
let authMode = "login";
let currentUser = null;
let parkingLocations = [];
let userCoordinates = null;
let googleMap = null;
let googleMarkers = [];
let googleMapsReady = false;
let cachedBookings = [];
let mapLoadTimeout;

async function api(url, options = {}) {
  const response = await fetch(`/api${url}`, { credentials: "same-origin", headers: { "Content-Type": "application/json", ...(options.headers || {}) }, ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

function getDisplayName(email) {
  const username = email.split("@")[0].replace(/[._-]+/g, " ").trim();
  if (!username) return "Driver";
  return username.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function signIn(user) {
  currentUser = user;
  const name = user.name || getDisplayName(user.email);
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  document.querySelector("#profile-name").textContent = name;
  document.querySelector("#profile-avatar").textContent = initials;
  document.querySelector("#top-avatar").textContent = initials;
  document.querySelector("#greeting-name").textContent = "Parkwise!";
  loginView.classList.add("is-hidden");
  dashboardView.classList.remove("is-hidden");
  dashboardView.focus({ preventScroll: true });
  showToast(`Welcome to Parkwise, ${name.split(" ")[0]}!`);
}

function renderReservation() {
  const empty = document.querySelector("#reservation-empty");
  const details = document.querySelector("#reservation-details");
  const status = document.querySelector("#reservation-status");
  const count = activeReservation ? "01" : "00";

  document.querySelector("#stat-reservations").innerHTML =
    `${count} <span>active</span>`;
  document.querySelector("#reservation-count").textContent = activeReservation ? "1" : "0";
  empty.classList.toggle("is-hidden", Boolean(activeReservation));
  details.classList.toggle("is-hidden", !activeReservation);
  status.classList.toggle("is-cancelled", !activeReservation);
  status.textContent = activeReservation ? "UPCOMING" : "NO BOOKING";

  if (!activeReservation) return;

  if (typeof activeReservation === "string") {
    const space = parkingSpaces[activeReservation];
    if (!space) return;
    document.querySelector("#reservation-space-name").textContent = space.name;
    document.querySelector("#reservation-space-address").textContent = space.address;
    document.querySelector("#reservation-space-id").textContent = activeReservation;
    document.querySelector("#reservation-space-rate").textContent = space.rate;
  }
}

async function loadBookings() {
  const { bookings } = await api("/bookings/my");
  cachedBookings = bookings;
  const item = bookings.find((booking) => booking.status === "Confirmed" && new Date(booking.endAt) > new Date());
  activeReservation = item || null;
  if (item) {
    const parking = item.parking || {};
    document.querySelector("#reservation-space-name").textContent = parking.name || "Parking location";
    document.querySelector("#reservation-space-address").textContent = parking.address || "";
    document.querySelector("#reservation-space-id").textContent = item.space;
    document.querySelector("#reservation-space-rate").textContent = `₹${parking.hourlyPrice || "—"} / hr`;
    document.querySelector("#reservation-status").textContent = "UPCOMING";
    document.querySelector("#reservation-details").dataset.bookingId = item._id;
    loadBookingQr(item._id);
  }
  renderReservation();
  document.querySelector("#stat-reservations").innerHTML = `${String(bookings.filter(b => b.status === "Confirmed").length).padStart(2, "0")} <span>active</span>`;
  document.querySelector("#reservation-count").textContent = String(bookings.filter(b => b.status === "Confirmed").length);
  const recent = document.querySelector("#recent-activity-list");
  if (recent) recent.innerHTML = bookings.length ? renderBookingRows(bookings.slice(0, 3), "Activity") : '<p class="workspace-empty">No recent bookings yet.</p>';
}

async function loadBookingQr(id) {
  const image = document.querySelector("#booking-qr-image");
  const code = document.querySelector("#booking-qr-code");
  if (!image || !code) return;
  image.removeAttribute("src"); code.textContent = "Loading secure booking QR…";
  try { const result = await api(`/bookings/${id}/generate-qr`, { method: "POST" }); image.src = result.qrCode; code.textContent = `${result.booking.id} · ${result.booking.vehicle} · ${result.booking.parking} · ${new Date(result.booking.startAt).toLocaleString()} – ${new Date(result.booking.endAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · ${result.booking.status}`; }
  catch (error) { code.textContent = error.message; }
}

function showWorkspace(title, description, body) {
  const panel = document.querySelector("#workspace-panel");
  panel.innerHTML = `<div class="panel-heading"><div><h2>${escapeHtml(title)}</h2><p>${escapeHtml(description)}</p></div></div>${body}`;
  panel.classList.remove("is-hidden");
  document.querySelector(".dashboard-grid").classList.add("is-hidden");
  document.querySelector(".stats-grid").classList.add("is-hidden");
  document.querySelector(".welcome-row").classList.add("is-hidden");
  document.querySelector("#recent-activity-panel").classList.add("is-hidden");
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showOverview() {
  document.querySelector("#workspace-panel").classList.add("is-hidden");
  document.querySelector(".dashboard-grid").classList.remove("is-hidden");
  document.querySelector(".stats-grid").classList.remove("is-hidden");
  document.querySelector(".welcome-row").classList.remove("is-hidden");
  document.querySelector("#recent-activity-panel").classList.remove("is-hidden");
}

function renderBookingRows(bookings, mode) {
  const selected = mode === "Activity" ? bookings : bookings.filter((booking) => mode === "Upcoming" ? booking.status === "Confirmed" && new Date(booking.endAt) > new Date() : booking.status === mode);
  if (!selected.length) return '<p class="workspace-empty">No bookings in this section yet.</p>';
  return `<div class="workspace-list">${selected.map((booking) => `<article class="workspace-row"><div><strong>${escapeHtml(booking.parking?.name || "Parking location")} · ${escapeHtml(booking.space)}</strong><span>Booking ${escapeHtml(booking.bookingCode || booking._id)} · ${escapeHtml(new Date(booking.startAt).toLocaleString())} – ${escapeHtml(new Date(booking.endAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }))}</span><small>${escapeHtml(currentUser?.name || "Customer")} · ${escapeHtml(booking.vehicle?.registrationNumber || "Vehicle not listed")} · ₹${Number(booking.amount).toFixed(2)}</small><div class="booking-qr-inline"><img alt="Booking QR code" data-booking-qr="${escapeHtml(booking._id)}"><span>Parking status: ${escapeHtml(booking.parkingStatus || booking.status)}</span></div></div><div class="workspace-row-actions"><span class="booking-status status-${booking.status.toLowerCase()}">${escapeHtml(booking.status)}</span>${booking.status === "Confirmed" ? `<button class="button button-outline view-booking-qr" data-id="${escapeHtml(booking._id)}" type="button">View QR Code</button>` : ""}${booking.status === "Confirmed" && new Date(booking.startAt) > new Date() ? `<button class="button button-outline cancel-booking" data-id="${escapeHtml(booking._id)}" type="button">Cancel</button>` : ""}</div></article>`).join("")}</div>`;
}

async function renderReservations(mode) {
  await loadBookings();
  const tabs = `<div class="workspace-tabs">${["Upcoming", "Completed", "Cancelled"].map((tab) => `<button class="filter-chip ${tab === mode ? "active" : ""}" data-booking-tab="${tab}" type="button">${tab}</button>`).join("")}</div>`;
  const scanner = currentUser?.role === "Admin" ? '<button class="button button-primary" id="open-scanner" type="button">Scan entry / exit QR</button><div class="qr-scanner is-hidden" id="qr-scanner"><div id="qr-reader"></div><label>Or paste scanned QR text<input id="manual-qr-payload" autocomplete="off" placeholder="PARKWISE:…"></label><div class="scanner-actions"><button class="button button-primary" id="verify-entry" type="button">Verify entry</button><button class="button button-outline" id="verify-exit" type="button">Verify exit</button><button class="button button-outline" id="close-scanner" type="button">Close scanner</button></div><p id="scan-result" role="status"></p></div>' : "";
  showWorkspace("My Reservations", "Upcoming, completed and cancelled bookings", `${scanner}${tabs}<div id="booking-history">${renderBookingRows(cachedBookings, mode)}</div>`);
  document.querySelectorAll("[data-booking-tab]").forEach((button) => button.addEventListener("click", () => renderReservations(button.dataset.bookingTab)));
  bindCancelButtons();
  document.querySelectorAll(".view-booking-qr").forEach((button) => button.addEventListener("click", async () => { const image = document.querySelector(`[data-booking-qr="${CSS.escape(button.dataset.id)}"]`); try { const data = await api(`/bookings/${button.dataset.id}/generate-qr`, { method: "POST" }); image.src = data.qrCode; image.classList.add("is-visible"); } catch (error) { showToast(error.message); } }));
  if (currentUser?.role === "Admin") bindQrScanner();
}

function bindQrScanner() {
  const panel = document.querySelector("#qr-scanner");
  let scanner;
  const stop = async () => { if (!scanner) return; try { await scanner.stop(); await scanner.clear(); } catch (_) {} scanner = null; };
  document.querySelector("#open-scanner").addEventListener("click", async () => {
    panel.classList.remove("is-hidden");
    if (!window.Html5Qrcode) { document.querySelector("#scan-result").textContent = "QR scanner failed to load. Paste the QR text below."; return; }
    try {
      scanner = new Html5Qrcode("qr-reader");
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 240, height: 240 } }, async (decodedText) => { document.querySelector("#manual-qr-payload").value = decodedText; document.querySelector("#scan-result").textContent = "QR captured. Choose verify entry or verify exit."; await stop(); }, () => {});
    } catch (error) { document.querySelector("#scan-result").textContent = /permission|NotAllowed/i.test(error.message) ? "Camera permission denied. Allow camera access or paste the QR text below." : "Camera unavailable. Paste the QR text below."; }
  });
  document.querySelector("#close-scanner").addEventListener("click", async () => { await stop(); panel.classList.add("is-hidden"); });
  for (const action of ["entry", "exit"]) document.querySelector(`#verify-${action}`).addEventListener("click", async () => {
    const result = document.querySelector("#scan-result");
    try { const data = await api(`/bookings/verify-${action}`, { method: "POST", body: JSON.stringify({ qrPayload: document.querySelector("#manual-qr-payload").value.trim() }) }); result.textContent = `${action === "entry" ? "Vehicle entry" : "Vehicle exit"} verified · ${data.booking.bookingCode} · ${data.booking.vehicle} · ${data.booking.parking} · ${new Date(action === "entry" ? data.booking.enteredAt : data.booking.exitedAt).toLocaleString()} · ${data.booking.parkingStatus}`; await loadBookings(); await loadDashboardStats(); }
    catch (error) { result.textContent = error.message; }
  });
}

function bindCancelButtons() {
  document.querySelectorAll(".cancel-booking").forEach((button) => button.addEventListener("click", async () => {
    try { await api(`/bookings/${button.dataset.id}/cancel`, { method: "PATCH" }); await loadBookings(); renderReservations("Upcoming"); await loadDashboardStats(); showToast("Reservation cancelled."); }
    catch (error) { showToast(error.message); }
  }));
}

async function renderActivity() {
  await loadBookings();
  showWorkspace("Activity", "Your parking and booking history", `<div class="workspace-summary"><strong>${cachedBookings.length}</strong><span>total booking events</span><strong>${cachedBookings.filter((booking) => booking.status === "Completed").length}</strong><span>completed visits</span></div>${renderBookingRows(cachedBookings, "Activity")}`);
}

async function renderVehicles() {
  const { vehicles } = await api("/vehicles/my");
  const rows = vehicles.length ? `<div class="workspace-list">${vehicles.map((vehicle) => `<article class="workspace-row"><div><strong>${escapeHtml(vehicle.registrationNumber)}</strong><span>${escapeHtml(vehicle.type)}${vehicle.model ? ` · ${escapeHtml(vehicle.model)}` : ""}${vehicle.color ? ` · ${escapeHtml(vehicle.color)}` : ""}</span></div><div class="workspace-row-actions"><button class="button button-outline edit-vehicle" type="button" data-id="${escapeHtml(vehicle._id)}">Edit</button><button class="button button-outline delete-vehicle" type="button" data-id="${escapeHtml(vehicle._id)}">Delete</button></div></article>`).join("")}</div>` : '<p class="workspace-empty">Add a vehicle to book parking.</p>';
  showWorkspace("My Vehicles", "Manage the vehicles you use for reservations", `<form class="workspace-form" id="vehicle-form"><input type="hidden" name="id"><label>Registration number<input name="registrationNumber" required maxlength="20" placeholder="KA01AB1234"></label><label>Type<select name="type" required><option>Car</option><option>Motorcycle</option><option>SUV</option><option>Other</option></select></label><label>Model<input name="model" maxlength="80" placeholder="Optional"></label><label>Color<input name="color" maxlength="40" placeholder="Optional"></label><button class="button button-primary" type="submit">Save vehicle</button><button class="button button-outline is-hidden" id="vehicle-reset" type="button">Cancel edit</button></form><div id="vehicle-list">${rows}</div>`);
  const form = document.querySelector("#vehicle-form");
  form.addEventListener("submit", async (event) => { event.preventDefault(); const data = Object.fromEntries(new FormData(form)); const id = data.id; delete data.id; try { await api(id ? `/vehicles/${id}` : "/vehicles", { method: id ? "PUT" : "POST", body: JSON.stringify(data) }); showToast(id ? "Vehicle updated." : "Vehicle added."); await renderVehicles(); } catch (error) { showToast(error.message); } });
  document.querySelectorAll(".delete-vehicle").forEach((button) => button.addEventListener("click", async () => { try { await api(`/vehicles/${button.dataset.id}`, { method: "DELETE" }); showToast("Vehicle deleted."); await renderVehicles(); } catch (error) { showToast(error.message); } }));
  document.querySelectorAll(".edit-vehicle").forEach((button) => button.addEventListener("click", () => { const vehicle = vehicles.find((item) => item._id === button.dataset.id); for (const [key, value] of Object.entries({ id: vehicle._id, registrationNumber: vehicle.registrationNumber, type: vehicle.type, model: vehicle.model || "", color: vehicle.color || "" })) form.elements[key].value = value; document.querySelector("#vehicle-reset").classList.remove("is-hidden"); form.scrollIntoView({ behavior: "smooth", block: "center" }); }));
  document.querySelector("#vehicle-reset").addEventListener("click", () => { form.reset(); form.elements.id.value = ""; document.querySelector("#vehicle-reset").classList.add("is-hidden"); });
}

async function renderSettings() {
  const { user } = await api("/users/me");
  showWorkspace("Settings", "Update your profile and account password", `<form class="workspace-form" id="profile-form"><h3>Profile</h3><label>Name<input name="name" required minlength="2" maxlength="80" value="${escapeHtml(user.name || "")}"></label><label>Email<input value="${escapeHtml(user.email || "")}" disabled></label><label>Phone<input name="phone" maxlength="24" value="${escapeHtml(user.phone || "")}"></label><button class="button button-primary" type="submit">Save profile</button></form><form class="workspace-form" id="password-form"><h3>Change password</h3><label>Current password<input type="password" name="currentPassword" required autocomplete="current-password"></label><label>New password<input type="password" name="newPassword" required minlength="8" autocomplete="new-password"></label><button class="button button-primary" type="submit">Update password</button></form>`);
  document.querySelector("#profile-form").addEventListener("submit", async (event) => { event.preventDefault(); const data = Object.fromEntries(new FormData(event.currentTarget)); try { const result = await api("/users/me", { method: "PUT", body: JSON.stringify(data) }); signIn(result.user); showToast("Profile updated."); } catch (error) { showToast(error.message); } });
  document.querySelector("#password-form").addEventListener("submit", async (event) => { event.preventDefault(); try { await api("/users/change-password", { method: "PUT", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); event.currentTarget.reset(); showToast("Password updated."); } catch (error) { showToast(error.message); } });
}

async function loadDashboardStats() {
  const [stats, availability] = await Promise.all([api("/dashboard"), api("/parking")]);
  const lots = availability.parking;
  parkingLocations = lots;
  const total = lots.reduce((sum, lot) => sum + (lot.totalCapacity || lot.spaces.length), 0);
  const available = lots.reduce((sum, lot) => sum + lot.availableCapacity, 0);
  document.querySelector("#stat-available").innerHTML = `${available} <span>spots</span>`;
  document.querySelector("#capacity-summary").textContent = `${available} available · ${Math.max(0, total - available)} occupied · ${total} total capacity`;
  document.querySelector("#stat-completed").textContent = String(stats.completed);
  renderParkingLots(lots);
  renderGoogleMarkers();
  document.querySelector("#availability-updated").textContent = `Live status · refreshed ${new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit" }).format(new Date())}`;
}

function renderParkingLots(lots) {
  const list = document.querySelector("#spot-list");
  const priorFilter = document.querySelector(".filter-chip.active")?.dataset.filter || "all";
  const spaces = lots.flatMap((lot) => lot.spaces.map((space) => ({ lot, space })));
  document.querySelector("#filter-all-count").textContent = String(spaces.length);
  list.replaceChildren();
  for (const { lot, space } of spaces) {
    const card = document.createElement("article");
    const types = [space.covered && "covered", space.evCharging && "ev"].filter(Boolean);
    card.className = "spot-card";
    card.dataset.type = types.join(" ");
    const visual = document.createElement("div"); visual.className = "garage-visual";
    const symbol = document.createElement("span"); symbol.className = "garage-symbol"; symbol.textContent = "P"; visual.append(symbol);
    const info = document.createElement("div"); info.className = "spot-info";
    const titleRow = document.createElement("div"); titleRow.className = "spot-title-row";
    const title = document.createElement("h3"); title.textContent = lot.name;
    const state = document.createElement("span"); state.className = `availability-badge ${space.available ? "is-available" : "is-occupied"}`; state.textContent = space.available ? "Available" : "Occupied";
    titleRow.append(title, state);
    const address = document.createElement("p"); address.className = "spot-address"; address.textContent = `${space.identifier} · ${lot.address}${userCoordinates && lot.coordinates ? ` · ${distanceLabel(lot.coordinates)}` : ""}`;
    const tags = document.createElement("div"); tags.className = "spot-tags";
    for (const tag of [...(space.covered ? ["Covered"] : []), ...(space.evCharging ? ["EV charging"] : [])]) { const item = document.createElement("span"); item.textContent = tag; tags.append(item); }
    info.append(titleRow, address, tags);
    const price = document.createElement("div"); price.className = "spot-price";
    const rate = document.createElement("strong"); rate.textContent = `₹${lot.hourlyPrice}`; const per = document.createElement("small"); per.textContent = "/hr"; rate.append(per);
    const reserve = document.createElement("button"); reserve.type = "button"; reserve.className = "button button-outline reserve-button"; reserve.dataset.space = space.identifier; reserve.textContent = space.available ? "Reserve →" : "Occupied"; reserve.disabled = !space.available;
    reserve.addEventListener("click", () => reserveSpace(space.identifier));
    const directions = document.createElement("a"); directions.className = "directions-link"; directions.target = "_blank"; directions.rel = "noopener noreferrer"; directions.textContent = "Directions ↗"; directions.href = directionsUrl(lot);
    price.append(rate, reserve, directions); card.append(visual, info, price); list.append(card);
  }
  document.querySelectorAll(".filter-chip").forEach((chip) => chip.classList.toggle("active", chip.dataset.filter === priorFilter));
  applySpotFilter(priorFilter);
}

function distanceLabel(destination) {
  if (!userCoordinates) return "distance unavailable";
  const rad = (degrees) => degrees * Math.PI / 180;
  const dLat = rad(destination.lat - userCoordinates.lat), dLng = rad(destination.lng - userCoordinates.lng);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(userCoordinates.lat)) * Math.cos(rad(destination.lat)) * Math.sin(dLng / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return km < 1 ? `${Math.max(50, Math.round(km * 1000 / 50) * 50)} m away` : `${km.toFixed(1)} km away`;
}

function directionsUrl(lot) {
  const destination = lot.coordinates ? `${lot.coordinates.lat},${lot.coordinates.lng}` : lot.address;
  const origin = userCoordinates ? `&origin=${encodeURIComponent(`${userCoordinates.lat},${userCoordinates.lng}`)}` : "";
  return `https://www.google.com/maps/dir/?api=1${origin}&destination=${encodeURIComponent(destination)}&travelmode=driving`;
}

function renderGoogleMarkers() {
  if (!googleMap || !googleMapsReady) return;
  googleMarkers.forEach((marker) => marker.setMap(null)); googleMarkers = [];
  for (const lot of parkingLocations) {
    if (!lot.coordinates) continue;
    const marker = new google.maps.Marker({ map: googleMap, position: lot.coordinates, title: `${lot.name} · ${lot.availableCapacity} spots available`, label: String(lot.availableCapacity), icon: { path: google.maps.SymbolPath.CIRCLE, scale: 16, fillColor: lot.availableCapacity ? "#3e8054" : "#87918a", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 }, zIndex: lot.availableCapacity ? 2 : 1 });
    const distance = userCoordinates ? `<br>${escapeHtml(distanceLabel(lot.coordinates))} away` : "";
    const info = new google.maps.InfoWindow({ content: `<strong>${escapeHtml(lot.name)}</strong><br>${lot.availableCapacity} available of ${lot.totalCapacity}${distance}<br><a target="_blank" rel="noopener noreferrer" href="${directionsUrl(lot)}">Get directions</a>` });
    marker.addListener("click", () => info.open({ map: googleMap, anchor: marker }));
    googleMarkers.push(marker);
  }
  if (userCoordinates) {
    const userMarker = new google.maps.Marker({ map: googleMap, position: userCoordinates, title: "Your current location", icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: "#4285d4", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 }, zIndex: 10 });
    googleMarkers.push(userMarker);
  }
}

function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]); }

window.initParkwiseMap = function initParkwiseMap() {
  window.clearTimeout(mapLoadTimeout);
  googleMapsReady = true;
  document.querySelector("#map-fallback").classList.add("is-hidden");
  googleMap = new google.maps.Map(document.querySelector("#google-map-canvas"), { center: userCoordinates || { lat: 12.9756, lng: 77.6008 }, zoom: 14, mapTypeControl: true, streetViewControl: false, fullscreenControl: true, clickableIcons: false });
  renderGoogleMarkers();
};

async function initializeGoogleMap() {
  try {
    const { googleMapsApiKey } = await api("/config");
    if (!googleMapsApiKey) {
      document.querySelector("#map-fallback-message").textContent = "Interactive map unavailable. Browse parking locations in the list below, with Google Maps directions for each.";
      return;
    }
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsApiKey)}&callback=initParkwiseMap`;
    script.async = true; script.defer = true;
    script.onerror = () => { window.clearTimeout(mapLoadTimeout); document.querySelector("#map-fallback-message").textContent = "Google Maps could not load. Parking cards and Google Maps directions are available in the list below."; };
    document.head.append(script);
    mapLoadTimeout = window.setTimeout(() => {
      if (!googleMapsReady) document.querySelector("#map-fallback-message").textContent = "Google Maps did not respond. Parking cards and Google Maps directions are available in the list below.";
    }, 10000);
  } catch (_) {
    document.querySelector("#map-fallback-message").textContent = "Map service unavailable. Browse parking locations and directions in the list below.";
  }
}

function applySpotFilter(filter) {
  let visibleCount = 0;
  document.querySelectorAll(".spot-card").forEach((card) => {
    const visible = filter === "all" || card.dataset.type.split(" ").includes(filter);
    card.classList.toggle("is-hidden", !visible);
    if (visible) visibleCount += 1;
  });
  document.querySelector("#no-spots").classList.toggle("is-hidden", visibleCount > 0);
}

async function reserveSpace(spaceId) {
  try {
    const [{ parking }, { vehicles }] = await Promise.all([api("/parking"), api("/vehicles/my")]);
    const lot = parking.find((entry) => entry.spaces.some((space) => space.identifier === spaceId));
    if (!lot) throw new Error("This sample spot is not in the connected parking database yet.");
    if (!vehicles.length) throw new Error("Add a vehicle in My vehicles before booking. Vehicle management is available through /api/vehicles/my.");
    const start = new Date(Date.now() + 15 * 60000);
    const end = new Date(start.getTime() + 60 * 60000);
    await api("/bookings", { method: "POST", body: JSON.stringify({ parkingId: lot._id, space: spaceId, vehicleId: vehicles[0]._id, startAt: start.toISOString(), endAt: end.toISOString() }) });
    await loadBookings();
    document.querySelector("#reservation-card").scrollIntoView({ behavior: "smooth", block: "center" });
    showToast("Reservation confirmed for one hour.");
  } catch (error) { showToast(error.message); }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  formMessage.textContent = "";
  if (!loginForm.reportValidity()) return;
  const payload = { email: emailInput.value.trim(), password: passwordInput.value };
  try {
    const { user } = authMode === "register"
      ? await api("/auth/register", { method: "POST", body: JSON.stringify({ ...payload, name: document.querySelector("#register-name").value.trim() }) })
      : await api("/auth/login", { method: "POST", body: JSON.stringify(payload) });
    signIn(user);
    await Promise.all([loadBookings(), loadDashboardStats()]);
  } catch (error) { formMessage.textContent = error.message; }
});

document.querySelector("#all-activity-button").addEventListener("click", () => {
  document.querySelector('[data-nav="Activity"]').click();
});

document.querySelector("#password-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const isVisible = passwordInput.type === "text";
  passwordInput.type = isVisible ? "password" : "text";
  button.setAttribute("aria-label", isVisible ? "Show password" : "Hide password");
});

document.querySelector("#forgot-link").addEventListener("click", (event) => {
  event.preventDefault();
  formMessage.textContent = "Password reset is not available in this demo.";
});

document.querySelector("#create-account-link").addEventListener("click", (event) => {
  event.preventDefault();
  authMode = authMode === "login" ? "register" : "login";
  let nameField = document.querySelector("#register-name-wrap");
  if (!nameField) {
    nameField = document.createElement("div");
    nameField.id = "register-name-wrap";
    nameField.innerHTML = '<label for="register-name">Full name</label><div class="input-wrap"><input id="register-name" name="name" autocomplete="name" minlength="2" /></div>';
    loginForm.insertBefore(nameField, loginForm.firstElementChild);
  }
  nameField.classList.toggle("is-hidden", authMode !== "register");
  document.querySelector("#register-name").required = authMode === "register";
  document.querySelector("#login-title").innerHTML = authMode === "register" ? "Create your<br />Parkwise account." : "Your next spot<br />is waiting.";
  document.querySelector(".login-description").textContent = authMode === "register" ? "Join Parkwise and reserve your parking." : "Sign in to find your space and get moving.";
  event.currentTarget.textContent = authMode === "register" ? "Sign in" : "Create an account";
  document.querySelector(".login-submit").firstChild.textContent = authMode === "register" ? "Create account " : "Sign in ";
  formMessage.textContent = "";
});

document.querySelector("#google-button").addEventListener("click", () => {
  formMessage.textContent = "Google sign-in is not available in this demo. Use your email instead.";
});

document.querySelectorAll(".static-link").forEach((link) => {
  link.addEventListener("click", (event) => event.preventDefault());
});

document.querySelectorAll(".reserve-button, .map-marker").forEach((button) => {
  button.addEventListener("click", () => reserveSpace(button.dataset.space));
});

["#book-top-button", "#empty-book-button", "#view-map-button"].forEach((selector) => {
  document.querySelector(selector).addEventListener("click", () => {
    document.querySelector("#spot-list").scrollIntoView({ behavior: "smooth", block: "center" });
  });
});

document.querySelector("#cancel-reservation").addEventListener("click", () => {
  const id = document.querySelector("#reservation-details").dataset.bookingId;
  if (!id) return showToast("No active reservation to cancel.");
  api(`/bookings/${id}/cancel`, { method: "PATCH" }).then(loadBookings).then(() => showToast("Your reservation has been cancelled.")).catch(e => showToast(e.message));
});

document.querySelectorAll(".filter-chip").forEach((button) => {
  button.addEventListener("click", () => {
    const filter = button.dataset.filter;
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      chip.classList.toggle("active", chip === button);
    });

    applySpotFilter(filter);
  });
});

document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link === button));
    const pageName = button.dataset.nav;
    document.querySelector("#breadcrumb-current").textContent = pageName;
    sidebar.classList.remove("mobile-open");
    if (pageName === "Overview") {
      showOverview();
    } else if (pageName === "Find parking") {
      showOverview();
      document.querySelector("#map-area").scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (pageName === "My Reservations") {
      renderReservations("Upcoming").catch((error) => showToast(error.message));
    } else if (pageName === "Activity") {
      renderActivity().catch((error) => showToast(error.message));
    } else if (pageName === "My Vehicles") {
      renderVehicles().catch((error) => showToast(error.message));
    } else if (pageName === "Settings") {
      renderSettings().catch((error) => showToast(error.message));
    }
  });
});

function toggleProfileMenu() {
  profileMenu.classList.toggle("is-hidden");
}

document.querySelector("#profile-button").addEventListener("click", toggleProfileMenu);
document.querySelector("#top-avatar").addEventListener("click", toggleProfileMenu);

document.querySelector("#logout-button").addEventListener("click", () => {
  api("/auth/logout", { method: "POST" }).catch(() => {});
  profileMenu.classList.add("is-hidden");
  dashboardView.classList.add("is-hidden");
  loginView.classList.remove("is-hidden");
  activeReservation = null;
  currentUser = null;
  renderReservation();
  loginForm.reset();
  formMessage.textContent = "";
  passwordInput.type = "password";
  document.querySelector("#password-toggle").setAttribute("aria-label", "Show password");
  emailInput.focus();
});

api("/auth/profile").then(({ user }) => { signIn(user); return Promise.all([loadBookings(), loadDashboardStats()]); }).catch(() => {});
window.setInterval(() => {
  if (currentUser && !document.hidden) loadDashboardStats().catch(() => {});
}, 15000);

document.querySelector("#mobile-menu-button").addEventListener("click", () => {
  sidebar.classList.toggle("mobile-open");
});

document.addEventListener("click", (event) => {
  if (!sidebar.contains(event.target) && !event.target.closest("#mobile-menu-button")) {
    sidebar.classList.remove("mobile-open");
  }
  if (!profileMenu.contains(event.target) && !event.target.closest("#profile-button") && !event.target.closest("#top-avatar")) {
    profileMenu.classList.add("is-hidden");
  }
});

document.querySelector("#location-button").addEventListener("click", () => {
  if (!navigator.geolocation) return showToast("Location is not available in this browser.");
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    userCoordinates = { lat: coords.latitude, lng: coords.longitude };
    document.querySelector("#location-button span").textContent = "Current location";
    if (googleMap) { googleMap.setCenter(userCoordinates); googleMap.setZoom(14); }
    renderParkingLots(parkingLocations); renderGoogleMarkers(); showToast("Distances updated from your current location.");
  }, () => showToast("Allow location access to show distances from you."), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
});

document.querySelector("#view-map-button").addEventListener("click", () => {
  document.querySelector("#map-area").scrollIntoView({ behavior: "smooth", block: "center" });
  if (googleMap && parkingLocations.length) {
    const bounds = new google.maps.LatLngBounds();
    parkingLocations.forEach((lot) => { if (lot.coordinates) bounds.extend(lot.coordinates); });
    if (userCoordinates) bounds.extend(userCoordinates);
    if (!bounds.isEmpty()) googleMap.fitBounds(bounds, 48);
  }
});

document.querySelector("#fallback-list-button").addEventListener("click", () => {
  document.querySelector("#spot-list").scrollIntoView({ behavior: "smooth", block: "start" });
});

document.querySelectorAll(".map-controls button").forEach((button) => {
  button.addEventListener("click", () => {
    if (googleMap) googleMap.setZoom(googleMap.getZoom() + (button.textContent.trim() === "+" ? 1 : -1));
  });
});

initializeGoogleMap();
