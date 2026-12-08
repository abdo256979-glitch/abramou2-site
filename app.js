const API_BASE = "https://meongoamrwzkmawyjmke.supabase.co/functions/v1/api";

const state = {
  token: localStorage.getItem("abramou2_token") || "",
  user: null,
  authMode: "login",
  reactionReady: false,
  reactionStart: 0,
  reactionTimer: null,
};

const el = (id) => document.getElementById(id);

function extractToken(data) {
  return (
    data?.token ||
    data?.session_token ||
    data?.access_token ||
    data?.session?.access_token ||
    data?.data?.token ||
    ""
  );
}

function extractUser(data) {
  return data?.user || data?.profile || data?.data?.user || null;
}

async function apiRequest(path, options = {}) {
  const cleanPath = String(path || "").replace(/^\/+/, "");
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  if (state.token) {
    headers["x-session-token"] = state.token;
    if (!headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${state.token}`;
    }
  }

  const res = await fetch(`${API_BASE}/${cleanPath}`, {
    ...options,
    headers,
  });

  const rawText = await res.text();
  let data = {};
  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = { error: rawText || "Rad ghir m-riguél mn s-server" };
  }

  if (!res.ok) {
    throw new Error(data.error || data.message || `Error ${res.status}: T-talab ma nj7ch`);
  }

  return data;
}

function getLevelInfo(points = 0) {
  if (points >= 1000) return "Niveau 5 - Ostora";
  if (points >= 500) return "Niveau 4 - Mohtarif";
  if (points >= 250) return "Niveau 3 - Motaqaddim";
  if (points >= 100) return "Niveau 2 - Hami";
  return "Niveau 1 - Mobtadi2";
}

function renderUserBar() {
  const bar = el("userBar");
  const adminTab = document.querySelector('.nav-btn[data-tab="admin"]');
  const usernameEl = el("profileUsername");
  const levelEl = el("profileLevel");
  const pointsEl = el("profilePoints");
  const streakEl = el("profileStreak");

  if (!state.user) {
    adminTab?.classList.add("hidden");
    if (bar) {
      bar.innerHTML = `<button class="btn btn-primary" id="openAuthBtn" type="button">Dkhol / T-sajjel</button>`;
      el("openAuthBtn")?.addEventListener("click", () => openAuthModal("login"));
    }
    if (usernameEl) usernameEl.textContent = "@user";
    if (levelEl) levelEl.textContent = "Niveau 1 - Mobtadi2";
    if (pointsEl) pointsEl.textContent = "0";
    if (streakEl) streakEl.textContent = "0";
    return;
  }

  if (state.user.is_admin) {
    adminTab?.classList.remove("hidden");
  } else {
    adminTab?.classList.add("hidden");
  }

  if (bar) {
    bar.innerHTML = `
      <div class="user-pill">
        <span>@${state.user.username}</span>
        <span class="pts-badge">${state.user.points || 0} PTS</span>
        <button class="btn btn-ghost" id="logoutBtn" type="button">Khrouj</button>
      </div>
    `;
    el("logoutBtn")?.addEventListener("click", () => {
      state.token = "";
      state.user = null;
      localStorage.removeItem("abramou2_token");
      renderUserBar();
    });
  }

  if (usernameEl) usernameEl.textContent = `@${state.user.username}`;
  if (levelEl) levelEl.textContent = getLevelInfo(state.user.points || 0);
  if (pointsEl) pointsEl.textContent = String(state.user.points || 0);
  if (streakEl) streakEl.textContent = String(state.user.streak || 0);
}

function openAuthModal(mode = "login") {
  state.authMode = mode;
  if (el("authTitle")) {
    el("authTitle").textContent = mode === "login" ? "Dkhol" : "Compte Jdid";
  }
  if (el("toggleAuthModeBtn")) {
    el("toggleAuthModeBtn").textContent =
      mode === "login" ? "Ma 3ndekch compte? Compte Jdid" : "3ndek compte? Dkhol";
  }
  if (el("authError")) el("authError").textContent = "";
  el("authModal")?.classList.remove("hidden");
}

function closeAuthModal() {
  el("authModal")?.classList.add("hidden");
  if (el("authError")) el("authError").textContent = "";
}

async function submitAuth(e) {
  if (e) e.preventDefault();

  const username = el("authUsername")?.value.trim() || "";
  const password = el("authPassword")?.value || "";
  const submitBtn = el("authSubmitBtn");

  if (el("authError")) el("authError").textContent = "";

  if (!username || !password) {
    if (el("authError")) el("authError").textContent = "3mmer l-username w l-password.";
    return;
  }

  try {
    if (submitBtn) submitBtn.disabled = true;
    const endpoint = state.authMode === "login" ? "login" : "register";
    const data = await apiRequest(endpoint, {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });

    const token = extractToken(data);
    const user = extractUser(data);

    if (token) {
      state.token = token;
      localStorage.setItem("abramou2_token", token);
    }

    if (user) {
      state.user = user;
    } else if (state.token) {
      await fetchCurrentUser();
    } else {
      state.user = { username, points: 0, streak: 0 };
    }

    if (el("authPassword")) el("authPassword").value = "";
    closeAuthModal();
    renderUserBar();
    await loadLeaderboard();
  } catch (err) {
    if (el("authError")) el("authError").textContent = err.message || "Wqe3 mochkil f d-dkhol.";
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

async function fetchCurrentUser() {
  if (!state.token) {
    state.user = null;
    renderUserBar();
    return;
  }

  try {
    const data = await apiRequest("me");
    const user = extractUser(data);
    if (!user) {
      throw new Error("Ma t-qderch y-t-jbad l-compte");
    }
    state.user = user;
  } catch {
    state.token = "";
    state.user = null;
    localStorage.removeItem("abramou2_token");
  }
  renderUserBar();
}

async function loadPublicData() {
  const banner = el("dailyMessageBanner") || el("daily-message-text");
  const list = el("activitiesList");

  try {
    const data = await apiRequest("site-data");
    if (banner) {
      banner.textContent =
        data.daily_message ||
        data.message ||
        "Marhba bik f l-community dyal Abramou2!";
    }
    if (list) {
      if (!data.activities || !data.activities.length) {
        list.innerHTML = `<p class="muted">Mazal ma kaynin activités mnchourin daba.</p>`;
      } else {
        list.innerHTML = data.activities
          .map(
            (a) => `
            <div class="activity-item">
              <div class="activity-meta">${a.date_label || "Jadid"}</div>
              <div><strong>${a.title}</strong></div>
              <div class="muted">${a.description || ""}</div>
            </div>
          `
          )
          .join("");
      }
    }
  } catch {
    if (banner) banner.textContent = "Marhba bik f l-community dyal Abramou2!";
    if (list) list.innerHTML = `<p class="muted">Mazal ma kaynin activités mnchourin daba.</p>`;
  }
}

async function loadLeaderboard() {
  const tbody = el("leaderboardBody");
  if (!tbody) return;

  try {
    const data = await apiRequest("leaderboard");
    const rows = data.leaderboard || data.players || [];
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="4">Mazal ma kaynin la3ibin f l-leaderboard.</td></tr>`;
      return;
    }
    tbody.innerHTML = rows
      .map(
        (p, idx) => `
        <tr>
          <td>#${idx + 1}</td>
          <td>@${p.username} ${p.is_admin ? '<span class="tag">ADMIN</span>' : ""}</td>
          <td>${p.streak || 0}d</td>
          <td><strong class="accent">${p.points || 0}</strong></td>
        </tr>
      `
      )
      .join("");
  } catch {
    tbody.innerHTML = `<tr><td colspan="4">Ma t-qderch y-t-tcharja l-leaderboard.</td></tr>`;
  }
}

