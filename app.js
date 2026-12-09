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
  document.querySelector("#greeting-name").textContent = name.split(" ")[0];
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

  const space = parkingSpaces[activeReservation];
  document.querySelector("#reservation-space-name").textContent = space.name;
  document.querySelector("#reservation-space-address").textContent = space.address;
  document.querySelector("#reservation-space-id").textContent = activeReservation;
  document.querySelector("#reservation-space-rate").textContent = space.rate;
}

async function loadBookings() {
  const { bookings } = await api("/bookings/my");
  const item = bookings.find((booking) => booking.status === "Confirmed");
  activeReservation = item || null;
  if (item) {
    const parking = item.parking || {};
    document.querySelector("#reservation-space-name").textContent = parking.name || "Parking location";
    document.querySelector("#reservation-space-address").textContent = parking.address || "";
    document.querySelector("#reservation-space-id").textContent = item.space;
    document.querySelector("#reservation-space-rate").textContent = `₹${parking.hourlyPrice || "—"} / hr`;
    document.querySelector("#reservation-status").textContent = "UPCOMING";
    document.querySelector("#reservation-details").dataset.bookingId = item._id;
  }
  renderReservation();
  document.querySelector("#stat-reservations").innerHTML = `${String(bookings.filter(b => b.status === "Confirmed").length).padStart(2, "0")} <span>active</span>`;
  document.querySelector("#reservation-count").textContent = String(bookings.filter(b => b.status === "Confirmed").length);
}

async function loadDashboardStats() {
  const stats = await api("/dashboard");
  document.querySelector("#stat-available").innerHTML = `${stats.available} <span>spots</span>`;
  document.querySelector("#stat-completed").textContent = String(stats.completed);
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

    let visibleCount = 0;
    document.querySelectorAll(".spot-card").forEach((card) => {
      const visible = filter === "all" || card.dataset.type.split(" ").includes(filter);
      card.classList.toggle("is-hidden", !visible);
      if (visible) visibleCount += 1;
    });

    document.querySelector("#no-spots").classList.toggle("is-hidden", visibleCount > 0);
  });
});

document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link === button));
    const pageName = button.dataset.nav;
    document.querySelector("#breadcrumb-current").textContent = pageName;
    sidebar.classList.remove("mobile-open");

    if (pageName === "Find parking") {
      document.querySelector("#spot-list").scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (pageName === "My reservations") {
      document.querySelector("#reservation-card").scrollIntoView({ behavior: "smooth", block: "center" });
    } else if (pageName !== "Overview") {
      showToast(`${pageName} will be available soon.`);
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
  showToast("Showing parking near Bengaluru, India.");
});

document.querySelectorAll(".map-controls button").forEach((button) => {
  button.addEventListener("click", () => {
    const mapArea = document.querySelector("#map-area");
    const zoom = Number(mapArea.dataset.zoom || "1");
    const nextZoom = button.textContent.trim() === "+" ? Math.min(zoom + 0.1, 1.3) : Math.max(zoom - 0.1, 0.8);
    mapArea.dataset.zoom = String(nextZoom);
    mapArea.querySelectorAll(".map-marker, .you-marker").forEach((marker) => {
      marker.style.scale = String(nextZoom);
    });
  });
});
