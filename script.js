// ==========================================
// Configuration and State Management
// ==========================================

const defaultConfig = {
  site_title: "BusGo",
  tagline: "Safe, Comfortable & Affordable Travel",
};

let config = { ...defaultConfig };

// Application State
let currentUser = null;
let allData = [];
let buses = [];
let routes = [];
let bookings = [];
let users = [];
let selectedSeats = [];
let currentBusSelection = null;
let currentRouteSelection = null;
let searchParams = {};

// ==========================================
// SDK Initialization
// ==========================================

// Data Handler for Data SDK
const dataHandler = {
  onDataChanged(data) {
    allData = data;

    // Categorize data by type
    buses = data.filter((d) => d.type === "bus");
    routes = data.filter((d) => d.type === "route");
    bookings = data.filter((d) => d.type === "booking");
    users = data.filter((d) => d.type === "user");

    // Update relevant UI components
    updateNavigation();

    // Update admin tables if on admin page
    if (document.getElementById("admin-page")?.classList.contains("active")) {
      renderAdminTables();
    }

    // Update my bookings if on that page
    if (
      document.getElementById("my-bookings-page")?.classList.contains("active")
    ) {
      renderMyBookings();
    }
  },
};

// Local storage fallback when Data SDK is not available (e.g. running in browser without SDK)
const STORAGE_KEY = "busgo_data";
const localDataStore = {
  _data: [],
  _handler: null,
  _ensureBackendId(item) {
    if (!item.__backendId) {
      item.__backendId = "local-" + Date.now() + "-" + Math.random().toString(36).slice(2, 9);
    }
    return item;
  },
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this._data = raw ? JSON.parse(raw) : [];
      this._data.forEach((item) => this._ensureBackendId(item));
    } catch (e) {
      this._data = [];
    }
    return this._data;
  },
  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data));
    } catch (e) {
      console.warn("BusGo: Could not save to localStorage", e);
    }
  },
  async init(handler) {
    this._handler = handler;
    this.load();
    if (this._handler?.onDataChanged) {
      this._handler.onDataChanged([...this._data]);
    }
    return { isOk: true };
  },
  async create(item) {
    const copy = { ...item };
    this._ensureBackendId(copy);
    this._data.push(copy);
    this.save();
    if (this._handler?.onDataChanged) {
      this._handler.onDataChanged([...this._data]);
    }
    return { isOk: true };
  },
  async delete(item) {
    const id = item?.__backendId;
    if (!id) return { isOk: false };
    this._data = this._data.filter((d) => d.__backendId !== id);
    this.save();
    if (this._handler?.onDataChanged) {
      this._handler.onDataChanged([...this._data]);
    }
    return { isOk: true };
  },
};

// Use local storage when Data SDK is not present (standalone / file open in browser)
if (typeof window !== "undefined" && !window.dataSdk) {
  window.dataSdk = localDataStore;
}

// Initialize SDKs
async function initializeApp() {
  // Initialize Element SDK
  if (window.elementSdk) {
    window.elementSdk.init({
      defaultConfig,
      onConfigChange: async (newConfig) => {
        config = { ...defaultConfig, ...newConfig };
        updateUIFromConfig();
      },
      mapToCapabilities: (cfg) => ({
        recolorables: [],
        borderables: [],
        fontEditable: undefined,
        fontSizeable: undefined,
      }),
      mapToEditPanelValues: (cfg) =>
        new Map([
          ["site_title", cfg.site_title || defaultConfig.site_title],
          ["tagline", cfg.tagline || defaultConfig.tagline],
        ]),
    });
  }

  // Initialize Data SDK (real SDK or local storage fallback)
  if (window.dataSdk) {
    const result = await window.dataSdk.init(dataHandler);
    if (!result?.isOk) {
      console.error("Failed to initialize Data SDK");
    }
  }

  // Set minimum date for travel date picker
  const today = new Date().toISOString().split("T")[0];
  const travelDateEl = document.getElementById("travel-date");
  const routeDateEl = document.getElementById("route-date");
  if (travelDateEl) travelDateEl.min = today;
  if (routeDateEl) routeDateEl.min = today;

  // Initialize UI
  updateNavigation();
  updateUIFromConfig();
}

// Update UI based on config
function updateUIFromConfig() {
  document.getElementById("site-title").textContent =
    config.site_title || defaultConfig.site_title;
  document.getElementById("tagline").textContent =
    config.tagline || defaultConfig.tagline;
}

// ==========================================
// Toast Notifications
// ==========================================

function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.animation = "slideIn 0.3s ease-out reverse";
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

// ==========================================
// Navigation
// ==========================================

