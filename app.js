/** app.js - Admin Dashboard (fixed)
 *
 * Requirements:
 *  - Ensure admin.html has elements with the following IDs:
 *      themeToggle, themeIcon, themeLabel,
 *      tab buttons with .tab-btn and data-tab,
 *      tab panels: tab-daily, tab-attendance, tab-employees, tab-settings
 *      statusDate, checkStatusBtn,
 *      attendanceTableBody, employeeTableBody, dailyStatusBody
 *      attCount, empCount, dailyPresentCount, dailyAbsentCount, dailyTotalCount
 *      empName, empId, empPhone, addEmpBtn
 *      exportRange, exportBtn
 *      clearHistoryBtn
 *
 *  - Backend should be running (default tries http://localhost:4000 and http://127.0.0.1:4000)
 */

(function () {
  "use strict";

  /* ----------------------------
     Configuration
  ---------------------------- */
  const POSSIBLE_API_HOSTS = [
    "http://localhost:4000",
    "http://127.0.0.1:4000",
    // add deployed host here if needed, for example:
    // "https://api.yourdomain.com"
  ];

  const DATE_INPUT_ID = "statusDate";

  /* ----------------------------
     DOM helpers & UI Banner
  ---------------------------- */
  function ensureBanner() {
    let b = document.getElementById("adminBanner");
    if (b) return b;
    b = document.createElement("div");
    b.id = "adminBanner";
    b.style.position = "fixed";
    b.style.left = "16px";
    b.style.right = "16px";
    b.style.top = "16px";
    b.style.zIndex = 9999;
    b.style.padding = "12px 16px";
    b.style.borderRadius = "10px";
    b.style.boxShadow = "0 10px 30px rgba(2,8,23,0.6)";
    b.style.fontFamily = "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, Arial";
    b.style.display = "none";
    b.innerHTML = `<strong id="adminBannerTitle"></strong><div id="adminBannerBody" style="margin-top:6px;font-size:13px;opacity:.95"></div>`;
    document.body.appendChild(b);
    return b;
  }

  function showBanner(title, body, isError = true) {
    const b = ensureBanner();
    b.style.display = "block";
    b.style.background = isError ? "linear-gradient(90deg,#2b0f0f,#2b121b)" : "linear-gradient(90deg,#072a18,#003a2f)";
    b.style.color = isError ? "#ffdede" : "#d9ffea";
    document.getElementById("adminBannerTitle").textContent = title;
    document.getElementById("adminBannerBody").innerHTML = body;
  }

  function hideBanner() {
    const b = document.getElementById("adminBanner");
    if (b) b.style.display = "none";
  }

  /* ----------------------------
     Utility helpers
  ---------------------------- */
  function qs(id) {
    return document.getElementById(id);
  }

  function safeText(v) {
    if (v == null) return "";
    return String(v);
  }

  // Turn various input date formats into YYYY-MM-DD
  function toISODate(val) {
    if (!val) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val; // already ISO
    if (/^\d{2}-\d{2}-\d{4}$/.test(val)) {
      // dd-mm-yyyy -> yyyy-mm-dd
      const [d, m, y] = val.split("-");
      return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
    }
    // fallback: attempt Date parse
    const d = new Date(val);
    if (!isNaN(d)) return d.toISOString().slice(0, 10);
    return val;
  }

  /* ----------------------------
     API probing & wrappers
  ---------------------------- */
  let API_BASE = null;

  async function probeHosts() {
    for (const host of POSSIBLE_API_HOSTS) {
      try {
        const resp = await fetch(host + "/", { method: "GET" });
        if (resp.ok) {
          console.log("[probe] host OK:", host);
          return host;
        } else {
          console.warn("[probe] host returned status", resp.status, host);
        }
      } catch (err) {
        console.warn("[probe] host failed:", host, err && err.message);
      }
    }
    return null;
  }

  async function apiGet(path) {
    if (!API_BASE) throw new Error("API_BASE not set");
    const url = `${API_BASE}${path}`;
    const res = await fetch(url);
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      const err = new Error(`GET ${path} failed: ${res.status}`);
      err.status = res.status;
      err.body = txt;
      throw err;
    }
    return res.json();
  }

  async function apiPost(path, body) {
    if (!API_BASE) throw new Error("API_BASE not set");
    const url = `${API_BASE}${path}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const txt = await res.text().catch(() => "");
    if (!res.ok) {
      const err = new Error(`POST ${path} failed: ${res.status}`);
      err.status = res.status;
      err.body = txt;
      throw err;
    }
    try {
      return JSON.parse(txt);
    } catch {
      return txt;
    }
  }

  async function apiDelete(path) {
    if (!API_BASE) throw new Error("API_BASE not set");
    const url = `${API_BASE}${path}`;
    const res = await fetch(url, { method: "DELETE" });
    const txt = await res.text().catch(() => "");
    if (!res.ok) {
      const err = new Error(`DELETE ${path} failed: ${res.status}`);
      err.status = res.status;
      err.body = txt;
      throw err;
    }
    try {
      return JSON.parse(txt);
    } catch {
      return txt;
    }
  }

  /* ----------------------------
     State & render helpers
  ---------------------------- */
  let employees = [];
  let attendance = [];

  function renderEmployeesTable() {
    const body = qs("employeeTableBody");
    if (!body) return;
    body.innerHTML = "";
    employees.forEach((emp, i) => {
      const tr = document.createElement("tr");
      tr.className = "hover:bg-slate-50/80 dark:hover:bg-neutral-800/80 transition-colors";
      tr.innerHTML = `
        <td class="px-3 py-2">${i + 1}</td>
        <td class="px-3 py-2">${escapeHtml(emp.name)}</td>
        <td class="px-3 py-2">${escapeHtml(emp.id)}</td>
        <td class="px-3 py-2">${escapeHtml(emp.phone || "-")}</td>
        <td class="px-3 py-2 text-right">
          <button data-remove-id="${escapeHtml(emp.id)}" class="remove-emp-btn inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs">❌ Remove</button>
        </td>
      `;
      body.appendChild(tr);
    });

    // attach remove handlers
    body.querySelectorAll(".remove-emp-btn").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        const id = btn.dataset.removeId;
        if (!confirm(`Remove employee ${id}?`)) return;
        try {
          await apiDelete(`/api/employees/${encodeURIComponent(id)}`);
          await loadEmployees();
          await refreshDailyStatus(); // refresh daily view
        } catch (err) {
          console.error("remove employee err:", err);
          showBanner("Failed to remove employee", `Server said: ${err.body || err.message}`, true);
        }
      });
    });

    const empCount = qs("empCount");
    if (empCount) empCount.textContent = String(employees.length);
    const dailyTotal = qs("dailyTotalCount");
    if (dailyTotal) dailyTotal.textContent = String(employees.length);
  }

  function renderAttendanceTable() {
    const body = qs("attendanceTableBody");
    if (!body) return;
    body.innerHTML = "";
    attendance.forEach((rec, i) => {
      const tr = document.createElement("tr");
      tr.className = "hover:bg-slate-50/80 dark:hover:bg-neutral-800/80 transition-colors";
      tr.innerHTML = `
        <td class="px-3 py-2">${i + 1}</td>
        <td class="px-3 py-2">${escapeHtml(rec.date)}</td>
        <td class="px-3 py-2">${escapeHtml(rec.name)}</td>
        <td class="px-3 py-2">${escapeHtml(rec.userId)}</td>
        <td class="px-3 py-2">${escapeHtml(rec.checkIn || "-")}</td>
        <td class="px-3 py-2">${escapeHtml(rec.checkOut || "-")}</td>
        <td class="px-3 py-2 whitespace-nowrap">${escapeHtml(rec.location || "-")}</td>
      `;
      body.appendChild(tr);
    });
    const attCount = qs("attCount");
    if (attCount) attCount.textContent = String(attendance.length);
    renderTodaySummary();
  }

  function renderTodaySummary() {
    const todayIso = new Date().toISOString().slice(0, 10);
    const todays = attendance.filter((r) => r.date === todayIso);
    const presentSet = new Set(todays.map((r) => r.userId));
    const totalEmp = employees.length;
    const present = presentSet.size;
    const absent = Math.max(totalEmp - present, 0);

    const presentEl = qs("dailyPresentCount");
    const absentEl = qs("dailyAbsentCount");
    const totalEl = qs("dailyTotalCount");
    if (presentEl) presentEl.textContent = String(present);
    if (absentEl) absentEl.textContent = String(absent);
    if (totalEl) totalEl.textContent = String(totalEmp);
  }

  function renderDailyStatusRows(presentSet, dateIso) {
    const body = qs("dailyStatusBody");
    if (!body) return;
    body.innerHTML = "";
    employees.forEach((emp, idx) => {
      const isPresent = presentSet.has(emp.id);
      const tr = document.createElement("tr");
      tr.className = "hover:bg-slate-50/80 dark:hover:bg-neutral-800/80 transition-colors";
      const pill = isPresent
        ? `<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] bg-emerald-500/10 text-emerald-300"><span class="inline-block w-1.5 h-1.5 rounded-full bg-current"></span>Present</span>`
        : `<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] bg-rose-500/10 text-rose-300"><span class="inline-block w-1.5 h-1.5 rounded-full bg-current"></span>Absent</span>`;
      tr.innerHTML = `
        <td class="px-3 py-2">${idx + 1}</td>
        <td class="px-3 py-2">${escapeHtml(emp.name)}</td>
        <td class="px-3 py-2">${escapeHtml(emp.id)}</td>
        <td class="px-3 py-2">${pill}</td>
      `;
      body.appendChild(tr);
    });

    // counts
    const total = employees.length;
    const present = presentSet.size;
    const absent = Math.max(total - present, 0);
    const presentEl = qs("dailyPresentCount");
    const absentEl = qs("dailyAbsentCount");
    const totalEl = qs("dailyTotalCount");
    if (presentEl) presentEl.textContent = String(present);
    if (absentEl) absentEl.textContent = String(absent);
    if (totalEl) totalEl.textContent = String(total);
  }

  /* ----------------------------
     Small helpers
  ---------------------------- */
  function escapeHtml(s) {
    if (s == null) return "";
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  /* ----------------------------
     Data loading functions
  ---------------------------- */
  async function loadEmployees() {
    try {
      const res = await apiGet("/api/employees");
      if (Array.isArray(res)) employees = res;
      else employees = res.json || [];
      renderEmployeesTable();
      return true;
    } catch (err) {
      console.error("loadEmployees failed:", err);
      showBanner(
        "Failed to load employees",
        `Request: ${API_BASE}/api/employees<br/>${err.body || err.message}`,
        true
      );
      return false;
    }
  }

  async function loadAllAttendance() {
    try {
      const res = await apiGet("/api/attendance");
      if (Array.isArray(res)) attendance = res;
      else attendance = res.json || [];
      // normalize date strings to YYYY-MM-DD (if necessary)
      attendance = attendance.map((r) => ({
        ...r,
        date: (r.date || "").slice(0, 10),
      }));
      // sort descending by date
      attendance.sort((a, b) => (a.date < b.date ? 1 : -1));
      renderAttendanceTable();
      return true;
    } catch (err) {
      console.error("loadAllAttendance failed:", err);
      showBanner(
        "Failed to load attendance",
        `Request: ${API_BASE}/api/attendance<br/>${err.body || err.message}`,
        true
      );
      return false;
    }
  }

  async function loadAttendanceByDate(dateIso) {
    try {
      const res = await apiGet(`/api/attendance/bydate/${encodeURIComponent(dateIso)}`);
      const arr = Array.isArray(res) ? res : res.json || [];
      return arr.map((r) => ({ ...r, date: (r.date || "").slice(0, 10) }));
    } catch (err) {
      console.error("loadAttendanceByDate failed:", err);
      // show banner but return null to indicate error
      showBanner(
        "Failed to load daily status from server",
        `Request: ${API_BASE}/api/attendance/bydate/${dateIso}<br/>${err.body || err.message}`,
        true
      );
      return null;
    }
  }

  /* ----------------------------
     UI actions
  ---------------------------- */
  async function refreshDailyStatus() {
    const raw = qs(DATE_INPUT_ID) ? qs(DATE_INPUT_ID).value : "";
    const iso = toISODate(raw) || new Date().toISOString().slice(0, 10);
    const data = await loadAttendanceByDate(iso);
    if (data === null) return; // error shown already
    const presentSet = new Set((data || []).map((r) => r.userId));
    renderDailyStatusRows(presentSet, iso);
  }

  async function addEmployeeFromForm() {
    const name = qs("empName") ? qs("empName").value.trim() : "";
    const id = qs("empId") ? qs("empId").value.trim() : "";
    const phone = qs("empPhone") ? qs("empPhone").value.trim() : "";
    if (!name || !id) {
      alert("Name and User ID are required.");
      return;
    }
    try {
      await apiPost("/api/employees", { id, name, phone });
      qs("empName").value = "";
      qs("empId").value = "";
      qs("empPhone").value = "";
      await loadEmployees();
      await refreshDailyStatus();
      hideBanner();
    } catch (err) {
      console.error("addEmployee failed:", err);
      showBanner(
        "Failed to add employee",
        `Request: ${API_BASE}/api/employees<br/>${err.body || err.message}`,
        true
      );
    }
  }

  async function clearAllAttendance() {
    if (!confirm("This will remove ALL attendance records. Continue?")) return;
    try {
      await apiDelete("/api/attendance");
      attendance = [];
      renderAttendanceTable();
      await refreshDailyStatus();
      alert("All attendance records cleared.");
    } catch (err) {
      console.error("clearAllAttendance failed:", err);
      showBanner(
        "Failed to clear attendance",
        `Request: ${API_BASE}/api/attendance<br/>${err.body || err.message}`,
        true
      );
    }
  }

  async function exportCSVAction() {
    try {
      // refresh attendance first (latest from server)
      const ok = await loadAllAttendance();
      if (!ok) {
        alert("Failed to load attendance for export.");
        return;
      }

      const range = qs("exportRange") ? qs("exportRange").value : "all";
      const now = new Date();
      const todayIso = now.toISOString().slice(0, 10);
      let rows = attendance.slice();
      if (range === "today") rows = rows.filter((r) => r.date === todayIso);
      if (range === "month") rows = rows.filter((r) => r.date.slice(0, 7) === todayIso.slice(0, 7));
      if (range === "year") rows = rows.filter((r) => r.date.slice(0, 4) === todayIso.slice(0, 4));

      if (!rows.length) {
        alert("No records to export for the selected range.");
        return;
      }

      const header = ["Date", "Name", "User_ID", "Check_In_Time", "Check_Out_Time", "Location"];
      const csvLines = [];
      csvLines.push(header.join(","));
      rows.forEach((r) => {
        const fields = [r.date, r.name, r.userId, r.checkIn || "", r.checkOut || "", r.location || ""];
        const escaped = fields.map((f) => {
          if (f == null) return "";
          const s = String(f);
          if (s.includes(",") || s.includes('"') || s.includes("\n")) {
            return '"' + s.replace(/"/g, '""') + '"';
          }
          return s;
        });
        csvLines.push(escaped.join(","));
      });

      const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const ts = new Date().toISOString().replace(/[:.]/g, "-");
      a.href = url;
      a.download = `attendance_${range}_${ts}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("exportCSVAction error:", err);
      showBanner("Export failed", err.body || err.message || String(err), true);
    }
  }

  /* ----------------------------
     Tabs & theme (small)
  ---------------------------- */
  function initTabsAndTheme() {
    const tabButtons = document.querySelectorAll(".tab-btn");
    const panels = {
      daily: qs("tab-daily"),
      attendance: qs("tab-attendance"),
      employees: qs("tab-employees"),
      settings: qs("tab-settings"),
    };

    function setActive(tabName) {
      tabButtons.forEach((b) => {
        const active = b.dataset.tab === tabName;
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
      Object.keys(panels).forEach((k) => {
        if (!panels[k]) return;
        panels[k].classList.toggle("hidden", k !== tabName);
      });
    }

    tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => setActive(btn.dataset.tab));
    });

    // default to daily
    setActive("daily");

    // theme toggle (if present)
    const themeToggle = qs("themeToggle");
    const themeLabel = qs("themeLabel");
    if (themeToggle) {
      themeToggle.addEventListener("click", () => {
        const root = document.documentElement;
        const isDark = root.classList.toggle("dark");
        if (themeLabel) themeLabel.textContent = isDark ? "Light mode" : "Dark mode";
        localStorage.setItem("mart_admin_theme", isDark ? "dark" : "light");
      });
      // restore saved theme
      const saved = localStorage.getItem("mart_admin_theme");
      if (saved === "dark") document.documentElement.classList.add("dark");
    }
  }

  /* ----------------------------
     Initialization
  ---------------------------- */
  async function init() {
    // find API host
    showBanner("Probing backend...", "Trying to find backend host (localhost/127.0.0.1).", false);
    const host = await probeHosts();
    if (!host) {
      showBanner(
        "No backend found",
        `Tried: ${POSSIBLE_API_HOSTS.join(", ")}. Make sure your backend is running (npm run dev) and that CORS allows this origin.`,
        true
      );
      console.error("No working API host found. Tried:", POSSIBLE_API_HOSTS);
      return;
    }
    API_BASE = host;
    console.log("Selected API_BASE:", API_BASE);
    hideBanner();

    initTabsAndTheme();

    // attach UI listeners
    if (qs("checkStatusBtn")) {
      qs("checkStatusBtn").addEventListener("click", async () => {
        await refreshDailyStatus();
      });
    }

    if (qs("addEmpBtn")) {
      qs("addEmpBtn").addEventListener("click", async () => {
        await addEmployeeFromForm();
      });
    }

    if (qs("clearHistoryBtn")) {
      qs("clearHistoryBtn").addEventListener("click", async () => {
        await clearAllAttendance();
      });
    }

    if (qs("exportBtn")) {
      qs("exportBtn").addEventListener("click", async () => {
        await exportCSVAction();
      });
    }

    // Try to load data
    const okEmp = await loadEmployees();
    const okAtt = await loadAllAttendance();

    if (!okEmp || !okAtt) {
      // banner already shown by individual loaders
      console.warn("Initial load incomplete.");
    } else {
      // default set date input to today if empty
      const dateInput = qs(DATE_INPUT_ID);
      if (dateInput && !dateInput.value) dateInput.value = new Date().toISOString().slice(0, 10);
      // show today's status automatically
      await refreshDailyStatus();
    }
  }

  // run init after DOM ready
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
