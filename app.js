(function () {
const { CentsDatabase } = window;
const {
  addDays, addMonths, createId, escapeHTML, formatDate, inDateRange, localDateString,
  monthKey, monthLabel, money, parseLocalDate, periodLabel, startOfWeek,
} = window.CentsHelpers;

const db = new CentsDatabase();
const view = document.querySelector("#view");
const overlayRoot = document.querySelector("#overlay-root");
const toast = document.querySelector("#toast");
const state = {
  tab: "home",
  dashboardMode: "month",
  dashboardDate: new Date(),
  manageType: "accounts",
  dark: false,
  data: { accounts: [], incomeTypes: [], expenseTypes: [], incomes: [], expenses: [] },
  toastTimer: null,
};

const icons = {
  home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  income: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18m-7-7 7 7 7-7M5 4h14"/></svg>',
  expenses: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V3m-7 7 7-7 7 7M5 20h14"/></svg>',
  expense: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21V3m-7 7 7-7 7 7M5 20h14"/></svg>',
  dashboard: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18M8 15l4-4 3 3 6-7"/></svg>',
  moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  left: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12"/></svg>',
  trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5 4 4M4 20l4-.8L19 8a2.8 2.8 0 0 0-4-4L4 15z"/></svg>',
};

function setIcons() {
  for (const button of document.querySelectorAll(".tab-button")) {
    const key = button.dataset.tab;
    const label = key === "expenses" ? "Expenses" : key[0].toUpperCase() + key.slice(1);
    button.innerHTML = `${icons[key]}<span>${label}</span>`;
  }
  document.querySelector(".fab").innerHTML = icons.plus;
}

function getNames() {
  return {
    accounts: new Map(state.data.accounts.map((item) => [item.id, item.name])),
    incomeTypes: new Map(state.data.incomeTypes.map((item) => [item.id, item.name])),
    expenseTypes: new Map(state.data.expenseTypes.map((item) => [item.id, item.name])),
  };
}

function sum(items) {
  return items.reduce((total, item) => total + Number(item.amount), 0);
}

function transactionItems() {
  const names = getNames();
  const incomes = state.data.incomes.map((item) => ({
    ...item, kind: "income", typeName: names.incomeTypes.get(item.typeId) || "Unknown type",
    accountName: names.accounts.get(item.accountId) || "Unknown account",
  }));
  const expenses = state.data.expenses.map((item) => ({
    ...item, kind: "expense", typeName: names.expenseTypes.get(item.typeId) || "Unknown type",
    accountName: names.accounts.get(item.accountId) || "Unknown account",
  }));
  return [...incomes, ...expenses].sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)));
}

function currentBalance() {
  return sum(state.data.accounts.map((account) => ({ amount: account.openingBalance })))
    + sum(state.data.incomes) - sum(state.data.expenses);
}

function escapeAttr(value) {
  return escapeHTML(value);
}

function transactionRow(item) {
  const prefix = item.kind === "income" ? "+" : "−";
  return `<button class="transaction-row" type="button" data-action="edit-transaction" data-kind="${item.kind}" data-id="${escapeAttr(item.id)}">
    <span class="transaction-icon ${item.kind}">${icons[item.kind]}</span>
    <span class="transaction-info">
      <strong>${escapeHTML(item.description)}</strong>
      <span>${escapeHTML(item.typeName)} · ${escapeHTML(item.accountName)}</span>
      <span>${escapeHTML(formatDate(item.date))}</span>
    </span>
    <strong class="transaction-amount ${item.kind}">${prefix}${money(item.amount)}</strong>
  </button>`;
}

function pageHeading(eyebrow, title, subtitle = "") {
  return `<div class="page-heading"><p class="eyebrow">${eyebrow}</p><h1>${title}</h1>${subtitle ? `<p class="muted">${subtitle}</p>` : ""}</div>`;
}