function navigateTo(page) {
  // Hide all pages
  document
    .querySelectorAll(".page")
    .forEach((p) => p.classList.remove("active"));

  // Show selected page
  const pageElement = document.getElementById(`${page}-page`);
  if (pageElement) {
    pageElement.classList.add("active");
  }

  // Scroll to top
  document.getElementById("app").scrollTop = 0;

  // Update specific page content
  if (page === "my-bookings") {
    renderMyBookings();
  } else if (page === "admin") {
    showAdminTab("buses");
  }
}

function updateNavigation() {
  const navLinks = document.getElementById("nav-links");

  if (currentUser) {
    const isAdmin = currentUser.email === "admin@busgo.com";
    navLinks.innerHTML = `
                    <span class="text-white text-sm hidden md:block">Welcome, ${currentUser.name}</span>
                    <button onclick="navigateTo('my-bookings')" class="text-white hover:text-purple-200 font-medium">My Bookings</button>
                    ${isAdmin ? '<button onclick="navigateTo(\'admin\')" class="text-white hover:text-purple-200 font-medium">Admin</button>' : ""}
                    <button onclick="logout()" class="px-4 py-2 bg-white text-purple-600 rounded-lg font-medium hover:bg-purple-100 transition">Logout</button>
                `;
  } else {
    navLinks.innerHTML = `
                    <button onclick="navigateTo('login')" class="text-white hover:text-purple-200 font-medium">Login</button>
                    <button onclick="navigateTo('signup')" class="px-4 py-2 bg-white text-purple-600 rounded-lg font-medium hover:bg-purple-100 transition">Sign Up</button>
                `;
  }
}

// ==========================================
// Authentication Functions
// ==========================================

async function handleLogin(event) {
  event.preventDefault();

  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  // Check for admin login
  if (email === "admin@busgo.com" && password === "admin123") {
    currentUser = { id: "admin", name: "Administrator", email: email };
    showToast("Welcome, Administrator!");
    updateNavigation();
    navigateTo("admin");
    return;
  }

  // Check users in database
  const user = users.find((u) => u.email === email && u.password === password);

  if (user) {
    currentUser = { id: user.__backendId, name: user.name, email: user.email };
    showToast(`Welcome back, ${user.name}!`);
    updateNavigation();
    navigateTo("home");
  } else {
    showToast("Invalid email or password", "error");
  }
}

async function handleSignup(event) {
  event.preventDefault();

  const name = document.getElementById("signup-name").value;
  const email = document.getElementById("signup-email").value;
  const phone = document.getElementById("signup-phone").value;
  const password = document.getElementById("signup-password").value;

  // Check if email already exists
  if (users.find((u) => u.email === email)) {
    showToast("Email already registered", "error");
    return;
  }

  // Check data limit
  if (allData.length >= 999) {
    showToast("Database limit reached. Please contact support.", "error");
    return;
  }

  const result = await window.dataSdk.create({
    type: "user",
    id: "USR-" + Date.now(),
    name,
    email,
    phone,
    password,
  });

  if (result.isOk) {
    showToast("Account created successfully! Please login.");
    document.getElementById("signup-form").reset();
    navigateTo("login");
  } else {
    showToast("Failed to create account", "error");
  }
}

function logout() {
  currentUser = null;
  updateNavigation();
  navigateTo("home");
  showToast("Logged out successfully");
}

// ==========================================
// Bus Search Functions
// ==========================================

function setRoute(source, destination) {
  document.getElementById("source-city").value = source;
  document.getElementById("destination-city").value = destination;
  document.getElementById("travel-date").focus();
}

function searchBuses() {
  const source = document.getElementById("source-city").value;
  const destination = document.getElementById("destination-city").value;
  const date = document.getElementById("travel-date").value;

  if (!source || !destination || !date) {
    showToast("Please fill all search fields", "error");
    return;
  }

  if (source === destination) {
    showToast("Source and destination cannot be same", "error");
    return;
  }

  searchParams = { source, destination, date };

  // Update search result header
  document.getElementById("search-source").textContent = source;
  document.getElementById("search-destination").textContent = destination;
  document.getElementById("search-date").textContent = formatDate(date);

  // Render search results
  renderBusResults();
  navigateTo("search-results");
}