async function rewardGame(game, score) {
  if (!state.user) {
    openAuthModal("login");
    throw new Error("Dkhol l compte dyalk bach tjme3 l-points.");
  }
  const data = await apiRequest("game-reward", {
    method: "POST",
    body: JSON.stringify({ game, score }),
  });
  if (extractUser(data)) {
    state.user = extractUser(data);
  } else {
    await fetchCurrentUser();
  }
  renderUserBar();
  await loadLeaderboard();
  return data.earned ?? score;
}

function getMoroccoParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Casablanca",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(
    fmt.formatToParts(date).map((p) => [p.type, p.value])
  );
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

function startLiveCountdown() {
  const update = () => {
    const ma = getMoroccoParts(new Date());
    const currentTotalSec = ma.hour * 3600 + ma.minute * 60 + ma.second;
    const targetTotalSec = 21 * 3600;
    let diffSec = targetTotalSec - currentTotalSec;
    if (diffSec < 0) {
      diffSec += 24 * 3600;
    }

    const h = String(Math.floor(diffSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, "0");
    const s = String(diffSec % 60).padStart(2, "0");

    if (el("cdHours")) el("cdHours").textContent = h;
    if (el("cdMinutes")) el("cdMinutes").textContent = m;
    if (el("cdSeconds")) el("cdSeconds").textContent = s;
  };

  update();
  setInterval(update, 1000);
}

function initTabs() {
  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.tab;
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".tab-panel").forEach((panel) => {
        panel.classList.toggle("hidden", panel.id !== `tab-${tab}`);
      });
      if (tab === "leaderboard") loadLeaderboard();
    });
  });
}

