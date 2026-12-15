import { shopCounts, sumSizes } from "./opening.js";
import { getSalesTotals } from "./salesResults.js";
import { operationUsdCents } from "../helpers/companyBalance.js";

const cents = value => Math.round((value ?? 0) * 100);
const shops = product => new Map((product.total ?? []).map(row => [row.shop, row.q]));

export function auditEntry(opening = {}) {
  return {
    opening, pop: opening.pop ?? 0, res: cents(opening.res),
    start: cents(opening.start), totalGot: opening.totalGot ?? 0,
    stock: sumSizes(opening.total),
  };
}

export function addOperation(entry, operation, rates) {
  const { totalCount, totalUSD } = getSalesTotals([operation], rates);
  entry.pop += totalCount;
  entry.stock -= totalCount;
  if (totalUSD === null) entry.res = null;
  else if (entry.res !== null) entry.res += cents(totalUSD);
}

export function addInvoiceLine(entry, invoice, item, sign) {
  const cost = operationUsdCents(item.price * item.quantity, invoice.currency, null, invoice.rate);
  entry.totalGot += sign * item.quantity;
  entry.stock += sign * item.quantity;
  if (cost === null) entry.start = null;
  else if (entry.start !== null) entry.start += sign * cost;
}

export function compareProduct(code, product, entry) {
  if (!product) return [{ code, field: "Нет карточки товара", status: "Проверить" }];
  const rows = [];
  function check(field, actual, expected, initial = 0) {
    const delta = expected === null ? null : Math.round((actual - expected) * 100) / 100;
    if (delta === 0) return;
    const status = delta === null ? "Нет курса" : !initial ? "Новое" :
      delta === initial ? "На 01.01" : "Изменилось";
    rows.push({ code, field, actual, expected, initial, delta, status });
  }
  for (const key of ["pop", "totalGot"]) check(key, product[key] ?? 0, entry[key]);
  for (const key of ["res", "start"]) {
    check(key + " USD", product[key] ?? 0, entry[key] === null ? null : entry[key] / 100);
  }
  const old = entry.opening;
  const stock = sumSizes(product.total);
  check("Остаток по движениям", stock, entry.stock);
  check("totalCount", product.totalCount ?? 0, stock, (old.totalCount ?? 0) - sumSizes(old.total));
  const current = shops(product), previous = shops(old);
  const sizes = shopCounts(product.sizes_all), priorSizes = shopCounts(old.sizes_all);
  for (const shop of new Set([...current.keys(), ...sizes.keys()])) {
    check("Размеры · магазин " + shop, sizes.get(shop) ?? 0, current.get(shop) ?? 0,
      (priorSizes.get(shop) ?? 0) - (previous.get(shop) ?? 0));
  }
  check("Размеры · всего", sumSizes(product.sizes), stock, sumSizes(old.sizes) - sumSizes(old.total));
  return rows;
}
