import { initThemeAndNav } from "./theme.js";

const CURRENCIES = {
  INR: {
    symbol: "₹",
    presets: [100, 250, 500, 1000, 2500],
    defaultAmount: 500
  },
  USD: {
    symbol: "$",
    presets: [5, 10, 25, 50, 100],
    defaultAmount: 10
  }
};

const API = {
  config: "/api/config",
  supporters: "/api/supporters",
  createOrder: "/api/create-order",
  verifyPayment: "/api/verify-payment"
};

function toInrEquivalent(item) {
  return item.currency === "USD" ? item.amount * 85 : item.amount;
}

function getInitials(name) {
  const parts = String(name || "A").trim().split(/\s+/);
  return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() || "").join("") || "A";
}

function formatMoney(currency, amount) {
  const symbol = CURRENCIES[currency]?.symbol || "₹";
  return `${symbol}${Number(amount).toLocaleString("en-IN")}`;
}

function loadRazorpayCheckout() {
  if (typeof window.Razorpay === "function") {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Failed to load Razorpay Checkout script."));
    document.head.appendChild(script);
  });
}

async function fetchJson(url, options) {
  try {
    const res = await fetch(url, options);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

function renderEmptySidebar(el, text) {
  el.innerHTML = "";
  const empty = document.createElement("p");
  empty.className = "secure-note";
  empty.textContent = text;
  el.appendChild(empty);
}

function renderSidebarBoards(supporters) {
  const topListEl = document.getElementById("top-supporters-list");
  const recentListEl = document.getElementById("recent-payers-list");

  if (topListEl) {
    const topThree = [...supporters]
      .sort((a, b) => toInrEquivalent(b) - toInrEquivalent(a))
      .slice(0, 3);

    if (!topThree.length) {
      renderEmptySidebar(topListEl, "No supporters yet. Top contributors will rank here as contributions arrive.");
    } else {
      topListEl.innerHTML = "";
      topThree.forEach((item, index) => {
        const row = document.createElement("div");
        row.className = "leaderboard-row";

        const left = document.createElement("div");
        left.className = "leaderboard-left";

        const badge = document.createElement("span");
        badge.className = "rank-badge is-top";
        badge.textContent = `#${index + 1}`;

        const name = document.createElement("span");
        name.className = "leaderboard-name";
        name.textContent = item.name;

        const amount = document.createElement("span");
        amount.className = "leaderboard-meta";
        amount.textContent = formatMoney(item.currency, item.amount);

        left.append(badge, name);
        row.append(left, amount);
        topListEl.appendChild(row);
      });
    }
  }

  if (recentListEl) {
    const recentThree = [...supporters]
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 3);

    if (!recentThree.length) {
      renderEmptySidebar(recentListEl, "No recent payers yet.");
    } else {
      recentListEl.innerHTML = "";
      recentThree.forEach((item) => {
        const row = document.createElement("div");
        row.className = "leaderboard-row";

        const left = document.createElement("div");
        left.className = "leaderboard-left";

        const name = document.createElement("span");
        name.className = "leaderboard-name";
        name.textContent = item.name;

        const date = document.createElement("span");
        date.className = "leaderboard-date";
        date.textContent = item.date;

        const amount = document.createElement("span");
        amount.className = "leaderboard-meta";
        amount.textContent = formatMoney(item.currency, item.amount);

        left.append(name, date);
        row.append(left, amount);
        recentListEl.appendChild(row);
      });
    }
  }
}

async function initSupportPage() {
  initThemeAndNav();

  const currencyBtns = document.querySelectorAll("[data-currency]");
  const amountGrid = document.getElementById("amount-grid");
  const customInput = document.getElementById("custom-amount");
  const currencyPrefix = document.getElementById("currency-prefix");
  const submitBtn = document.getElementById("support-submit");
  const noteCheckbox = document.getElementById("include-note");
  const noteWrap = document.getElementById("note-wrap");
  const form = document.getElementById("support-form");
  const statusEl = document.getElementById("support-status");
  const supportersGrid = document.getElementById("supporters-grid");
  const supportersCount = document.getElementById("supporters-count");
  const tabButtons = document.querySelectorAll("[data-supporter-tab]");

  if (!amountGrid || !form || !supportersGrid) return;

  let activeCurrency = "INR";
  let selectedAmount = CURRENCIES.INR.defaultAmount;
  let activeTab = "recent";
  let supporters = [];
  let runtimeConfig = { razorpayKeyId: "" };

  function updateSubmitLabel() {
    if (!submitBtn) return;
    const validAmount = Number.isFinite(selectedAmount) && selectedAmount > 0 ? selectedAmount : 0;
    submitBtn.textContent = validAmount > 0
      ? `Support ${formatMoney(activeCurrency, validAmount)}`
      : "Enter a valid amount";
  }

  function renderAmountPresets() {
    const cfg = CURRENCIES[activeCurrency];
    if (currencyPrefix) currencyPrefix.textContent = cfg.symbol;

    amountGrid.innerHTML = "";
    cfg.presets.forEach((value) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "amount-btn" + (value === selectedAmount ? " is-active" : "");
      btn.textContent = formatMoney(activeCurrency, value);
      btn.addEventListener("click", () => {
        selectedAmount = value;
        if (customInput) customInput.value = "";
        renderAmountPresets();
        updateSubmitLabel();
      });
      amountGrid.appendChild(btn);
    });
  }

  function renderSupporters() {
    renderSidebarBoards(supporters);

    let list = [...supporters];
    if (activeTab === "top") {
      list.sort((a, b) => toInrEquivalent(b) - toInrEquivalent(a));
    } else if (activeTab === "notes") {
      list = list
        .filter((item) => item.note && item.note.trim().length > 0)
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    } else {
      list.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    }

    if (supportersCount) {
      if (activeTab === "notes") {
        supportersCount.textContent = `${list.length} Notes`;
      } else if (activeTab === "top") {
        supportersCount.textContent = `Top ${list.length}`;
      } else {
        supportersCount.textContent = `${list.length} Supporters`;
      }
    }

    supportersGrid.innerHTML = "";
    if (!list.length) {
      const empty = document.createElement("div");
      empty.className = "supporters-empty";
      empty.textContent = activeTab === "notes"
        ? "No public supporter notes yet."
        : "No contributions recorded yet. Verified supporters and optional public notes appear here after checkout.";
      supportersGrid.appendChild(empty);
      return;
    }

    list.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "supporter-card";

      const top = document.createElement("div");
      top.className = "supporter-top";

      const identity = document.createElement("div");
      identity.className = "supporter-identity";

      const avatar = document.createElement("div");
      avatar.className = "supporter-avatar";
      avatar.textContent = activeTab === "top" ? `#${index + 1}` : getInitials(item.name);

      const info = document.createElement("div");
      const nameEl = document.createElement("h3");
      nameEl.className = "supporter-name";
      nameEl.textContent = item.name;
      info.appendChild(nameEl);

      if (item.github) {
        const cleanHandle = item.github.replace(/^@+/, "").replace(/[^a-zA-Z0-9-]/g, "");
        if (cleanHandle) {
          const handleLink = document.createElement("a");
          handleLink.className = "supporter-handle";
          handleLink.href = `https://github.com/${cleanHandle}`;
          handleLink.target = "_blank";
          handleLink.rel = "noopener noreferrer";
          handleLink.textContent = `@${cleanHandle}`;
          info.appendChild(handleLink);
        }
      }

      identity.append(avatar, info);

      const meta = document.createElement("div");
      meta.className = "supporter-meta";

      const amountEl = document.createElement("span");
      amountEl.className = "supporter-amount";
      amountEl.textContent = formatMoney(item.currency, item.amount);

      const dateEl = document.createElement("span");
      dateEl.className = "supporter-date";
      dateEl.textContent = item.date;

      meta.append(amountEl, dateEl);
      top.append(identity, meta);
      card.appendChild(top);

      if (item.note) {
        const noteEl = document.createElement("p");
        noteEl.className = "supporter-note";
        noteEl.textContent = item.note;
        card.appendChild(noteEl);
      }

      supportersGrid.appendChild(card);
    });
  }

  async function refreshSupporters() {
    const data = await fetchJson(API.supporters, { headers: { Accept: "application/json" } });
    if (Array.isArray(data)) {
      supporters = data;
      renderSupporters();
    }
  }

  currencyBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.currency;
      if (!CURRENCIES[next]) return;
      activeCurrency = next;
      selectedAmount = CURRENCIES[next].defaultAmount;
      if (customInput) customInput.value = "";
      currencyBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      renderAmountPresets();
      updateSubmitLabel();
    });
  });

  if (customInput) {
    customInput.addEventListener("input", () => {
      const parsed = Number(customInput.value);
      if (parsed > 0) {
        selectedAmount = Math.floor(parsed);
        amountGrid.querySelectorAll(".amount-btn").forEach((b) => b.classList.remove("is-active"));
      } else {
        selectedAmount = 0;
      }
      updateSubmitLabel();
    });
  }

  if (noteCheckbox && noteWrap) {
    noteCheckbox.addEventListener("change", () => {
      noteWrap.classList.toggle("is-visible", noteCheckbox.checked);
    });
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeTab = btn.dataset.supporterTab || "recent";
      tabButtons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderSupporters();
    });
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const name = String(data.get("supporterName") || "").trim();
    const email = String(data.get("supporterEmail") || "").trim();
    const github = String(data.get("supporterGithub") || "").trim();
    const note = noteCheckbox?.checked ? String(data.get("supporterNote") || "").trim() : "";

    if (!name) {
      statusEl.textContent = "Please enter your name before continuing.";
      return;
    }

    if (!Number.isFinite(selectedAmount) || selectedAmount < 1) {
      statusEl.textContent = "Please choose or enter an amount of at least 1.";
      return;
    }

    if (!runtimeConfig.razorpayKeyId) {
      statusEl.textContent = "Online checkout is temporarily offline while payment verification is being finalized. Please email aniwingsofficialdeveloper@gmail.com for assistance.";
      return;
    }

    try {
      statusEl.textContent = "Creating Razorpay order...";
      const [orderRes] = await Promise.all([
        fetch(API.createOrder, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount: selectedAmount,
            currency: activeCurrency,
            name,
            github,
            note
          })
        }),
        loadRazorpayCheckout()
      ]);

      if (!orderRes.ok) {
        const errBody = await orderRes.json().catch(() => ({}));
        throw new Error(errBody.error || "Unable to create Razorpay order.");
      }

      const order = await orderRes.json();

      const rzp = new window.Razorpay({
        key: order.keyId || runtimeConfig.razorpayKeyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: "Aesir",
        description: "Open-source & project support",
        prefill: { name, email },
        notes: { supporter_name: name, github, note },
        handler: async (response) => {
          statusEl.textContent = "Verifying payment...";
          const verifyRes = await fetch(API.verifyPayment, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              name,
              github,
              note
            })
          });

          if (!verifyRes.ok) {
            statusEl.textContent = "Payment received, awaiting webhook confirmation.";
          } else {
            statusEl.textContent = `Thank you, ${name}. Your contribution has been recorded.`;
          }

          form.reset();
          if (noteWrap) noteWrap.classList.remove("is-visible");
          selectedAmount = CURRENCIES[activeCurrency].defaultAmount;
          renderAmountPresets();
          updateSubmitLabel();
          await refreshSupporters();
        }
      });

      rzp.open();
      statusEl.textContent = "";
    } catch (err) {
      statusEl.textContent = err instanceof Error ? err.message : "Unable to start Razorpay Checkout.";
    }
  });

  renderAmountPresets();
  updateSubmitLabel();
  renderSupporters();

  const [cfg] = await Promise.all([
    fetchJson(API.config, { headers: { Accept: "application/json" } }),
    refreshSupporters()
  ]);

  if (cfg && typeof cfg === "object") {
    runtimeConfig = {
      razorpayKeyId: cfg.razorpayKeyId || ""
    };
  }
}

initSupportPage();