function renderHome() {
  const today = new Date();
  const currentMonth = localDateString(new Date(today.getFullYear(), today.getMonth(), 1)).slice(0, 7);
  const monthIncomes = state.data.incomes.filter((item) => monthKey(item.date) === currentMonth);
  const monthExpenses = state.data.expenses.filter((item) => monthKey(item.date) === currentMonth);
  const recent = transactionItems().slice(0, 10);
  return `<div class="home-layout">
    ${pageHeading("YOUR MONEY, AT A GLANCE", "Good to see you", "Here’s how your money is doing.")}
    <section class="balance-card">
      <div class="balance-top"><span>Total balance</span><span class="balance-orb" aria-hidden="true">↗</span></div>
      <strong class="balance-value">${money(currentBalance())}</strong>
      <span class="balance-caption">Across ${state.data.accounts.length} ${state.data.accounts.length === 1 ? "account" : "accounts"}</span>
      <div class="balance-monthly">
        <div><span class="metric-dot income-dot"></span><span>This month in</span><strong>${money(sum(monthIncomes))}</strong></div>
        <div><span class="metric-dot expense-dot"></span><span>This month out</span><strong>${money(sum(monthExpenses))}</strong></div>
      </div>
    </section>
    <section class="section-block">
      <div class="section-title"><div><p class="eyebrow">YOUR ACTIVITY</p><h2>Recent transactions</h2></div><button class="text-button" data-action="go-transactions" type="button">See all</button></div>
      ${recent.length ? `<div class="transaction-list">${recent.map(transactionRow).join("")}</div>` : emptyState("A fresh start", "Your transactions will show up here. Add your first one when you’re ready.")}
    </section>
    </div>`;
}

function renderLedger(kind) {
  const isIncome = kind === "income";
  const store = isIncome ? state.data.incomes : state.data.expenses;
  const typeMap = new Map((isIncome ? state.data.incomeTypes : state.data.expenseTypes).map((item) => [item.id, item.name]));
  const accountMap = new Map(state.data.accounts.map((item) => [item.id, item.name]));
  const grouped = new Map();
  for (const item of [...store].sort((a, b) => b.date.localeCompare(a.date) || String(b.id).localeCompare(String(a.id)))) {
    const key = monthKey(item.date);
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push({
      ...item, kind, typeName: typeMap.get(item.typeId) || "Unknown type",
      accountName: accountMap.get(item.accountId) || "Unknown account",
    });
  }
  const sections = [...grouped.entries()].map(([month, items]) => `<section class="ledger-month">
    <div class="month-heading"><h2>${escapeHTML(monthLabel(month))}</h2><strong>${money(sum(items))}</strong></div>
    <div class="transaction-list">${items.map(transactionRow).join("")}</div>
  </section>`).join("");
  return `${pageHeading(isIncome ? "MONEY IN" : "MONEY OUT", isIncome ? "Income" : "Expenses", isIncome ? "Every little bit adds up." : "Keep an eye on where it goes.")}
    ${sections || emptyState(isIncome ? "No income yet" : "No expenses yet", "Tap the + button to add your first transaction.")}`;
}

function emptyState(title, description) {
  return `<div class="empty-state"><span class="empty-illustration" aria-hidden="true">✳</span><strong>${title}</strong><p>${description}</p></div>`;
}

function periodBounds() {
  if (state.dashboardMode === "month") {
    return {
      start: new Date(state.dashboardDate.getFullYear(), state.dashboardDate.getMonth(), 1),
      end: new Date(state.dashboardDate.getFullYear(), state.dashboardDate.getMonth() + 1, 0),
    };
  }
  const start = startOfWeek(state.dashboardDate);
  return { start, end: addDays(start, 6) };
}

function percent(value, total) {
  return total > 0 ? Math.round(value / total * 100) : 0;
}

