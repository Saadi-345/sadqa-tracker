// Supabase project settings
const SUPABASE_URL = "https://esneqfuxgnfzgtsuxztb.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_T7au1kraVwJLKqB-o4tlQQ_yXNqv-fN";
const RATE = 0.05;

const $ = (id) => document.getElementById(id);
const configured = SUPABASE_URL.startsWith("https://") &&
  !SUPABASE_URL.includes("YOUR_") && !SUPABASE_ANON_KEY.includes("YOUR_");

let supabaseClient = null;
let user = null;
let entries = [];

if (configured && window.supabase) {
  supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

function money(n) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency", currency: "PKR", maximumFractionDigits: 2
  }).format(Number(n || 0));
}

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2300);
}

function setStatus(msg, offline = false) {
  $("syncStatus").textContent = "● " + msg;
  $("syncStatus").classList.toggle("offline", offline);
}

function showAuth() {
  $("authView").classList.remove("hidden");
  $("dashboard").classList.add("hidden");
  $("logoutBtn").classList.add("hidden");
}

function showDashboard() {
  $("authView").classList.add("hidden");
  $("dashboard").classList.remove("hidden");
  $("logoutBtn").classList.remove("hidden");
  showPage("overview");
}

function showPage(page) {
  document.querySelectorAll(".app-page").forEach(section => {
    section.classList.toggle("hidden", section.dataset.page !== page);
  });
  document.querySelectorAll(".page-nav").forEach(link => {
    if (link.classList.contains("nav-link")) {
      link.classList.toggle("active", link.dataset.page === page);
    }
    link.setAttribute("aria-current", link.dataset.page === page ? "page" : "false");
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (page === "history") renderFullHistory();
}

document.querySelectorAll(".page-nav").forEach(link => {
  link.addEventListener("click", event => {
    event.preventDefault();
    showPage(link.dataset.page);
  });
});

function totals() {
  const income = entries.filter(x => x.kind === "income")
    .reduce((s, x) => s + Number(x.amount), 0);
  const allocated = income * RATE;
  const paid = entries.filter(x => x.kind === "sadqa")
    .reduce((s, x) => s + Number(x.amount), 0);
  return { income, allocated, paid, remaining: allocated - paid };
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function sortedEntries(items) {
  return items.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

function entryMarkup(x) {
  const isIn = x.kind === "income";
  const date = new Date(x.created_at).toLocaleString("en-PK", {
    day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit"
  });
  return `<div class="history-item">
    <div class="history-symbol ${isIn ? "in" : "out"}">${isIn ? "＋" : "♡"}</div>
    <div class="history-detail">
      <strong>${isIn ? "Income added" : "Sadqa given"}</strong>
      <small>${escapeHtml(x.note || (isIn ? "Income" : "Sadqa"))} · ${date}${isIn ? " · 5% = " + money(Number(x.amount) * RATE) : ""}</small>
    </div>
    <div class="history-amount ${isIn ? "in" : "out"}">${isIn ? "+" : "−"}${money(x.amount)}</div>
    <button class="delete-entry" data-id="${escapeHtml(x.id)}" aria-label="Delete entry" title="Delete">×</button>
  </div>`;
}

function renderList(container, items) {
  if (!items.length) {
    container.innerHTML = '<div class="empty-state">No entries found.</div>';
    return;
  }
  container.innerHTML = items.map(entryMarkup).join("");
  container.querySelectorAll(".delete-entry").forEach(button => {
    button.addEventListener("click", () => deleteEntry(button.dataset.id));
  });
}

function render() {
  const t = totals();
  $("totalIncome").textContent = money(t.income);
  $("totalAllocated").textContent = money(t.allocated);
  $("totalPaid").textContent = money(t.paid);
  $("remaining").textContent = money(t.remaining);

  const pct = t.allocated > 0
    ? Math.min(100, Math.max(0, t.paid / t.allocated * 100)) : 0;
  $("progressLabel").textContent = `${pct.toFixed(1)}% completed`;
  $("progressBar").style.width = pct + "%";
  $("paidLabel").textContent = money(t.paid) + " given";
  $("targetLabel").textContent = money(t.allocated) + " target";
  $("entryCount").textContent = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;

  renderList($("historyList"), sortedEntries(entries).slice(0, 5));
  renderFullHistory();
}

function dateKey(value) {
  const d = new Date(value);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function renderFullHistory() {
  const container = $("fullHistoryList");
  if (!container) return;

  const query = ($("historySearch")?.value || "").trim().toLowerCase();
  const type = $("historyType")?.value || "all";
  const from = $("historyFrom")?.value || "";
  const to = $("historyTo")?.value || "";

  const filtered = sortedEntries(entries).filter(entry => {
    const note = String(entry.note || "").toLowerCase();
    const matchesSearch = !query || note.includes(query) ||
      (entry.kind === "income" ? "income" : "sadqa").includes(query);
    const matchesType = type === "all" || entry.kind === type;
    const day = dateKey(entry.created_at);
    const matchesFrom = !from || day >= from;
    const matchesTo = !to || day <= to;
    return matchesSearch && matchesType && matchesFrom && matchesTo;
  });

  $("fullEntryCount").textContent =
    `${filtered.length} ${filtered.length === 1 ? "entry" : "entries"}`;
  $("historyResultLabel").textContent =
    `Showing ${filtered.length} of ${entries.length} total entries.`;
  renderList(container, filtered);
}

["historySearch", "historyType", "historyFrom", "historyTo"].forEach(id => {
  $(id).addEventListener("input", renderFullHistory);
  $(id).addEventListener("change", renderFullHistory);
});

async function loadEntries() {
  const { data, error } = await supabaseClient
    .from("sadqa_entries").select("*").order("created_at", { ascending: false });

  if (error) {
    setStatus("Sync error — " + error.message, true);
    return;
  }

  entries = data || [];
  render();
  setStatus("Synced online");

  supabaseClient.channel("sadqa-live-" + user.id)
    .on("postgres_changes", {
      event: "*", schema: "public", table: "sadqa_entries",
      filter: "user_id=eq." + user.id
    }, () => loadEntries())
    .subscribe();
}

async function addEntry(kind, amount, note) {
  if (!supabaseClient || !user) {
    toast("Please sign in first.");
    return false;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    toast("Enter a valid amount.");
    return false;
  }
  if (kind === "sadqa" && amount > totals().remaining + 0.00001) {
    toast("This is more than your remaining Sadqa target.");
    return false;
  }

  const { data, error } = await supabaseClient.from("sadqa_entries")
    .insert({ user_id: user.id, kind, amount, note: note.trim() || null })
    .select().single();

  if (error) {
    toast("Could not save: " + error.message);
    return false;
  }

  entries.unshift(data);
  render();
  toast(kind === "income" ? "Income added. 5% Sadqa calculated." : "Sadqa payment recorded.");
  setStatus("Synced online");
  return true;
}

async function deleteEntry(id) {
  if (!confirm("Delete this entry? Your totals will be recalculated.")) return;

  const { error } = await supabaseClient.from("sadqa_entries")
    .delete().eq("id", id);

  if (error) {
    toast("Could not delete: " + error.message);
    return;
  }
  entries = entries.filter(x => String(x.id) !== String(id));
  render();
  toast("Entry deleted and totals updated.");
}

async function auth(action) {
  const email = $("email").value.trim();
  const password = $("password").value;
  $("authMessage").textContent = "";

  if (!email || password.length < 6) {
    $("authMessage").textContent = "Enter an email and a password of at least 6 characters.";
    return;
  }

  const result = action === "signup"
    ? await supabaseClient.auth.signUp({ email, password })
    : await supabaseClient.auth.signInWithPassword({ email, password });

  if (result.error) {
    $("authMessage").textContent = result.error.message;
    return;
  }
  if (action === "signup" && !result.data.session) {
    $("authMessage").textContent = "Account created. Check your email to confirm, then sign in.";
    return;
  }

  user = result.data.user;
  showDashboard();
  await loadEntries();
}

$("incomeAmount").addEventListener("input", () => {
  $("incomePreview").innerHTML =
    `Sadqa added: <b>${money(Number($("incomeAmount").value || 0) * RATE)}</b>`;
});

$("incomeForm").addEventListener("submit", async e => {
  e.preventDefault();
  const saved = await addEntry("income", Number($("incomeAmount").value), $("incomeNote").value);
  if (saved) {
    $("incomeForm").reset();
    $("incomePreview").innerHTML = "Sadqa added: <b>Rs 0</b>";
  }
});

$("sadqaForm").addEventListener("submit", async e => {
  e.preventDefault();
  const saved = await addEntry("sadqa", Number($("sadqaAmount").value), $("sadqaNote").value);
  if (saved) $("sadqaForm").reset();
});

$("signInBtn").addEventListener("click", () => auth("signin"));
$("signUpBtn").addEventListener("click", () => auth("signup"));

$("logoutBtn").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  user = null;
  entries = [];
  showAuth();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

if (!configured || !supabaseClient) {
  $("setupNotice").classList.remove("hidden");
  $("authMessage").textContent = "App setup is not complete yet. Check your Supabase settings.";
  $("signInBtn").disabled = true;
  $("signUpBtn").disabled = true;
} else {
  supabaseClient.auth.getSession().then(async ({ data }) => {
    if (data.session) {
      user = data.session.user;
      showDashboard();
      await loadEntries();
    } else {
      showAuth();
    }
  });
}