function renderBusResults() {
  const busList = document.getElementById("bus-list");
  const noResults = document.getElementById("no-results");

  // Filter routes based on search params
  const matchingRoutes = routes.filter(
    (r) =>
      r.source === searchParams.source &&
      r.destination === searchParams.destination &&
      r.travel_date === searchParams.date,
  );

  if (matchingRoutes.length === 0) {
    busList.innerHTML = "";
    noResults.classList.remove("hidden");
    return;
  }

  noResults.classList.add("hidden");

  busList.innerHTML = matchingRoutes
    .map((route) => {
      const bus = buses.find((b) => b.id === route.bus_id);
      if (!bus) return "";

      // Count booked seats for this route
      const routeBookings = bookings.filter((b) => b.route_id === route.id);
      const bookedSeatsCount = routeBookings.reduce((acc, b) => {
        return acc + (b.seats_booked ? b.seats_booked.split(",").length : 0);
      }, 0);
      const availableSeats = bus.total_seats - bookedSeatsCount;

      return `
                    <div class="bus-card bg-white rounded-xl shadow-lg p-6" data-bus-type="${bus.bus_type}">
                        <div class="flex flex-wrap justify-between items-start gap-4">
                            <div class="flex-1">
                                <h3 class="text-xl font-bold text-gray-800">${bus.bus_name}</h3>
                                <p class="text-purple-600 font-medium">${bus.bus_type}</p>
                                <div class="flex items-center space-x-4 mt-3">
                                    <div class="text-center">
                                        <p class="text-2xl font-bold text-gray-800">${route.departure_time || "10:00"}</p>
                                        <p class="text-sm text-gray-500">${searchParams.source}</p>
                                    </div>
                                    <div class="flex-1 border-t-2 border-dashed border-gray-300 relative">
                                        <svg class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-purple-500 bg-white" fill="currentColor" viewBox="0 0 24 24">
                                            <path d="M4 16c0 1.1.9 2 2 2h1v-2c0-.55.45-1 1-1s1 .45 1 1v2h6v-2c0-.55.45-1 1-1s1 .45 1 1v2h1c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2H6c-1.1 0-2 .9-2 2v8z"/>
                                        </svg>
                                    </div>
                                    <div class="text-center">
                                        <p class="text-2xl font-bold text-gray-800">${route.arrival_time || "14:00"}</p>
                                        <p class="text-sm text-gray-500">${searchParams.destination}</p>
                                    </div>
                                </div>
                            </div>
                            <div class="text-right">
                                <p class="text-sm text-gray-500">Starting from</p>
                                <p class="text-3xl font-bold text-green-600">₹${route.price}</p>
                                <p class="text-sm ${availableSeats > 10 ? "text-green-600" : availableSeats > 0 ? "text-orange-500" : "text-red-500"} mt-1">
                                    ${availableSeats > 0 ? `${availableSeats} seats available` : "Fully Booked"}
                                </p>
                                <button 
                                    onclick="selectBus('${bus.__backendId}', '${route.__backendId}')" 
                                    ${availableSeats <= 0 ? "disabled" : ""}
                                    class="mt-4 px-6 py-2 bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-lg font-medium hover:from-purple-600 hover:to-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed">
                                    View Seats
                                </button>
                            </div>
                        </div>
                    </div>
                `;
    })
    .join("");
}

function filterBuses(type) {
  const busList = document.getElementById("bus-list");
  const busCards = busList.querySelectorAll(".bus-card");

  busCards.forEach((card) => {
    const busType = card.dataset.busType;
    if (type === "all" || busType.includes(type)) {
      card.style.display = "block";
    } else {
      card.style.display = "none";
    }
  });

  // Update active filter button
  document.querySelectorAll(".filter-btn").forEach((btn) => {
    btn.classList.remove("border-purple-500", "bg-purple-50");
  });
  event.target.classList.add("border-purple-500", "bg-purple-50");
}

// ==========================================
// Seat Selection Functions
// ==========================================

function selectBus(busId, routeId) {
  currentBusSelection = buses.find((b) => b.__backendId === busId);
  currentRouteSelection = routes.find((r) => r.__backendId === routeId);
  selectedSeats = [];

  if (!currentBusSelection || !currentRouteSelection) {
    showToast("Bus or route not found", "error");
    return;
  }

  // Update bus type badge
  document.getElementById("bus-type-badge").textContent =
    currentBusSelection.bus_type;

  // Update summary
  document.getElementById("summary-bus-name").textContent =
    currentBusSelection.bus_name;
  document.getElementById("summary-route").textContent =
    `${currentRouteSelection.source} → ${currentRouteSelection.destination}`;
  document.getElementById("summary-date").textContent = formatDate(
    currentRouteSelection.travel_date,
  );
  document.getElementById("summary-time").textContent =
    currentRouteSelection.departure_time || "10:00 PM";
  document.getElementById("summary-price-per-seat").textContent =
    `₹${currentRouteSelection.price}`;

  // Render seat layout
  renderSeatLayout();
  updateSeatSummary();

  navigateTo("seat-selection");
}