function renderTypeBreakdown(title, items, allTypes, colorClass) {
  const typeTotals = new Map(allTypes.map((item) => [item.id, 0]));
  for (const item of items) typeTotals.set(item.typeId, (typeTotals.get(item.typeId) || 0) + Number(item.amount));
  const total = sum(items);
  const sorted = allTypes.map((item) => ({ ...item, amount: typeTotals.get(item.id) || 0 }))
    .filter((item) => item.amount > 0).sort((a, b) => b.amount - a.amount);
  if (!sorted.length) return `<div class="breakdown-card"><h3>${title}</h3>${emptyState("Nothing to break down", "No activity in this period.")}</div>`;
  return `<div class="breakdown-card"><h3>${title}</h3>
    ${sorted.map((item) => `<div class="breakdown-item">
      <div class="breakdown-label"><span>${escapeHTML(item.name)}</span><strong>${money(item.amount)}</strong></div>
      <div class="bar-track"><span class="${colorClass}" style="width:${percent(item.amount, total)}%"></span></div>
      <span class="breakdown-percent">${percent(item.amount, total)}% of total</span>
    </div>`).join("")}
  </div>`;
}

function trendSeries() {
  const units = [];
  if (state.dashboardMode === "month") {
    for (let offset = -5; offset <= 0; offset++) {
      const date = addMonths(state.dashboardDate, offset);
      const start = new Date(date.getFullYear(), date.getMonth(), 1);
      const end = new Date(date.getFullYear(), date.getMonth() + 1, 0);
      units.push({ label: date.toLocaleDateString(undefined, { month: "short" }), start, end });
    }
  } else {
    const selectedWeek = startOfWeek(state.dashboardDate);
    for (let offset = -5; offset <= 0; offset++) {
      const start = addDays(selectedWeek, offset * 7);
      units.push({ label: start.toLocaleDateString(undefined, { month: "short", day: "numeric" }), start, end: addDays(start, 6) });
    }
  }
  return units.map((unit) => ({
    ...unit,
    income: sum(state.data.incomes.filter((item) => inDateRange(item.date, unit.start, unit.end))),
    expenses: sum(state.data.expenses.filter((item) => inDateRange(item.date, unit.start, unit.end))),
  }));
}

function renderTrend() {
  const series = trendSeries();
  const max = Math.max(1, ...series.flatMap((item) => [item.income, item.expenses]));
  return `<section class="trend-card">
    <div class="section-title"><div><p class="eyebrow">OVER TIME</p><h2>Income & expenses</h2></div>
      <div class="chart-legend"><span><i class="income-dot"></i>In</span><span><i class="expense-dot"></i>Out</span></div>
    </div>
    <div class="trend-chart">${series.map((item) => `<div class="trend-column" aria-label="${escapeAttr(item.label)}: income ${money(item.income)}, expenses ${money(item.expenses)}">
      <div class="trend-bars"><span class="trend-bar income-bar" style="height:${Math.max(item.income ? 4 : 0, item.income / max * 100)}%"></span><span class="trend-bar expense-bar" style="height:${Math.max(item.expenses ? 4 : 0, item.expenses / max * 100)}%"></span></div>
      <span class="trend-label">${escapeHTML(item.label)}</span>
    </div>`).join("")}</div>
  </section>`;
}

function renderAccounts() {
  if (!state.data.accounts.length) return emptyState("No accounts", "Add an account to start tracking a balance.");
  const balances = new Map(state.data.accounts.map((account) => [account.id, Number(account.openingBalance || 0)]));
  for (const item of state.data.incomes) balances.set(item.accountId, (balances.get(item.accountId) || 0) + Number(item.amount));
  for (const item of state.data.expenses) balances.set(item.accountId, (balances.get(item.accountId) || 0) - Number(item.amount));
  return `<div class="account-balances">${state.data.accounts.map((item) => `<div class="account-balance"><span class="account-avatar">${escapeHTML(item.name.slice(0, 1).toUpperCase())}</span><strong>${escapeHTML(item.name)}</strong><span>${money(balances.get(item.id) || 0)}</span></div>`).join("")}</div>`;
}

const manageCollections = {
  accounts: { store: "accounts", label: "Accounts" },
  incomeTypes: { store: "incomeTypes", label: "Income types" },
  expenseTypes: { store: "expenseTypes", label: "Expense types" },
};

