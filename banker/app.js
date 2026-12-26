(() => {
  const STORAGE_KEY = "monopoly_banker_state_v1";
  const THEME_KEY = "monopoly_banker_theme";
  const BANK_ID = "bank";
  const POT_ID = "free_parking";

  const PALETTE = [
    "#EF4444",
    "#3B82F6",
    "#16A34A",
    "#EAB308",
    "#8B5CF6",
    "#EC4899",
    "#06B6D4",
    "#F97316",
  ];

  // State
  let state = loadState();
  let setupDraft = [
    { name: "Player 1" },
    { name: "Player 2" },
    { name: "Player 3" },
  ];

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const setupView = $("setup-view");
  const bankView = $("bank-view");
  const newGameBtn = $("new-game-btn");
  const themeToggle = $("theme-toggle");
  const themeLabel = $("theme-label");

  const startingCashInput = $("starting-cash");
  const goSalaryInput = $("go-salary");
  const freeParkingToggle = $("free-parking-toggle");
  const setupPlayersEl = $("setup-players");
  const addPlayerBtn = $("add-player-btn");
  const setupError = $("setup-error");
  const startGameBtn = $("start-game-btn");

  const playerGrid = $("player-grid");
  const potCard = $("pot-card");
  const potBalance = $("pot-balance");
  const potClaimSelect = $("pot-claim-select");
  const potClaimBtn = $("pot-claim-btn");

  const fromSelect = $("from-select");
  const toSelect = $("to-select");
  const amountInput = $("amount-input");
  const noteInput = $("note-input");
  const transferForm = $("transfer-form");
  const transferError = $("transfer-error");
  const swapBtn = $("swap-btn");

  const ledgerList = $("ledger-list");
  const undoBtn = $("undo-btn");

  const addLatePlayerBtn = $("add-late-player-btn");
  const lateDialog = $("late-player-dialog");
  const lateForm = $("late-player-form");
  const lateNameInput = $("late-player-name");
  const lateCancelBtn = $("late-cancel-btn");

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveState() {
    if (!state) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  }

  function applyTheme(t) {
    const mode = t === "1" ? "1" : "0";
    document.documentElement.setAttribute("data-theme", mode);
    themeLabel.textContent = mode === "0" ? "0 · Light" : "1 · Dark";
    localStorage.setItem(THEME_KEY, mode);
  }

  function fmt(n) {
    return "$" + Number(n || 0).toLocaleString();
  }

  function timeNow() {
    return new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function entityLabel(id) {
    if (id === BANK_ID) return "Bank";
    if (id === POT_ID) return "Free Parking";
    const p = state?.players.find((x) => x.id === id);
    return p ? p.name : "Unknown";
  }

  function showError(el, msg) {
    if (!msg) {
      el.classList.add("hidden");
      el.textContent = "";
      return;
    }
    el.textContent = msg;
    el.classList.remove("hidden");
  }

  function renderSetupPlayers() {
    setupPlayersEl.innerHTML = "";
    setupDraft.forEach((p, idx) => {
      const row = document.createElement("div");
      row.className = "setup-player-row";

      const swatch = document.createElement("span");
      swatch.className = "color-swatch";
      swatch.style.backgroundColor = PALETTE[idx % PALETTE.length];

      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 20;
      input.placeholder = `Player ${idx + 1}`;
      input.value = p.name;
      input.addEventListener("input", (e) => {
        setupDraft[idx].name = e.target.value;
      });

      row.append(swatch, input);

      if (setupDraft.length > 2) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "btn btn-ghost btn-sm";
        del.textContent = "×";
        del.title = "Remove player";
        del.addEventListener("click", () => {
          setupDraft.splice(idx, 1);
          renderSetupPlayers();
        });
        row.appendChild(del);
      }

      setupPlayersEl.appendChild(row);
    });

    addPlayerBtn.disabled = setupDraft.length >= 8;
  }

  function populateSelects(keepFrom, keepTo) {
    const prevFrom = keepFrom ?? fromSelect.value;
    const prevTo = keepTo ?? toSelect.value;

    const options = [{ id: BANK_ID, label: "Bank" }];
    if (state.enableFreeParking) {
      options.push({ id: POT_ID, label: "Free Parking Pot" });
    }
    state.players.forEach((p) => {
      if (!p.bankrupt) {
        options.push({ id: p.id, label: p.name });
      }
    });

    for (const sel of [fromSelect, toSelect]) {
      sel.innerHTML = "";
      options.forEach((opt) => {
        const el = document.createElement("option");
        el.value = opt.id;
        el.textContent = opt.label;
        sel.appendChild(el);
      });
    }

    if (options.some((o) => o.id === prevFrom)) {
      fromSelect.value = prevFrom;
    } else {
      fromSelect.value = BANK_ID;
    }
    if (options.some((o) => o.id === prevTo) && prevTo !== fromSelect.value) {
      toSelect.value = prevTo;
    } else {
      const firstPlayer = state.players.find((p) => !p.bankrupt);
      toSelect.value =
        fromSelect.value === BANK_ID && firstPlayer ? firstPlayer.id : BANK_ID;
    }

    // Pot claim select
    potClaimSelect.innerHTML = "";
    state.players
      .filter((p) => !p.bankrupt)
      .forEach((p) => {
        const el = document.createElement("option");
        el.value = p.id;
        el.textContent = p.name;
        potClaimSelect.appendChild(el);
      });
  }

  function executeTransfer(fromId, toId, amount, note) {
    if (!Number.isFinite(amount) || amount <= 0) {
      return "Enter a valid positive amount.";
    }
    if (fromId === toId) {
      return "Sender and receiver must be different.";
    }

    if (fromId === POT_ID) {
      if (state.pot < amount) return "Not enough in Free Parking pot.";
      state.pot -= amount;
    } else if (fromId !== BANK_ID) {
      const sender = state.players.find((p) => p.id === fromId);
      if (!sender) return "Invalid sender.";
      if (sender.balance < amount) {
        return `${sender.name} only has ${fmt(sender.balance)}.`;
      }
      sender.balance -= amount;
    }

    if (toId === POT_ID) {
      state.pot += amount;
    } else if (toId !== BANK_ID) {
      const receiver = state.players.find((p) => p.id === toId);
      if (!receiver) return "Invalid receiver.";
      receiver.balance += amount;
    }

    state.ledger.unshift({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      from: fromId,
      to: toId,
      amount,
      note: (note || "").trim(),
      time: timeNow(),
    });

    saveState();
    return null;
  }

  function undoLast() {
    const last = state?.ledger.shift();
    if (!last) return;

    if (last.from === POT_ID) {
      state.pot += last.amount;
    } else if (last.from !== BANK_ID) {
      const p = state.players.find((x) => x.id === last.from);
      if (p) p.balance += last.amount;
    }

    if (last.to === POT_ID) {
      state.pot -= last.amount;
    } else if (last.to !== BANK_ID) {
      const p = state.players.find((x) => x.id === last.to);
      if (p) p.balance -= last.amount;
    }

    saveState();
    showError(transferError, "");
    renderBank();
  }

  function renderPlayers() {
    playerGrid.innerHTML = "";
    state.players.forEach((p) => {
      const card = document.createElement("div");
      card.className = `player-card ${p.bankrupt ? "player-card-bankrupt" : ""}`;
      card.style.setProperty("--pcolor", p.color);

      const top = document.createElement("div");
      top.className = "player-card-top";

      const idWrap = document.createElement("div");
      idWrap.className = "player-id";

      const swatch = document.createElement("span");
      swatch.className = "color-swatch";
      swatch.style.backgroundColor = p.color;

      const name = document.createElement("span");
      name.className = "player-name";
      name.textContent = p.name;

      idWrap.append(swatch, name);
      if (p.bankrupt) {
        const tag = document.createElement("span");
        tag.className = "bankrupt-tag";
        tag.textContent = "Out";
        idWrap.appendChild(tag);
      }

      top.appendChild(idWrap);

      const balance = document.createElement("div");
      balance.className = "player-balance";
      balance.textContent = fmt(p.balance);

      const actions = document.createElement("div");
      actions.className = "player-actions";

      if (!p.bankrupt) {
        const goBtn = document.createElement("button");
        goBtn.type = "button";
        goBtn.className = "btn btn-primary btn-sm";
        goBtn.textContent = `+GO (${fmt(state.goSalary)})`;
        goBtn.addEventListener("click", () => {
          executeTransfer(BANK_ID, p.id, state.goSalary, "Passed GO");
          renderBank();
        });

        const payBtn = document.createElement("button");
        payBtn.type = "button";
        payBtn.className = "btn btn-ghost btn-sm";
        payBtn.textContent = "Pay";
        payBtn.addEventListener("click", () => {
          fromSelect.value = p.id;
          if (toSelect.value === p.id) toSelect.value = BANK_ID;
          amountInput.focus();
        });

        const outBtn = document.createElement("button");
        outBtn.type = "button";
        outBtn.className = "btn btn-danger btn-sm";
        outBtn.textContent = "Bankrupt";
        outBtn.title = "Mark player bankrupt";
        outBtn.addEventListener("click", () => {
          if (!confirm(`Mark ${p.name} as bankrupt?`)) return;
          p.bankrupt = true;
          saveState();
          renderBank();
        });

        actions.append(goBtn, payBtn, outBtn);
      } else {
        const restoreBtn = document.createElement("button");
        restoreBtn.type = "button";
        restoreBtn.className = "btn btn-ghost btn-sm";
        restoreBtn.textContent = "Restore";
        restoreBtn.addEventListener("click", () => {
          p.bankrupt = false;
          saveState();
          renderBank();
        });
        actions.appendChild(restoreBtn);
      }

      card.append(top, balance, actions);
      playerGrid.appendChild(card);
    });
  }

  function renderLedger() {
    undoBtn.disabled = state.ledger.length === 0;
    ledgerList.innerHTML = "";

    if (state.ledger.length === 0) {
      const empty = document.createElement("div");
      empty.className = "ledger-empty";
      empty.textContent = "No transactions yet. Use +GO or send a payment to start the ledger.";
      ledgerList.appendChild(empty);
      return;
    }

    state.ledger.forEach((tx) => {
      const item = document.createElement("div");
      item.className = "ledger-item";

      const top = document.createElement("div");
      top.className = "ledger-top";

      const route = document.createElement("span");
      route.className = "ledger-route";
      route.textContent = `${entityLabel(tx.from)} → ${entityLabel(tx.to)}`;

      const amount = document.createElement("span");
      amount.className = "ledger-amount";
      amount.textContent = fmt(tx.amount);

      top.append(route, amount);

      const meta = document.createElement("div");
      meta.className = "ledger-meta";

      const note = document.createElement("span");
      note.textContent = tx.note || "Transfer";

      const time = document.createElement("span");
      time.textContent = tx.time;

      meta.append(note, time);
      item.append(top, meta);
      ledgerList.appendChild(item);
    });
  }

  function renderBank() {
    if (!state) {
      setupView.classList.remove("hidden");
      bankView.classList.add("hidden");
      newGameBtn.classList.add("hidden");
      renderSetupPlayers();
      return;
    }

    setupView.classList.add("hidden");
    bankView.classList.remove("hidden");
    newGameBtn.classList.remove("hidden");

    renderPlayers();
    populateSelects();

    if (state.enableFreeParking) {
      potCard.classList.remove("hidden");
      potBalance.textContent = fmt(state.pot);
      potClaimBtn.disabled = state.pot <= 0 || !potClaimSelect.value;
    } else {
      potCard.classList.add("hidden");
    }

    renderLedger();
  }

  // Events
  themeToggle.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "0" ? "1" : "0";
    applyTheme(next);
  });

  addPlayerBtn.addEventListener("click", () => {
    if (setupDraft.length >= 8) return;
    setupDraft.push({ name: `Player ${setupDraft.length + 1}` });
    renderSetupPlayers();
  });

  startGameBtn.addEventListener("click", () => {
    const names = setupDraft.map((p) => p.name.trim()).filter(Boolean);
    if (names.length < 2) {
      showError(setupError, "Add at least 2 players to open the bank.");
      return;
    }
    const startingCash = Math.max(100, Number(startingCashInput.value) || 1500);
    const goSalary = Math.max(50, Number(goSalaryInput.value) || 200);

    state = {
      startingCash,
      goSalary,
      enableFreeParking: freeParkingToggle.checked,
      pot: 0,
      players: names.map((name, idx) => ({
        id: "p_" + idx + "_" + Math.random().toString(36).slice(2, 6),
        name,
        balance: startingCash,
        color: PALETTE[idx % PALETTE.length],
        bankrupt: false,
      })),
      ledger: [],
    };
    saveState();
    showError(setupError, "");
    renderBank();
  });

  newGameBtn.addEventListener("click", () => {
    if (!confirm("Reset the current bank and start a new game?")) return;
    state = null;
    saveState();
    renderBank();
  });

  swapBtn.addEventListener("click", () => {
    const prevFrom = fromSelect.value;
    fromSelect.value = toSelect.value;
    toSelect.value = prevFrom;
  });

  document.querySelectorAll(".chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      amountInput.value = chip.getAttribute("data-amount");
      amountInput.focus();
    });
  });

  transferForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const err = executeTransfer(
      fromSelect.value,
      toSelect.value,
      Number(amountInput.value),
      noteInput.value
    );
    if (err) {
      showError(transferError, err);
      return;
    }
    showError(transferError, "");
    amountInput.value = "";
    noteInput.value = "";
    renderBank();
  });

  potClaimBtn.addEventListener("click", () => {
    const winnerId = potClaimSelect.value;
    if (!winnerId || state.pot <= 0) return;
    executeTransfer(POT_ID, winnerId, state.pot, "Free Parking pot");
    renderBank();
  });

  undoBtn.addEventListener("click", undoLast);

  addLatePlayerBtn.addEventListener("click", () => {
    lateNameInput.value = "";
    lateDialog.showModal();
    lateNameInput.focus();
  });

  lateCancelBtn.addEventListener("click", () => {
    lateDialog.close();
  });

  lateForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = lateNameInput.value.trim();
    if (!name || state.players.length >= 8) {
      lateDialog.close();
      return;
    }
    state.players.push({
      id: "p_" + Date.now().toString(36),
      name,
      balance: state.startingCash,
      color: PALETTE[state.players.length % PALETTE.length],
      bankrupt: false,
    });
    saveState();
    lateDialog.close();
    renderBank();
  });

  // Init
  applyTheme(localStorage.getItem(THEME_KEY) || "0");
  renderBank();
})();
