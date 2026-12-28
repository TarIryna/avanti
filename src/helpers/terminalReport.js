import { fops, findFop } from "../data/fops.js";
import { movementCents } from "./dayPayment.js";

const kyiv = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Kyiv" });

export function parseAmount(text) {
  const value = text.trim().replace(",", ".");
  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(value)) return null;
  const cents = Math.round(Number(value) * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}

// Money flows in the opposite direction to inventory.
export const terminalCents = row => -movementCents(row) || 0;

export function dailyPayments(operations) {
  const rows = new Map();
  for (const operation of operations) {
    const cents = terminalCents(operation);
    if (!cents) continue;
    const date = kyiv.format(new Date(operation.createdAt));
    const fopId = findFop(operation.fopId)?.id ?? null;
    const key = date + ":" + fopId;
    const row = rows.get(key) ?? { date, fopId, cents: 0 };
    row.cents += cents;
    rows.set(key, row);
  }
  return [...rows.values()];
}

export function reconcile(payments, entries) {
  const empty = fopId => ({ fopId, expected: 0, actual: 0, missing: 0, differences: 0, days: 0 });
  const totals = new Map(fops.map(({ id }) => [id, empty(id)]));
  const daily = new Map();
  for (const { date, fopId, cents } of payments) {
    daily.set(date + ":" + fopId, { date, fopId, expected: cents });
  }
  for (const { date, fopId, cents } of entries) {
    const key = date + ":" + fopId;
    const row = daily.get(key) ?? { date, fopId, expected: 0 };
    row.actual = cents;
    daily.set(key, row);
  }
  for (const row of daily.values()) {
    const total = totals.get(row.fopId) ?? empty(row.fopId);
    total.days++;
    total.expected += row.expected;
    total.actual += row.actual ?? 0;
    if (row.actual == null) total.missing++;
    else if (row.expected !== row.actual) total.differences++;
    totals.set(row.fopId, total);
  }
  return { daily, totals: [...totals.values()] };
}