function renderSeatLayout() {
  const seatLayout = document.getElementById("seat-layout");
  const totalSeats = currentBusSelection.total_seats;
  const isSleeper = currentBusSelection.bus_type.includes("Sleeper");

  // Get booked seats for this route
  const routeBookings = bookings.filter(
    (b) => b.route_id === currentRouteSelection.id,
  );
  const bookedSeatNumbers = routeBookings.flatMap((b) =>
    b.seats_booked ? b.seats_booked.split(",") : [],
  );

  let html = "";

  if (isSleeper) {
    // Sleeper layout: 2 columns with sleeper berths
    const rows = Math.ceil(totalSeats / 4);
    for (let i = 0; i < rows; i++) {
      html += '<div class="flex justify-center gap-8">';

      // Left side (lower + upper)
      html += '<div class="flex flex-col gap-2">';
      for (let j = 0; j < 2; j++) {
        const seatNum = i * 4 + j + 1;
        if (seatNum <= totalSeats) {
          const seatId = `S${seatNum}`;
          const isBooked = bookedSeatNumbers.includes(seatId);
          const isSelected = selectedSeats.includes(seatId);
          html += `
                                <div class="seat seat-sleeper ${isBooked ? "seat-booked" : isSelected ? "seat-selected" : "seat-available"}" 
                                     onclick="${isBooked ? "" : `toggleSeat('${seatId}')`}"
                                     title="${isBooked ? "Booked" : seatId}">
                                    <span class="text-white text-xs font-medium flex items-center justify-center h-full">${seatId}</span>
                                </div>
                            `;
        }
      }
      html += "</div>";

      // Aisle
      html += '<div class="w-8"></div>';

      // Right side (lower + upper)
      html += '<div class="flex flex-col gap-2">';
      for (let j = 2; j < 4; j++) {
        const seatNum = i * 4 + j + 1;
        if (seatNum <= totalSeats) {
          const seatId = `S${seatNum}`;
          const isBooked = bookedSeatNumbers.includes(seatId);
          const isSelected = selectedSeats.includes(seatId);
          html += `
                                <div class="seat seat-sleeper ${isBooked ? "seat-booked" : isSelected ? "seat-selected" : "seat-available"}" 
                                     onclick="${isBooked ? "" : `toggleSeat('${seatId}')`}"
                                     title="${isBooked ? "Booked" : seatId}">
                                    <span class="text-white text-xs font-medium flex items-center justify-center h-full">${seatId}</span>
                                </div>
                            `;
        }
      }
      html += "</div>";

      html += "</div>";
    }
  } else {
    // Seater layout: 2x2 configuration
    const rows = Math.ceil(totalSeats / 4);
    for (let i = 0; i < rows; i++) {
      html += '<div class="flex justify-center gap-8">';

      // Left pair
      html += '<div class="flex gap-2">';
      for (let j = 0; j < 2; j++) {
        const seatNum = i * 4 + j + 1;
        if (seatNum <= totalSeats) {
          const seatId = `S${seatNum}`;
          const isBooked = bookedSeatNumbers.includes(seatId);
          const isSelected = selectedSeats.includes(seatId);
          html += `
                                <div class="seat ${isBooked ? "seat-booked" : isSelected ? "seat-selected" : "seat-available"}" 
                                     onclick="${isBooked ? "" : `toggleSeat('${seatId}')`}"
                                     title="${isBooked ? "Booked" : seatId}">
                                    <span class="text-white text-xs font-bold flex items-center justify-center h-full pt-1">${seatNum}</span>
                                </div>
                            `;
        }
      }
      html += "</div>";

      // Aisle
      html +=
        '<div class="w-12 border-l-2 border-r-2 border-dashed border-gray-300"></div>';

      // Right pair
      html += '<div class="flex gap-2">';
      for (let j = 2; j < 4; j++) {
        const seatNum = i * 4 + j + 1;
        if (seatNum <= totalSeats) {
          const seatId = `S${seatNum}`;
          const isBooked = bookedSeatNumbers.includes(seatId);
          const isSelected = selectedSeats.includes(seatId);
          html += `
                                <div class="seat ${isBooked ? "seat-booked" : isSelected ? "seat-selected" : "seat-available"}" 
                                     onclick="${isBooked ? "" : `toggleSeat('${seatId}')`}"
                                     title="${isBooked ? "Booked" : seatId}">
                                    <span class="text-white text-xs font-bold flex items-center justify-center h-full pt-1">${seatNum}</span>
                                </div>
                            `;
        }
      }
      html += "</div>";

      html += "</div>";
    }
  }

  seatLayout.innerHTML = html;
}

function toggleSeat(seatId) {
  const index = selectedSeats.indexOf(seatId);
  if (index > -1) {
    selectedSeats.splice(index, 1);
  } else {
    if (selectedSeats.length >= 6) {
      showToast("Maximum 6 seats can be selected", "error");
      return;
    }
    selectedSeats.push(seatId);
  }

  renderSeatLayout();
  updateSeatSummary();
}

