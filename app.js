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

function signIn(email) {
  const name = getDisplayName(email);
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

function reserveSpace(spaceId) {
  if (!parkingSpaces[spaceId]) {
    showToast("That parking spot is no longer available.");
    return;
  }
  if (activeReservation) {
    showToast("Cancel your current reservation before booking another spot.");
    return;
  }

  activeReservation = spaceId;
  renderReservation();
  document.querySelector("#reservation-card").scrollIntoView({ behavior: "smooth", block: "center" });
  showToast(`${parkingSpaces[spaceId].name} reserved for you.`);
}

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  formMessage.textContent = "";
  if (!loginForm.reportValidity()) return;

  signIn(emailInput.value.trim());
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
  formMessage.textContent = "Account creation is not available in this demo.";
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
  activeReservation = null;
  renderReservation();
  showToast("Your reservation has been cancelled.");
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
  profileMenu.classList.add("is-hidden");
  dashboardView.classList.add("is-hidden");
  loginView.classList.remove("is-hidden");
  activeReservation = null;
  renderReservation();
  loginForm.reset();
  formMessage.textContent = "";
  passwordInput.type = "password";
  document.querySelector("#password-toggle").setAttribute("aria-label", "Show password");
  emailInput.focus();
});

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
