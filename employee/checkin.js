// ===== CONFIG =====
const API_BASE = "http://localhost:4000"; // change to your deployed URL later

// ===== DOM Elements =====
const loginSection = document.getElementById("loginSection");
const attendanceSection = document.getElementById("attendanceSection");

const employeeInput = document.getElementById("employeeInput");
const loginBtn = document.getElementById("loginBtn");

const empNameField = document.getElementById("empName");
const logoutBtn = document.getElementById("logoutBtn");

const checkInBtn = document.getElementById("checkInBtn");
const checkOutBtn = document.getElementById("checkOutBtn");
const statusMsg = document.getElementById("statusMessage");

const historyBody = document.getElementById("historyBody");
const clockEl = document.getElementById("clock");

let activeEmployee = null;
let employeesCache = [];

// -------------------------------
// Live Clock
// -------------------------------
function startClock() {
  function updateClock() {
    const now = new Date();
    const dateStr = now.toLocaleDateString(undefined, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
    const timeStr = now.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    clockEl.textContent = `${dateStr} • ${timeStr}`;
  }
  updateClock();
  setInterval(updateClock, 1000);
}
startClock();

// -------------------------------
// API Helpers
// -------------------------------
async function apiGet(path) {
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GET ${path} failed: ${res.status} ${text}`);
  }
  return res.json();
}

async function apiPost(path, body) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.error || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data;
}

// -------------------------------
// Load employees from backend
// -------------------------------
async function loadEmployees() {
  if (employeesCache.length > 0) return employeesCache;
  const list = await apiGet("/api/employees");
  employeesCache = list;
  return list;
}

// -------------------------------
// Render attendance history for active employee
// -------------------------------
async function renderHistory() {
  if (!activeEmployee) {
    historyBody.innerHTML = "";
    return;
  }

  try {
    const records = await apiGet(
      `/api/attendance?userId=${encodeURIComponent(activeEmployee.id)}`
    );

    // latest first
    records.sort((a, b) => (a.date < b.date ? 1 : -1));

    historyBody.innerHTML = "";

    if (records.length === 0) {
      const tr = document.createElement("tr");
      tr.innerHTML =
        '<td colspan="4" class="px-3 py-2 text-center text-xs text-slate-500">No history yet. Please mark your attendance.</td>';
      historyBody.appendChild(tr);
      return;
    }

    records.forEach((rec) => {
      const tr = document.createElement("tr");
      tr.className = "hover:bg-slate-50 transition-colors";

      tr.innerHTML = `
        <td class="px-3 py-2">${rec.date}</td>
        <td class="px-3 py-2">${rec.checkIn || "-"}</td>
        <td class="px-3 py-2">${rec.checkOut || "-"}</td>
        <td class="px-3 py-2 whitespace-nowrap">${rec.location || "-"}</td>
      `;
      historyBody.appendChild(tr);
    });
  } catch (err) {
    console.error("Failed to load history:", err);
    historyBody.innerHTML =
      '<tr><td colspan="4" class="px-3 py-2 text-center text-xs text-rose-500">Failed to load history.</td></tr>';
  }
}

// -------------------------------
// Login
// -------------------------------
loginBtn.addEventListener("click", async () => {
  const valueRaw = employeeInput.value.trim();
  const value = valueRaw.toLowerCase();

  if (!value) {
    alert("Please enter Employee ID or Phone Number.");
    return;
  }

  try {
    const employees = await loadEmployees();

    // match by ID (case-insensitive) or phone (exact)
    activeEmployee = employees.find(
      (emp) =>
        (emp.id && emp.id.toLowerCase() === value) ||
        (emp.phone && emp.phone === valueRaw)
    );

    if (!activeEmployee) {
      alert("Employee not found. Ask admin to add you in the system.");
      return;
    }

    empNameField.textContent = activeEmployee.name;
    loginSection.classList.add("hidden");
    attendanceSection.classList.remove("hidden");
    statusMsg.textContent = "";
    await renderHistory();
  } catch (err) {
    console.error("Login failed:", err);
    alert("Failed to contact server. Please try again.");
  }
});

// Logout
logoutBtn.addEventListener("click", () => {
  activeEmployee = null;
  employeeInput.value = "";
  attendanceSection.classList.add("hidden");
  loginSection.classList.remove("hidden");
  historyBody.innerHTML = "";
  statusMsg.textContent = "";
});

// -------------------------------
// Geolocation helper
// -------------------------------
function getLocation(callback) {
  if (!navigator.geolocation) {
    callback("Location not supported");
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const coords =
        pos.coords.latitude.toFixed(5) + ", " + pos.coords.longitude.toFixed(5);
      callback(coords);
    },
    () => {
      callback("Location blocked");
    }
  );
}

// -------------------------------
// Check-In
// -------------------------------
checkInBtn.addEventListener("click", () => {
  if (!activeEmployee) {
    alert("Please login first.");
    return;
  }

  getLocation(async (loc) => {
    try {
      const result = await apiPost("/api/attendance/checkin", {
        userId: activeEmployee.id,
        location: loc,
      });

      statusMsg.innerHTML = `✅ Check-In Successful at <strong>${result.checkIn}</strong><br><span class="text-xs text-slate-500">Location: ${loc}</span>`;
      await renderHistory();
    } catch (err) {
      console.error("Check-in error:", err);
      alert(err.message || "Failed to check in.");
    }
  });
});

// -------------------------------
// Check-Out
// -------------------------------
checkOutBtn.addEventListener("click", () => {
  if (!activeEmployee) {
    alert("Please login first.");
    return;
  }

  getLocation(async (loc) => {
    try {
      const result = await apiPost("/api/attendance/checkout", {
        userId: activeEmployee.id,
        location: loc,
      });

      statusMsg.innerHTML = `🔻 Check-Out Successful at <strong>${result.checkOut}</strong><br><span class="text-xs text-slate-500">Location: ${loc}</span>`;
      await renderHistory();
    } catch (err) {
      console.error("Check-out error:", err);
      alert(err.message || "Failed to check out.");
    }
  });
});