function renderManage() {
  const collection = manageCollections[state.manageType];
  const data = state.data[collection.store];
  return `<section class="manage-section">
    <div class="section-title"><div><p class="eyebrow">YOUR SETUP</p><h2>Manage</h2></div></div>
    <div class="segmented manage-tabs">
      ${Object.entries(manageCollections).map(([key, item]) => `<button type="button" data-action="manage-tab" data-value="${key}" class="${state.manageType === key ? "selected" : ""}">${item.label}</button>`).join("")}
    </div>
    <div class="manage-list">
      ${data.length ? data.map((item) => `<div class="manage-row">
        <span class="manage-name">${escapeHTML(item.name)}</span>
        ${state.manageType === "accounts" ? `<span class="manage-balance">Opening ${money(item.openingBalance || 0)}</span>` : ""}
        <button class="small-icon-button" data-action="edit-managed" data-store="${collection.store}" data-id="${escapeAttr(item.id)}" type="button" aria-label="Rename ${escapeAttr(item.name)}">${icons.edit}</button>
        <button class="small-icon-button danger-icon" data-action="delete-managed" data-store="${collection.store}" data-id="${escapeAttr(item.id)}" type="button" aria-label="Delete ${escapeAttr(item.name)}">${icons.trash}</button>
      </div>`).join("") : emptyState(`No ${collection.label.toLowerCase()}`, "Add one to get started.")}
    </div>
    <button class="secondary-button add-managed" data-action="add-managed" data-store="${collection.store}" type="button">${icons.plus}<span>Add ${state.manageType === "accounts" ? "account" : "type"}</span></button>
  </section>`;
}

function renderDashboard() {
  const { start, end } = periodBounds();
  const incomes = state.data.incomes.filter((item) => inDateRange(item.date, start, end));
  const expenses = state.data.expenses.filter((item) => inDateRange(item.date, start, end));
  const incomeTotal = sum(incomes);
  const expenseTotal = sum(expenses);
  const previous = state.dashboardMode === "month" ? "Previous month" : "Previous week";
  const next = state.dashboardMode === "month" ? "Next month" : "Next week";
  return `<div class="dashboard-layout">
    ${pageHeading("YOUR MONEY, YOUR VIEW", "Dashboard", "A closer look at your cash flow.")}
    <div class="period-control">
      <div class="segmented"><button data-action="period-mode" data-value="month" class="${state.dashboardMode === "month" ? "selected" : ""}" type="button">Month</button><button data-action="period-mode" data-value="week" class="${state.dashboardMode === "week" ? "selected" : ""}" type="button">Week</button></div>
      <div class="period-navigate"><button class="small-icon-button" data-action="period-shift" data-direction="-1" type="button" aria-label="${previous}">${icons.left}</button><strong>${escapeHTML(periodLabel(state.dashboardDate, state.dashboardMode))}</strong><button class="small-icon-button" data-action="period-shift" data-direction="1" type="button" aria-label="${next}">${icons.right}</button></div>
    </div>
    <section class="period-summary">
      <div><span>Income</span><strong class="income-text">${money(incomeTotal)}</strong></div>
      <div><span>Expenses</span><strong class="expense-text">${money(expenseTotal)}</strong></div>
      <div><span>Net</span><strong class="${incomeTotal >= expenseTotal ? "income-text" : "expense-text"}">${money(incomeTotal - expenseTotal)}</strong></div>
    </section>
    <div class="breakdown-grid">
      ${renderTypeBreakdown("Income by type", incomes, state.data.incomeTypes, "income-bar")}
      ${renderTypeBreakdown("Expenses by type", expenses, state.data.expenseTypes, "expense-bar")}
    </div>
    ${renderTrend()}
    <section class="accounts-section"><div class="section-title"><div><p class="eyebrow">WHERE IT LIVES</p><h2>Account balances</h2></div></div>${renderAccounts()}</section>
    ${renderManage()}
    </div>`;
}

function render() {
  document.body.classList.toggle("dark-theme", state.dark);
  document.querySelector(".theme-toggle").innerHTML = state.dark ? icons.sun : icons.moon;
  document.querySelector(".theme-toggle").setAttribute("aria-label", state.dark ? "Switch to light theme" : "Switch to dark theme");
  for (const button of document.querySelectorAll(".tab-button")) button.classList.toggle("active", button.dataset.tab === state.tab);
  const fab = document.querySelector(".fab");
  fab.hidden = state.tab !== "income" && state.tab !== "expenses";
  view.innerHTML = state.tab === "home" ? renderHome()
    : state.tab === "income" ? renderLedger("income")
      : state.tab === "expenses" ? renderLedger("expense")
        : renderDashboard();
}

