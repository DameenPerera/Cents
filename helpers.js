(function () {
const CURRENCY_SYMBOL = "Rs.";

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseLocalDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(value, options = { month: "short", day: "numeric", year: "numeric" }) {
  return parseLocalDate(value).toLocaleDateString(undefined, options);
}

function monthKey(value) {
  return value.slice(0, 7);
}

function monthLabel(value) {
  const [year, month] = value.split("-").map(Number);
  return new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function money(value) {
  return `${CURRENCY_SYMBOL} ${Number(value || 0).toFixed(2)}`;
}

function startOfWeek(date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start;
}

function addDays(date, amount) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + amount);
  return next;
}

function addMonths(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

function periodLabel(date, mode) {
  if (mode === "month") return date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const start = startOfWeek(date);
  const end = addDays(start, 6);
  const options = { month: "short", day: "numeric" };
  return `${start.toLocaleDateString(undefined, options)} – ${end.toLocaleDateString(undefined, { ...options, year: "numeric" })}`;
}

function inDateRange(value, start, end) {
  return value >= localDateString(start) && value <= localDateString(end);
}

function transactionDateTime(item) {
  return `${item.date}T${String(item.createdAt || 0).padStart(13, "0")}`;
}

function createId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (globalThis.crypto?.getRandomValues) {
    const values = new Uint32Array(4);
    globalThis.crypto.getRandomValues(values);
    return Array.from(values, (value) => value.toString(16).padStart(8, "0")).join("-");
  }
  return `cents-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

window.CentsHelpers = {
  addDays,
  addMonths,
  createId,
  escapeHTML,
  formatDate,
  inDateRange,
  localDateString,
  monthKey,
  monthLabel,
  money,
  parseLocalDate,
  periodLabel,
  startOfWeek,
  transactionDateTime,
};
})();
