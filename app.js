const SUPABASE_URL = "https://YOUR_PROJECT_REF.supabase.co";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY";
const API_URL = `${SUPABASE_URL}/functions/v1/api`;

let currentUser = null;
let sessionToken = localStorage.getItem("abramou2_token") || null;

// --- 1. COUNTDOWN (21:00 Maghrib) ---
function updateCountdown() {
  const now = new Date();
  const maghribNow = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Casablanca" }));
  const target = new Date(maghribNow);
  target.setHours(21, 0, 0, 0);

  const diffMs = target - maghribNow;
  const statusEl = document.getElementById("live-status-text");

  if (diffMs <= 0 && diffMs > -4 * 3600 * 1000) {
    document.getElementById("cd-hours").textContent = "00";
    document.getElementById("cd-mins").textContent = "00";
    document.getElementById("cd-secs").textContent = "00";
    statusEl.textContent = "🔴 LIVE DABA! Dkhol tferrej f Kick!";
    return;
  }

  if (diffMs <= -4 * 3600 * 1000) {
    target.setDate(target.getDate() + 1);
  }

  const remaining = Math.max(0, target - maghribNow);
  const h = Math.floor(remaining / 3600000);
  const m = Math.floor((remaining % 3600000) / 60000);
  const s = Math.floor((remaining % 60000) / 1000);

  document.getElementById("cd-hours").textContent = String(h).padStart(2, "0");
  document.getElementById("cd-mins").textContent = String(m).padStart(2, "0");
  document.getElementById("cd-secs").textContent = String(s).padStart(2, "0");
  statusEl.textContent = "⏳ L-live kaybda kol nhar m3a 21:00 (waqt l-Maghrib)";
}
setInterval(updateCountdown, 1000);
updateCountdown();