function initGames() {
  el("guessBtn")?.addEventListener("click", async () => {
    const guess = Number(el("guessInput")?.value);
    const secret = Math.floor(Math.random() * 100) + 1;
    if (!guess || guess < 1 || guess > 100) {
      if (el("guessResult")) el("guessResult").textContent = "Khtar raqm bin 1 w 100.";
      return;
    }
    if (guess === secret) {
      try {
        const earned = await rewardGame("number_guess", 100);
        if (el("guessResult")) {
          el("guessResult").textContent = `Nadi! Jebtiha lasq (${secret})! +${earned} pts.`;
        }
      } catch (e) {
        if (el("guessResult")) el("guessResult").textContent = e.message;
      }
    } else if (el("guessResult")) {
      el("guessResult").textContent = `La, raqm kan ${secret}. Jarreb marra okhra!`;
    }
  });

  const speedBtn = el("speedBtn") || el("speedStartBtn") || el("speedClickBtn");
  speedBtn?.addEventListener("click", async () => {
    if (state.reactionReady) {
      const ms = Math.round(performance.now() - state.reactionStart);
      state.reactionReady = false;
      speedBtn.classList.remove("ready");
      speedBtn.textContent = "3fes hna bach tebda";
      const pts = ms < 300 ? 40 : ms < 500 ? 25 : 15;
      try {
        const earned = await rewardGame("speed", pts);
        if (el("speedResult")) {
          el("speedResult").textContent = `Sor3a dyalk: ${ms}ms -> +${earned} pts!`;
        }
      } catch (e) {
        if (el("speedResult")) el("speedResult").textContent = e.message;
      }
      return;
    }

    if (state.reactionTimer) {
      clearTimeout(state.reactionTimer);
      state.reactionTimer = null;
      speedBtn.classList.remove("ready");
      speedBtn.textContent = "3fes hna bach tebda";
      if (el("speedResult")) {
        el("speedResult").textContent = "3festi qbel ma ywelli khdar! Jarreb tani.";
      }
      return;
    }

    speedBtn.classList.remove("ready");
    speedBtn.textContent = "Tsenna ywelli KHDAR...";
    if (el("speedResult")) el("speedResult").textContent = "Rdd l-bal melli ywelli khdar...";

    const delay = Math.floor(Math.random() * 2500) + 1200;
    state.reactionTimer = setTimeout(() => {
      state.reactionReady = true;
      state.reactionStart = performance.now();
      speedBtn.classList.add("ready");
      speedBtn.textContent = "KHDAR! 3FES DABA!";
    }, delay);
  });
}