function updateSeatSummary() {
  const seatsDisplay =
    selectedSeats.length > 0 ? selectedSeats.join(", ") : "None";
  const total = selectedSeats.length * currentRouteSelection.price;

  document.getElementById("summary-seats").textContent = seatsDisplay;
  document.getElementById("summary-total").textContent = `₹${total}`;

  document.getElementById("proceed-btn").disabled = selectedSeats.length === 0;
}

// ==========================================
// Booking Functions
// ==========================================

function proceedToPassengerDetails() {
  if (!currentUser) {
    showToast("Please login to continue booking", "error");
    navigateTo("login");
    return;
  }

  if (selectedSeats.length === 0) {
    showToast("Please select at least one seat", "error");
    return;
  }

  // Update passenger page details
  const totalAmount = selectedSeats.length * currentRouteSelection.price;
  document.getElementById("passenger-route").textContent =
    `${currentRouteSelection.source} → ${currentRouteSelection.destination}`;
  document.getElementById("passenger-date").textContent =
    `${formatDate(currentRouteSelection.travel_date)} | ${currentRouteSelection.departure_time || "10:00 PM"}`;
  document.getElementById("passenger-seats").textContent =
    selectedSeats.join(", ");
  document.getElementById("passenger-total").textContent = totalAmount;
  document.getElementById("payment-amount").textContent = totalAmount;

  // Pre-fill user details if available
  if (currentUser) {
    const user = users.find((u) => u.email === currentUser.email);
    if (user) {
      document.getElementById("passenger-name").value = user.name || "";
      document.getElementById("passenger-phone").value = user.phone || "";
      document.getElementById("passenger-email").value = user.email || "";
    }
  }

  navigateTo("passenger-details");
}

async function submitBooking(event) {
  event.preventDefault();

  if (!currentUser) {
    showToast("Please login to continue", "error");
    return;
  }

  const name = document.getElementById("passenger-name").value;
  const phone = document.getElementById("passenger-phone").value;
  const email = document.getElementById("passenger-email").value;
  const total = selectedSeats.length * currentRouteSelection.price;
  const paymentMethod =
    document.querySelector('input[name="payment-method"]:checked')?.value ||
    "upi";

  // Check data limit
  if (allData.length >= 999) {
    showToast("Database limit reached. Cannot create booking.", "error");
    return;
  }

  // Show loading state
  const submitBtn = document.getElementById("confirm-booking-btn");
  const originalText = submitBtn.textContent;
  submitBtn.innerHTML = '<span class="loading-spinner"></span> Processing...';
  submitBtn.disabled = true;

  // Generate booking ID
  const bookingId = "BUS-" + Date.now().toString().slice(-6);

  const result = await window.dataSdk.create({
    type: "booking",
    id: bookingId,
    user_id: currentUser.id,
    bus_id: currentBusSelection.id,
    route_id: currentRouteSelection.id,
    seats_booked: selectedSeats.join(","),
    total_price: total,
    booking_date: new Date().toISOString(),
    passenger_name: name,
    passenger_phone: phone,
    passenger_email: email,
    source: currentRouteSelection.source,
    destination: currentRouteSelection.destination,
    travel_date: currentRouteSelection.travel_date,
    departure_time: currentRouteSelection.departure_time,
    bus_name: currentBusSelection.bus_name,
    bus_type: currentBusSelection.bus_type,
    payment_method: paymentMethod,
    payment_status: "completed",
  });

  submitBtn.textContent = originalText;
  submitBtn.disabled = false;

  if (result.isOk) {
    // Show confirmation page
    document.getElementById("booking-id").textContent = bookingId;
    document.getElementById("confirm-bus-name").textContent =
      currentBusSelection.bus_name;
    document.getElementById("confirm-bus-type").textContent =
      currentBusSelection.bus_type;
    document.getElementById("confirm-route").textContent =
      `${currentRouteSelection.source} → ${currentRouteSelection.destination}`;
    document.getElementById("confirm-date").textContent = formatDate(
      currentRouteSelection.travel_date,
    );
    document.getElementById("confirm-time").textContent =
      currentRouteSelection.departure_time || "10:00 PM";
    document.getElementById("confirm-seats").textContent =
      selectedSeats.join(", ");
    document.getElementById("confirm-passenger").textContent = name;
    document.getElementById("confirm-total").textContent = `₹${total}`;

    // Reset selection
    selectedSeats = [];
    currentBusSelection = null;
    currentRouteSelection = null;

    navigateTo("confirmation");
    showToast("Booking confirmed successfully!");
  } else {
    showToast("Booking failed. Please try again.", "error");
  }
}

// ==========================================
// My Bookings Functions
// ==========================================

