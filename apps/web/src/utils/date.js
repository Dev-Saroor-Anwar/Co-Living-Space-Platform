// The API returns DATE columns as "YYYY-MM-DD". new Date("YYYY-MM-DD") parses
// that as UTC midnight, which shows the previous day west of UTC, so build
// the date from its parts in local time instead.
export function formatDate(value) {
  if (!value) return "";
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return String(value);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

// Today's date as "YYYY-MM-DD" in local time, for <input type="date" min>.
export function todayISO() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