function initBot() {
  const replyBot = (rawText) => {
    const q = rawText.trim();
    if (!q) return;
    const lower = q.toLowerCase();
    let answer = "Ana hna bach n-3awnek! Swel 3la l-live (21:00), l-points, wla l-al3ab.";

    if (lower.includes("live") || lower.includes("imta") || lower.includes("waqt")) {
      answer = "L-live dyal Abramou2 kay-bda kol nhar m3a 21:00 b waqt l-Maghrib 🇲🇦 f kick.com/abramou2.";
    } else if (lower.includes("point") || lower.includes("niveau") || lower.includes("série")) {
      answer = "Kat-jme3 l-points mn Pointage Yawmi (+25 pts) w mn l-al3ab bach t-telle3 n-niveau dyalk.";
    } else if (lower.includes("lo3ba") || lower.includes("l3ab") || lower.includes("raqm") || lower.includes("sor3a")) {
      answer = "3ndek l3ba 3ref R-Raqm (1-100) b +100 pts w L3ba dyal S-Sor3a melli ywelli l-bouton khdar.";
    }

    const box = el("botMessages") || el("bot-messages");
    if (box) {
      box.innerHTML += `
        <div class="bot-msg user">${q}</div>
        <div class="bot-msg bot">${answer}</div>
      `;
      box.scrollTop = box.scrollHeight;
    }
    const input = el("botInput") || el("bot-input");
    if (input) input.value = "";
  };

  const sendBtn = el("botSendBtn");
  const input = el("botInput") || el("bot-input");
  const form = el("bot-form");

  sendBtn?.addEventListener("click", () => replyBot(input?.value || ""));
  input?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      replyBot(input.value || "");
    }
  });
  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    replyBot(input?.value || "");
  });

  document.querySelectorAll(".bot-quick-btn, .quick-q").forEach((btn) => {
    btn.addEventListener("click", () => replyBot(btn.dataset.q || btn.textContent || ""));
  });
}

function initActions() {
  el("checkinBtn")?.addEventListener("click", async () => {
    try {
      const data = await apiRequest("checkin", { method: "POST" });
      if (extractUser(data)) {
        state.user = extractUser(data);
      } else {
        await fetchCurrentUser();
      }
      renderUserBar();
      await loadLeaderboard();
      alert(`Pointage yawmi t-sjel! +${data.reward || 25} pts`);
    } catch (err) {
      alert(err.message);
    }
  });

  el("refreshLbBtn")?.addEventListener("click", loadLeaderboard);

  el("saveDailyMsgBtn")?.addEventListener("click", async () => {
    try {
      await apiRequest("admin/settings", {
        method: "POST",
        body: JSON.stringify({ daily_message: el("adminDailyMsgInput")?.value || "" }),
      });
      await loadPublicData();
      alert("Message dyal l-youm t-beddel!");
    } catch (err) {
      alert(err.message);
    }
  });

  el("addActivityBtn")?.addEventListener("click", async () => {
    try {
      await apiRequest("admin/activities", {
        method: "POST",
        body: JSON.stringify({
          title: el("actTitleInput")?.value || "",
          date_label: el("actDateInput")?.value || "",
          description: el("actDescInput")?.value || "",
        }),
      });
      if (el("actTitleInput")) el("actTitleInput").value = "";
      if (el("actDateInput")) el("actDateInput").value = "";
      if (el("actDescInput")) el("actDescInput").value = "";
      await loadPublicData();
      alert("Activité t-nchrat!");
    } catch (err) {
      alert(err.message);
    }
  });

  el("closeAuthBtn")?.addEventListener("click", closeAuthModal);
  el("toggleAuthModeBtn")?.addEventListener("click", () =>
    openAuthModal(state.authMode === "login" ? "register" : "login")
  );
  el("authSubmitBtn")?.addEventListener("click", submitAuth);
  el("authForm")?.addEventListener("submit", submitAuth);
}

(async function boot() {
  startLiveCountdown();
  initTabs();
  initGames();
  initBot();
  initActions();
  await fetchCurrentUser();
  await Promise.all([loadPublicData(), loadLeaderboard()]);
})();
  