function renderMyBookings() {
  const bookingsList = document.getElementById("bookings-list");
  const noBookings = document.getElementById("no-bookings");

  if (!currentUser) {
    navigateTo("login");
    return;
  }

  const userBookings = bookings.filter((b) => b.user_id === currentUser.id);

  if (userBookings.length === 0) {
    bookingsList.innerHTML = "";
    noBookings.classList.remove("hidden");
    return;
  }

  noBookings.classList.add("hidden");

  bookingsList.innerHTML = userBookings
    .map(
      (booking) => `
                <div class="bg-white rounded-xl shadow-lg p-6">
                    <div class="flex flex-wrap justify-between items-start gap-4">
                        <div>
                            <p class="text-sm text-purple-600 font-medium">${booking.id}</p>
                            <h3 class="text-xl font-bold text-gray-800 mt-1">${booking.bus_name || "Bus"}</h3>
                            <p class="text-gray-600">${booking.source || "Source"} → ${booking.destination || "Destination"}</p>
                            <div class="flex gap-4 mt-2 text-sm text-gray-500">
                                <span>📅 ${formatDate(booking.travel_date)}</span>
                                <span>🕐 ${booking.departure_time || "10:00 PM"}</span>
                            </div>
                        </div>
                        <div class="text-right">
                            <p class="text-sm text-gray-500">Seats: ${booking.seats_booked}</p>
                            <p class="text-2xl font-bold text-green-600">₹${booking.total_price}</p>
                            <span class="inline-block mt-2 px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                                Confirmed
                            </span>
                        </div>
                    </div>
                </div>
            `,
    )
    .join("");
}

// ==========================================
// Admin Functions
// ==========================================

function showAdminTab(tab) {
  // Hide all content
  document
    .querySelectorAll(".admin-content")
    .forEach((c) => c.classList.add("hidden"));
  document.querySelectorAll(".admin-tab").forEach((t) => {
    t.classList.remove("border-purple-500", "text-purple-600");
  });

  // Show selected content
  document.getElementById(`admin-${tab}`).classList.remove("hidden");
  document
    .querySelector(`[data-tab="${tab}"]`)
    .classList.add("border-purple-500", "text-purple-600");

  renderAdminTables();
}

function renderAdminTables() {
  // Update statistics
  updateAdminStats();

  // Render buses table
  const busesBody = document.getElementById("buses-table-body");
  busesBody.innerHTML =
    buses
      .map((bus) => {
        const busRoutes = routes.filter((r) => r.bus_id === bus.id);
        const busBookings = bookings.filter((b) => b.bus_id === bus.id);
        return `
                    <tr class="border-b hover:bg-gray-50">
                        <td class="px-4 py-3 text-sm font-medium text-purple-600">${bus.id}</td>
                        <td class="px-4 py-3 font-medium">${bus.bus_name}</td>
                        <td class="px-4 py-3 text-sm">${bus.bus_type}</td>
                        <td class="px-4 py-3 text-sm">${bus.total_seats}</td>
                        <td class="px-4 py-3">
                            <span class="text-xs px-2 py-1 rounded-full ${busRoutes.length > 0 ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}">
                                ${busRoutes.length} route${busRoutes.length !== 1 ? "s" : ""}
                            </span>
                            <span class="text-xs px-2 py-1 rounded-full bg-blue-100 text-blue-700 ml-1">
                                ${busBookings.length} booking${busBookings.length !== 1 ? "s" : ""}
                            </span>
                        </td>
                        <td class="px-4 py-3">
                            <button onclick="deleteBus('${bus.__backendId}')" class="text-red-600 hover:text-red-800 text-sm font-medium">Delete</button>
                        </td>
                    </tr>
                `;
      })
      .join("") ||
    '<tr><td colspan="6" class="px-4 py-8 text-center text-gray-500">No buses added yet</td></tr>';

  // Render routes table
  const routesBody = document.getElementById("routes-table-body");
  routesBody.innerHTML =
    routes
      .map((route) => {
        const bus = buses.find((b) => b.id === route.bus_id);
        const routeBookings = bookings.filter((b) => b.route_id === route.id);
        const bookedSeatsCount = routeBookings.reduce((acc, b) => {
          return acc + (b.seats_booked ? b.seats_booked.split(",").length : 0);
        }, 0);
        const availableSeats = bus ? bus.total_seats - bookedSeatsCount : 0;

        return `
                    <tr class="border-b hover:bg-gray-50">
                        <td class="px-4 py-3 text-sm font-medium text-purple-600">${route.id}</td>
                        <td class="px-4 py-3">${route.source}</td>
                        <td class="px-4 py-3">${route.destination}</td>
                        <td class="px-4 py-3 text-sm">${bus ? bus.bus_name : "N/A"}</td>
                        <td class="px-4 py-3 text-sm">${formatDate(route.travel_date)}</td>
                        <td class="px-4 py-3 text-sm">${route.departure_time || "N/A"}</td>
                        <td class="px-4 py-3 font-medium text-green-600">₹${route.price}</td>
                        <td class="px-4 py-3 text-sm">
                            <span class="${availableSeats > 10 ? "text-green-600" : availableSeats > 0 ? "text-orange-500" : "text-red-500"}">${availableSeats} / ${bus ? bus.total_seats : 0}</span>
                        </td>
                        <td class="px-4 py-3 text-sm">${routeBookings.length}</td>
                        <td class="px-4 py-3">
                            <button onclick="viewRouteDetails('${route.__backendId}')" class="text-blue-600 hover:text-blue-800 text-sm font-medium mr-2">View</button>
                            <button onclick="deleteRoute('${route.__backendId}')" class="text-red-600 hover:text-red-800 text-sm font-medium">Delete</button>
                        </td>
                    </tr>
                `;
      })
      .join("") ||
    '<tr><td colspan="10" class="px-4 py-8 text-center text-gray-500">No routes added yet</td></tr>';

  // Render bookings table
  renderBookingsTable();

  // Update route bus dropdown
  const routeBusSelect = document.getElementById("route-bus");
  if (routeBusSelect) {
    routeBusSelect.innerHTML =
      '<option value="">Select Bus</option>' +
      buses
        .map(
          (bus) =>
            `<option value="${bus.id}">${bus.bus_name} (${bus.bus_type})</option>`,
        )
        .join("");
  }
}