// --- 2. API HELPER ---
async function apiCall(endpoint, method = "GET", body = null) {
  const headers = {
    "Content-Type": "application/json",
    "apikey": SUPABASE_ANON_KEY,
    "Authorization": `Bearer ${SUPABASE_ANON_KEY}`
  };
  if (sessionToken) {
    headers["x-session-token"] = sessionToken;
  }

  const opts = { method, headers };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${API_URL}${endpoint}`, opts);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Wqe3 mochkil f s-server");
  }
  return data;
}

// --- 3. LOAD PUBLIC DATA ---
async function loadPublicData() {
  try {
    const data = await apiCall("/public");
    document.getElementById("daily-message-text").textContent = data.dailyMessage || "Marhba bikom f l-community dyal Abramou2!";
    renderActivities(data.activities || []);
  } catch {
    document.getElementById("daily-message-text").textContent = "Marhba bikom f l-community dyal Abramou2!";
    renderActivities([]);
  }
}

function renderActivities(list) {
  const container = document.getElementById("activities-list");
  if (!list.length) {
    container.innerHTML = `<div class="card"><p>Ma kaynin activités jdada l-youm. Rje3 men be3d!</p></div>`;
    return;
  }
  container.innerHTML = list.map(act => `
    <div class="card">
      <span class="act-date">📅 ${escapeHtml(act.date_label)}</span>
      <h3>${escapeHtml(act.title)}</h3>
      <p>${escapeHtml(act.description)}</p>
    </div>
  `).join("");
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = String(str || "");
  return div.innerHTML;
}

// --- 4. AUTH & PROFILE ---
function getLevelName(points) {
  if (points >= 1500) return "Niveau 5 - Ostorat Abramou2 👑";
  if (points >= 800) return "Niveau 4 - VIP dyal L-Live 💎";
  if (points >= 400) return "Niveau 3 - Mou7tarif ⚡";
  if (points >= 150) return "Niveau 2 - Mo7arib 🔥";
  return "Niveau 1 - Mobtadi2 🌱";
}

function renderAuthUI() {
  const authNav = document.getElementById("auth-nav");
  const userDash = document.getElementById("user-dashboard");
  const guestPrompt = document.getElementById("guest-prompt");
  const adminSec = document.getElementById("admin-section");

  if (currentUser) {
    authNav.innerHTML = `<span style="font-weight:700; color:var(--kick);">@${escapeHtml(currentUser.username)}</span>`;
    userDash.classList.remove("hidden");
    guestPrompt.classList.add("hidden");

    document.getElementById("profile-username").textContent = `@${currentUser.username}`;
    document.getElementById("profile-points").textContent = currentUser.points;
    document.getElementById("profile-streak").textContent = `${currentUser.streak} 🔥`;
    document.getElementById("profile-level").textContent = getLevelName(currentUser.points);

    if (currentUser.is_admin) {
      adminSec.classList.remove("hidden");
    } else {
      adminSec.classList.add("hidden");
    }
  } else {
    authNav.innerHTML = `<button id="open-auth-btn" class="btn btn-primary">Dkhol / T-sajjel</button>`;
    document.getElementById("open-auth-btn").addEventListener("click", () => openModal("login"));
    userDash.classList.add("hidden");
    guestPrompt.classList.remove("hidden");
    adminSec.classList.add("hidden");
  }
}

async function fetchCurrentUser() {
  if (!sessionToken) {
    currentUser = null;
    renderAuthUI();
    return;
  }
  try {
    const data = await apiCall("/me");
    currentUser = data.user;
  } catch {
    sessionToken = null;
    localStorage.removeItem("abramou2_token");
    currentUser = null;
  }
  renderAuthUI();
}

// Modal logic
let authMode = "login";
const modal = document.getElementById("auth-modal");

function openModal(mode = "login") {
  authMode = mode;
  modal.classList.remove("hidden");
  document.getElementById("auth-error").textContent = "";
  if (mode === "login") {
    document.getElementById("tab-login").classList.add("active");
    document.getElementById("tab-register").classList.remove("active");
    document.getElementById("auth-submit-btn").textContent = "Dkhol";
  } else {
    document.getElementById("tab-register").classList.add("active");
    document.getElementById("tab-login").classList.remove("active");
    document.getElementById("auth-submit-btn").textContent = "Kriyi Compte";
  }
}

document.getElementById("open-auth-btn").addEventListener("click", () => openModal("login"));
document.getElementById("guest-login-btn").addEventListener("click", () => openModal("login"));
document.getElementById("close-modal").addEventListener("click", () => modal.classList.add("hidden"));
document.getElementById("tab-login").addEventListener("click", () => openModal("login"));
document.getElementById("tab-register").addEventListener("click", () => openModal("register"));

document.getElementById("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = document.getElementById("auth-username").value.trim();
  const password = document.getElementById("auth-password").value;
  const errEl = document.getElementById("auth-error");
  errEl.textContent = "";

  try {
    const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
    const data = await apiCall(endpoint, "POST", { username, password });
    sessionToken = data.token;
    localStorage.setItem("abramou2_token", sessionToken);
    currentUser = data.user;
    modal.classList.add("hidden");
    e.target.reset();
    renderAuthUI();
  } catch (err) {
    errEl.textContent = err.message;
  }
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  try {
    await apiCall("/auth/logout", "POST");
  } catch {}
  sessionToken = null;
  localStorage.removeItem("abramou2_token");
  currentUser = null;
  renderAuthUI();
});

// --- 5. DAILY CHECK-IN ---
document.getElementById("checkin-btn").addEventListener("click", async () => {
  if (!currentUser) return openModal("login");
  try {
    const data = await apiCall("/checkin", "POST");
    currentUser = data.user;
    renderAuthUI();
    alert(data.message || "T-zadat +25 points!");
  } catch (err) {
    alert(err.message);
  }
});

// --- 6. GAMES (SERVER VERIFIED) ---
document.getElementById("guess-btn").addEventListener("click", async () => {
  if (!currentUser) return openModal("login");
  const guess = Number(document.getElementById("guess-input").value);
  const resEl = document.getElementById("guess-result");

  if (!guess || guess < 1 || guess > 100) {
    resEl.textContent = "3ti raqm bin 1 w 100!";
    return;
  }

  try {
    const data = await apiCall("/game/guess", "POST", { guess });
    resEl.textContent = data.message;
    if (data.user) {
      currentUser = data.user;
      renderAuthUI();
    }
  } catch (err) {
    resEl.textContent = err.message;
  }
});

// Speed game
let speedState = "idle";
let speedChallengeId = null;
let greenShownAt = 0;
let waitTimeout = null;

const speedBox = document.getElementById("speed-box");
const speedRes = document.getElementById("speed-result");

speedBox.addEventListener("click", async () => {
  if (!currentUser) return openModal("login");

  if (speedState === "idle") {
    speedState = "wait";
    speedBox.className = "speed-pad state-wait";
    speedBox.textContent = "Tsenna... ma t3fes 7ta ywelli KHDAR!";
    speedRes.textContent = "";

    try {
      const challenge = await apiCall("/game/speed/start", "POST");
      speedChallengeId = challenge.challengeId;
      const delay = 1500 + Math.random() * 2500;

      waitTimeout = setTimeout(() => {
        if (speedState !== "wait") return;
        speedState = "go";
        greenShownAt = performance.now();
        speedBox.className = "speed-pad state-go";
        speedBox.textContent = "3FES DABA! (KHDAR)";
      }, delay);
    } catch (err) {
      speedState = "idle";
      speedBox.className = "speed-pad state-idle";
      speedBox.textContent = "3fes hna bach tebda";
      speedRes.textContent = err.message;
    }
  } else if (speedState === "wait") {
    clearTimeout(waitTimeout);
    speedState = "idle";
    speedChallengeId = null;
    speedBox.className = "speed-pad state-idle";
    speedBox.textContent = "3fes hna bach tebda";
    speedRes.textContent = "❌ Zrebt! Tsenna 7ta ywelli khdar.";
  } else if (speedState === "go") {
    const reactionMs = Math.round(performance.now() - greenShownAt);
    speedState = "idle";
    speedBox.className = "speed-pad state-idle";
    speedBox.textContent = "3fes hna bach tebda";

    try {
      const data = await apiCall("/game/speed/claim", "POST", {
        challengeId: speedChallengeId,
        reactionMs
      });
      speedRes.textContent = data.message;
      if (data.user) {
        currentUser = data.user;
        renderAuthUI();
      }
    } catch (err) {
      speedRes.textContent = err.message;
    }
    speedChallengeId = null;
  }
});

// --- 7. ADMIN ACTIONS ---
document.getElementById("admin-msg-btn").addEventListener("click", async () => {
  const msg = document.getElementById("admin-msg-input").value.trim();
  if (!msg) return;
  try {
    await apiCall("/admin/message", "POST", { message: msg });
    document.getElementById("daily-message-text").textContent = msg;
    document.getElementById("admin-msg-input").value = "";
    alert("✅ Message dyal l-youm t-beddel!");
  } catch (err) {
    alert(err.message);
  }
});

document.getElementById("admin-act-btn").addEventListener("click", async () => {
  const title = document.getElementById("act-title").value.trim();
  const date_label = document.getElementById("act-date").value.trim();
  const description = document.getElementById("act-desc").value.trim();
  if (!title || !date_label || !description) {
    alert("3mmer ga3 l-ma3loumat!");
    return;
  }
  try {
    await apiCall("/admin/activity", "POST", { title, date_label, description });
    document.getElementById("act-title").value = "";
    document.getElementById("act-date").value = "";
    document.getElementById("act-desc").value = "";
    alert("✅ L-activité t-zadat!");
    loadPublicData();
  } catch (err) {
    alert(err.message);
  }
});

// --- 8. BOT WIDGET ---
const botWin = document.getElementById("bot-window");
document.getElementById("bot-toggle").addEventListener("click", () => botWin.classList.toggle("hidden"));
document.getElementById("bot-close").addEventListener("click", () => botWin.classList.add("hidden"));

function addBotMsg(text, sender = "bot") {
  const box = document.getElementById("bot-messages");
  const div = document.createElement("div");
  div.className = `msg ${sender}`;
  div.textContent = text;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function replyBot(q) {
  const lower = q.toLowerCase();
  if (lower.includes("live") || lower.includes("imta") || lower.includes("waqt")) {
    return "L-live dyal Abramou2 kaybda kol nhar m3a 21:00 b waqt l-Maghrib f kick.com/abramou2 🇲🇦";
  }
  if (lower.includes("point") || lower.includes("niveau")) {
    return "Tqdder tjme3 l-points b Pointage Yawmi (+25 pts) w b l-al3ab. Kol ma ktro l-points kaytla3 niveau dyalk!";
  }
  if (lower.includes("l3ab") || lower.includes("al3ab") || lower.includes("jeu")) {
    return "3endna l3bat '3ref R-Raqm' (1-100) w 'L3ba dyal S-Sor3a'. Ga3 n-nata2ij kayt-7esbou f s-server!";
  }
  return "Sowlini 3la waqt l-live, kifach tjme3 points, wla l-al3ab li kaynin f s-site!";
}

document.querySelectorAll(".quick-q").forEach(btn => {
  btn.addEventListener("click", () => {
    const q = btn.dataset.q;
    addBotMsg(q, "user");
    setTimeout(() => addBotMsg(replyBot(q), "bot"), 250);
  });
});

document.getElementById("bot-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("bot-input");
  const q = input.value.trim();
  if (!q) return;
  addBotMsg(q, "user");
  input.value = "";
  setTimeout(() => addBotMsg(replyBot(q), "bot"), 250);
});

// Init
loadPublicData();
fetchCurrentUser();