async function refresh() {
  const stores = ["accounts", "incomeTypes", "expenseTypes", "incomes", "expenses"];
  const values = await Promise.all(stores.map((store) => db.all(store)));
  state.data = Object.fromEntries(stores.map((store, index) => [store, values[index]]));
  render();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("visible"), 2600);
}

function showError(error) {
  console.error(error);
  showToast(error instanceof Error ? error.message : "Something went wrong. Please try again.");
}

function openTransactionForm(kind, item = null) {
  const isIncome = kind === "income";
  const types = isIncome ? state.data.incomeTypes : state.data.expenseTypes;
  const title = item ? `Edit ${kind}` : `Add ${kind}`;
  const selectedType = item?.typeId || types[0]?.id || "";
  const selectedAccount = item?.accountId || state.data.accounts[0]?.id || "";
  overlayRoot.innerHTML = `<div class="sheet-backdrop" data-action="close-sheet">
    <section class="bottom-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-handle"></div>
      <div class="sheet-heading"><div><p class="eyebrow">${isIncome ? "MONEY IN" : "MONEY OUT"}</p><h2 id="sheet-title">${title}</h2></div><button class="small-icon-button" data-action="close-sheet" type="button" aria-label="Close">${icons.close}</button></div>
      ${types.length && state.data.accounts.length ? `<form id="transaction-form" data-kind="${kind}" data-id="${escapeAttr(item?.id || "")}">
        <label>Date<input name="date" type="date" value="${escapeAttr(item?.date || localDateString())}" required></label>
        <label>${isIncome ? "Income type" : "Expense type"}<select name="typeId" required>${types.map((type) => `<option value="${escapeAttr(type.id)}" ${selectedType === type.id ? "selected" : ""}>${escapeHTML(type.name)}</option>`).join("")}</select></label>
        <label>Description <span class="optional">(optional)</span><input name="description" type="text" maxlength="120" value="${escapeAttr(item?.description || "")}" placeholder="What was it for?"></label>
        <label>Amount<input name="amount" type="number" inputmode="decimal" min="0.01" step="0.01" value="${item ? escapeAttr(item.amount) : ""}" placeholder="0.00" required></label>
        <label>Account<select name="accountId" required>${state.data.accounts.map((account) => `<option value="${escapeAttr(account.id)}" ${selectedAccount === account.id ? "selected" : ""}>${escapeHTML(account.name)}</option>`).join("")}</select></label>
        <button class="primary-button" type="submit">${item ? "Save changes" : `Save ${kind}`}</button>
        ${item ? `<button class="delete-button" data-action="delete-transaction" data-kind="${kind}" data-id="${escapeAttr(item.id)}" type="button">${icons.trash}<span>Delete ${kind}</span></button>` : ""}
      </form>` : emptyState("Set up first", `Add at least one ${types.length ? "account" : `${kind} type`} in Dashboard → Manage before recording transactions.`)}
    </section>
  </div>`;
}

function openManageForm(store, item = null) {
  const isAccount = store === "accounts";
  const label = store === "incomeTypes" ? "income type" : store === "expenseTypes" ? "expense type" : "account";
  overlayRoot.innerHTML = `<div class="sheet-backdrop" data-action="close-sheet">
    <section class="bottom-sheet compact-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div class="sheet-handle"></div>
      <div class="sheet-heading"><div><p class="eyebrow">MANAGE</p><h2 id="sheet-title">${item ? "Rename" : "Add"} ${label}</h2></div><button class="small-icon-button" data-action="close-sheet" type="button" aria-label="Close">${icons.close}</button></div>
      <form id="manage-form" data-store="${store}" data-id="${escapeAttr(item?.id || "")}">
        <label>Name<input name="name" type="text" maxlength="50" value="${escapeAttr(item?.name || "")}" required></label>
        ${isAccount ? `<label>Opening balance<input name="openingBalance" type="number" inputmode="decimal" step="0.01" value="${escapeAttr(item?.openingBalance ?? 0)}" required></label>` : ""}
        <button class="primary-button" type="submit">${item ? "Save changes" : `Add ${label}`}</button>
      </form>
    </section>
  </div>`;
  overlayRoot.querySelector('input[name="name"]').focus();
}