function updateAdminStats() {
  document.getElementById("stat-total-bookings").textContent = bookings.length;

  const totalRevenue = bookings.reduce(
    (sum, b) => sum + (b.total_price || 0),
    0,
  );
  document.getElementById("stat-total-revenue").textContent =
    "₹" + totalRevenue.toLocaleString("en-IN");

  document.getElementById("stat-active-routes").textContent = routes.length;
  document.getElementById("stat-total-buses").textContent = buses.length;
}

function renderBookingsTable() {
  const bookingsBody = document.getElementById("admin-bookings-table-body");
  const filterStatus =
    document.getElementById("booking-filter-status")?.value || "all";
  const searchTerm =
    document.getElementById("booking-search")?.value.toLowerCase() || "";

  let filteredBookings = bookings;

  // Filter by status
  if (filterStatus === "upcoming") {
    filteredBookings = filteredBookings.filter((b) => {
      const travelDate = new Date(b.travel_date);
      return travelDate >= new Date();
    });
  } else if (filterStatus === "completed") {
    filteredBookings = filteredBookings.filter((b) => {
      const travelDate = new Date(b.travel_date);
      return travelDate < new Date();
    });
  }

  // Search filter
  if (searchTerm) {
    filteredBookings = filteredBookings.filter(
      (b) =>
        b.id.toLowerCase().includes(searchTerm) ||
        (b.passenger_name || "").toLowerCase().includes(searchTerm),
    );
  }

  bookingsBody.innerHTML =
    filteredBookings
      .map((booking) => {
        const travelDate = new Date(booking.travel_date);
        const isUpcoming = travelDate >= new Date();

        return `
                    <tr class="border-b hover:bg-gray-50">
                        <td class="px-4 py-3 text-sm font-medium text-purple-600">${booking.id}</td>
                        <td class="px-4 py-3">${booking.passenger_name || "N/A"}</td>
                        <td class="px-4 py-3 text-sm">
                            <div>${booking.passenger_phone || "N/A"}</div>
                            <div class="text-xs text-gray-500">${booking.passenger_email || ""}</div>
                        </td>
                        <td class="px-4 py-3 text-sm">${booking.bus_name || "N/A"}</td>
                        <td class="px-4 py-3 text-sm">${booking.source} → ${booking.destination}</td>
                        <td class="px-4 py-3 text-sm">${formatDate(booking.travel_date)}</td>
                        <td class="px-4 py-3 text-sm font-medium">${booking.seats_booked}</td>
                        <td class="px-4 py-3 font-medium text-green-600">₹${booking.total_price}</td>
                        <td class="px-4 py-3">
                            <span class="text-xs px-2 py-1 rounded-full ${isUpcoming ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}">
                                ${isUpcoming ? "Upcoming" : "Completed"}
                            </span>
                        </td>
                        <td class="px-4 py-3">
                            <button onclick="viewBookingDetails('${booking.__backendId}')" class="text-blue-600 hover:text-blue-800 text-sm font-medium mr-2">View</button>
                            ${isUpcoming ? `<button onclick="cancelBooking('${booking.__backendId}')" class="text-red-600 hover:text-red-800 text-sm font-medium">Cancel</button>` : ""}
                        </td>
                    </tr>
                `;
      })
      .join("") ||
    '<tr><td colspan="10" class="px-4 py-8 text-center text-gray-500">No bookings found</td></tr>';
}

function filterBookings() {
  renderBookingsTable();
}

function viewRouteDetails(routeId) {
  const route = routes.find((r) => r.__backendId === routeId);
  if (!route) return;

  const bus = buses.find((b) => b.id === route.bus_id);
  const routeBookings = bookings.filter((b) => b.route_id === route.id);

  const details = `
Route: ${route.source} → ${route.destination}
Bus: ${bus ? bus.bus_name : "N/A"} (${bus ? bus.bus_type : "N/A"})
Date: ${formatDate(route.travel_date)}
Time: ${route.departure_time || "N/A"}
Price: ₹${route.price}
Total Bookings: ${routeBookings.length}
            `.trim();

  showToast("Route details shown in console");
  console.log(details);
}

function viewBookingDetails(bookingId) {
  const booking = bookings.find((b) => b.__backendId === bookingId);
  if (!booking) return;

  showToast(`Viewing booking ${booking.id}`);
  console.log("Booking Details:", booking);
}

async function cancelBooking(bookingId) {
  const booking = bookings.find((b) => b.__backendId === bookingId);
  if (!booking) return;

  const result = await window.dataSdk.delete(booking);
  if (result.isOk) {
    showToast("Booking cancelled successfully");
  } else {
    showToast("Failed to cancel booking", "error");
  }
}

function showAddBusModal() {
  document.getElementById("add-bus-modal").classList.remove("hidden");
}

function showAddRouteModal() {
  renderAdminTables(); // Refresh bus dropdown
  document.getElementById("add-route-modal").classList.remove("hidden");
}

function closeModal(modalId) {
  document.getElementById(modalId).classList.add("hidden");
}

async function addBus(event) {
  event.preventDefault();

  if (allData.length >= 999) {
    showToast("Database limit reached", "error");
    return;
  }

  const busName = document.getElementById("bus-name").value;
  const busType = document.getElementById("bus-type").value;
  const totalSeats = parseInt(document.getElementById("total-seats").value);

  const result = await window.dataSdk.create({
    type: "bus",
    id: "BUS-" + Date.now().toString().slice(-6),
    bus_name: busName,
    bus_type: busType,
    total_seats: totalSeats,
  });

  if (result.isOk) {
    showToast("Bus added successfully!");
    document.getElementById("add-bus-form").reset();
    closeModal("add-bus-modal");
  } else {
    showToast("Failed to add bus", "error");
  }
}

async function addRoute(event) {
  event.preventDefault();

  if (allData.length >= 999) {
    showToast("Database limit reached", "error");
    return;
  }

  const source = document.getElementById("route-source").value;
  const destination = document.getElementById("route-destination").value;
  const busId = document.getElementById("route-bus").value;
  const travelDate = document.getElementById("route-date").value;
  const departureTime = document.getElementById("departure-time").value;
  const arrivalTime = document.getElementById("arrival-time").value;
  const price = parseInt(document.getElementById("route-price").value);

  if (source === destination) {
    showToast("Source and destination cannot be same", "error");
    return;
  }

  const result = await window.dataSdk.create({
    type: "route",
    id: "RT-" + Date.now().toString().slice(-6),
    source,
    destination,
    bus_id: busId,
    travel_date: travelDate,
    departure_time: departureTime,
    arrival_time: arrivalTime,
    price,
  });

  if (result.isOk) {
    showToast("Route added successfully!");
    document.getElementById("add-route-form").reset();
    closeModal("add-route-modal");
  } else {
    showToast("Failed to add route", "error");
  }
}

async function deleteBus(backendId) {
  const bus = buses.find((b) => b.__backendId === backendId);
  if (!bus) return;

  // Check if bus has routes
  const hasRoutes = routes.some((r) => r.bus_id === bus.id);
  if (hasRoutes) {
    showToast("Cannot delete bus with active routes", "error");
    return;
  }

  const result = await window.dataSdk.delete(bus);
  if (result.isOk) {
    showToast("Bus deleted successfully");
  } else {
    showToast("Failed to delete bus", "error");
  }
}

async function deleteRoute(backendId) {
  const route = routes.find((r) => r.__backendId === backendId);
  if (!route) return;

  // Check if route has bookings
  const hasBookings = bookings.some((b) => b.route_id === route.id);
  if (hasBookings) {
    showToast("Cannot delete route with active bookings", "error");
    return;
  }

  const result = await window.dataSdk.delete(route);
  if (result.isOk) {
    showToast("Route deleted successfully");
  } else {
    showToast("Failed to delete route", "error");
  }
}

// ==========================================
// Utility Functions
// ==========================================

function formatDate(dateString) {
  if (!dateString) return "N/A";
  const date = new Date(dateString);
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function generateId(prefix) {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}`;
}

// Initialize app when DOM is ready
initializeApp();