function openInitialBalanceSetup(account) {
  overlayRoot.innerHTML = `<div class="sheet-backdrop setup-backdrop">
    <section class="bottom-sheet compact-sheet setup-sheet" role="dialog" aria-modal="true" aria-labelledby="setup-title">
      <div class="setup-mark" aria-hidden="true">Rs</div>
      <p class="eyebrow">LET'S GET STARTED</p>
      <h2 id="setup-title">What’s your current balance?</h2>
      <p class="setup-description">Enter the balance you already have in ${escapeHTML(account.name)}. You can enter 0, and you can change it later in Dashboard → Manage.</p>
      <form id="initial-balance-form" data-account-id="${escapeAttr(account.id)}">
        <label>Starting balance
          <span class="setup-amount"><span>Rs.</span><input name="openingBalance" type="number" inputmode="decimal" min="0" step="0.01" value="${escapeAttr(account.openingBalance ?? 0)}" required autofocus></span>
        </label>
        <button class="primary-button" type="submit">Continue</button>
      </form>
    </section>
  </div>`;
  overlayRoot.querySelector('input[name="openingBalance"]').focus();
}

function namesUnique(store, name, exceptId = "") {
  const normalized = name.trim().toLocaleLowerCase();
  return !state.data[store].some((item) => item.id !== exceptId && item.name.trim().toLocaleLowerCase() === normalized);
}

async function deleteTransaction(kind, id) {
  const store = kind === "income" ? "incomes" : "expenses";
  if (!window.confirm(`Delete this ${kind}? This cannot be undone.`)) return;
  await db.delete(store, id);
  overlayRoot.innerHTML = "";
  await refresh();
  showToast(`${kind === "income" ? "Income" : "Expense"} deleted`);
}

async function deleteManaged(store, id) {
  const item = state.data[store].find((candidate) => candidate.id === id);
  if (!item) return;
  const referenceStore = store === "accounts" ? ["incomes", "expenses"] : [store === "incomeTypes" ? "incomes" : "expenses"];
  if (referenceStore.some((name) => state.data[name].some((transaction) => transaction[store === "accounts" ? "accountId" : "typeId"] === id))) {
    showToast(`Can't delete “${item.name}” while transactions use it.`);
    return;
  }
  if (!window.confirm(`Delete “${item.name}”? This cannot be undone.`)) return;
  await db.delete(store, id);
  await refresh();
  showToast(`${store === "accounts" ? "Account" : "Type"} deleted`);
}

document.querySelector(".tabbar").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-tab]");
  if (!button) return;
  state.tab = button.dataset.tab;
  try {
    await refresh();
    document.querySelector(".view").scrollTop = 0;
  } catch (error) {
    showError(error);
  }
});

document.querySelector(".fab").addEventListener("click", () => openTransactionForm(state.tab === "income" ? "income" : "expense"));

document.querySelector(".theme-toggle").addEventListener("click", async () => {
  const dark = !state.dark;
  try {
    await db.put("settings", { id: "theme", value: dark ? "dark" : "light" });
    state.dark = dark;
    render();
  } catch (error) {
    showError(error);
  }
});

view.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const { action, kind, id, store, value, direction } = button.dataset;
  try {
    if (action === "edit-transaction") {
      const recordStore = kind === "income" ? "incomes" : "expenses";
      openTransactionForm(kind, await db.get(recordStore, id));
    } else if (action === "go-transactions") {
      state.tab = "income";
      await refresh();
    } else if (action === "period-mode") {
      state.dashboardMode = value;
      render();
    } else if (action === "period-shift") {
      state.dashboardDate = state.dashboardMode === "month"
        ? addMonths(state.dashboardDate, Number(direction))
        : addDays(state.dashboardDate, Number(direction) * 7);
      render();
    } else if (action === "manage-tab") {
      state.manageType = value;
      render();
    } else if (action === "add-managed") {
      openManageForm(store);
    } else if (action === "edit-managed") {
      const item = await db.get(store, id);
      if (item) openManageForm(store, item);
    } else if (action === "delete-managed") {
      await deleteManaged(store, id);
    }
  } catch (error) {
    showError(error);
  }
});

overlayRoot.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  if (button.dataset.action === "close-sheet" && event.target === button) overlayRoot.innerHTML = "";
  if (button.dataset.action === "close-sheet" && button === event.target.closest("button")) overlayRoot.innerHTML = "";
  if (button.dataset.action === "delete-transaction") {
    try {
      await deleteTransaction(button.dataset.kind, button.dataset.id);
    } catch (error) {
      showError(error);
    }
  }
});

overlayRoot.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  if (form.id === "transaction-form") {
    const data = new FormData(form);
    const amount = Number(data.get("amount"));
    const kind = form.dataset.kind;
    const store = kind === "income" ? "incomes" : "expenses";
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Amount must be greater than 0.");
      return;
    }
    const record = {
      id: form.dataset.id || createId(),
      date: String(data.get("date")),
      typeId: String(data.get("typeId")),
      description: String(data.get("description") || "").trim(),
      amount,
      accountId: String(data.get("accountId")),
    };
    if (!record.date || !state.data.accounts.some((item) => item.id === record.accountId)
      || !(kind === "income" ? state.data.incomeTypes : state.data.expenseTypes).some((item) => item.id === record.typeId)) {
      showToast("Choose a valid date, type and account.");
      return;
    }
    try {
      await db.put(store, record);
      overlayRoot.innerHTML = "";
      await refresh();
      showToast(form.dataset.id ? `${kind === "income" ? "Income" : "Expense"} updated` : `${kind === "income" ? "Income" : "Expense"} saved`);
    } catch (error) {
      showError(error);
    }
  } else if (form.id === "initial-balance-form") {
    const openingBalance = Number(new FormData(form).get("openingBalance"));
    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
      showToast("Starting balance must be 0 or more.");
      return;
    }
    try {
      await db.completeInitialBalanceSetup(form.dataset.accountId, openingBalance);
      overlayRoot.innerHTML = "";
      await refresh();
      showToast("Starting balance saved");
    } catch (error) {
      showError(error);
    }
  } else if (form.id === "manage-form") {
    const data = new FormData(form);
    const store = form.dataset.store;
    const name = String(data.get("name") || "").trim();
    if (!name) {
      showToast("Name is required.");
      return;
    }
    if (!namesUnique(store, name, form.dataset.id)) {
      showToast("That name is already in use.");
      return;
    }
    const openingBalance = Number(data.get("openingBalance") || 0);
    if (store === "accounts" && !Number.isFinite(openingBalance)) {
      showToast("Enter a valid opening balance.");
      return;
    }
    const previous = form.dataset.id ? state.data[store].find((item) => item.id === form.dataset.id) : null;
    const record = { ...(previous || {}), id: form.dataset.id || createId(), name };
    if (store === "accounts") record.openingBalance = openingBalance;
    try {
      await db.put(store, record);
      overlayRoot.innerHTML = "";
      await refresh();
      showToast(previous ? "Changes saved" : "Added successfully");
    } catch (error) {
      showError(error);
    }
  }
});

async function initialize() {
  try {
    setIcons();
    await db.seedIfNeeded();
    const theme = await db.get("settings", "theme");
    state.dark = theme?.value === "dark";
    await refresh();
    const balanceSetup = await db.get("settings", "initialBalanceSetup");
    if (!balanceSetup && state.data.accounts.length) openInitialBalanceSetup(state.data.accounts[0]);
  } catch (error) {
    console.error(error);
    view.innerHTML = `<div class="startup-error"><h1>Couldn’t open Cents</h1><p>${escapeHTML(error instanceof Error ? error.message : "Please reload and try again.")}</p></div>`;
  }
}

initialize();
})();
