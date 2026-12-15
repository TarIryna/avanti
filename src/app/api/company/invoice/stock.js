import { isLive } from "@/lib/opening";
import Product from "@/models/product";
import { operationUsdCents } from "@/helpers/companyBalance";

export class InvoiceStockError extends Error {}

function getReceiptSizes(item, product) {
  const quantity = Number(item.quantity);
  if (!Number.isSafeInteger(quantity) || quantity === 0) {
    throw new InvoiceStockError(`Перевірте кількість товару ${item.productCode}.`);
  }

  const sizes = new Map();
  for (const entry of item.sizes ?? []) {
    if (!entry) continue;
    const size = String(entry.size ?? "").trim();
    const count = Number(entry.q ?? 0);
    if (!Number.isSafeInteger(count) || (count !== 0 && !size)) {
      throw new InvoiceStockError(`Перевірте кількість за розмірами товару ${item.productCode}.`);
    }
    if (count !== 0) sizes.set(size, (sizes.get(size) ?? 0) + count);
  }

  // Older bags use a single warehouse size instead of the color ID.
  const stock = product.sizes_all?.["3"];
  if (Number(product.type) === 3 && stock?.length === 1 &&
      stock[0].size === "один розмір" && sizes.size <= 1) {
    return new Map([["один розмір", quantity]]);
  }
  const counted = [...sizes.values()].reduce((sum, count) => sum + count, 0);
  if (counted === quantity) return sizes;
  if (Number(product.type) !== 1 && sizes.size <= 1) {
    const size = sizes.keys().next().value || (Number(product.type) === 3 && product.color
      ? String(product.color)
      : "один розмір");
    return new Map([[size, quantity]]);
  }
  throw new InvoiceStockError(`Кількість за розмірами товару ${item.productCode} не збігається з підсумком.`);
}


function adjustSizes(stock, changes, code) {
  for (const [size, delta] of changes) {
    if (!delta) continue;
    const index = stock.findIndex(entry => String(entry.size) === size);
    const entry = stock[index];
    const q = Number(entry?.q ?? 0) + delta;
    if (q < Number(entry?.isDefect || 0) || !Number.isSafeInteger(q)) {
      throw new InvoiceStockError(`Недостатньо товару ${code}, розмір ${size}.`);
    }
    if (!q && size !== "один розмір") stock.splice(index, 1);
    else if (entry) entry.q = q;
    else stock.push({ size, q });
  }
  stock.sort((a, b) => String(a.size).localeCompare(String(b.size), "uk", { numeric: true }));
}

function unitCents(invoice, item) {
  return item && operationUsdCents(item.price, invoice.currency, null, invoice.rate);
}

export function applyInvoiceChange(product, before, after, previous, invoice) {
  const changes = new Map();
  for (const [item, sign] of [[before, -1], [after, 1]]) {
    if (!item) continue;
    for (const [size, count] of getReceiptSizes(item, product)) {
      changes.set(size, (changes.get(size) ?? 0) + sign * count);
    }
  }
  if ([...changes.values()].some(Boolean)) {
    product.sizes ??= [];
    product.sizes_all ??= {};
    product.sizes_all["3"] ??= [];
    if (!product.sizes.length) {
      const totals = new Map();
      for (const entries of Object.values(product.sizes_all)) {
        for (const { size, q } of entries ?? []) {
          totals.set(String(size), (totals.get(String(size)) ?? 0) + Number(q ?? 0));
        }
      }
      product.sizes = Array.from(totals, ([size, q]) => ({ size, q }));
    }
    adjustSizes(product.sizes_all["3"], changes, product.code);
    adjustSizes(product.sizes, changes, product.code);
    const delta = (after?.quantity ?? 0) - (before?.quantity ?? 0);
    product.totalGot = (product.totalGot ?? 0) + delta;
    // The Product hook updates both stock counters.
    product.markModified("sizes_all");
  }

  if (isLive()) {
    const cost = (doc, line) => {
      if (!line) return 0;
      const cents = operationUsdCents(line.price * line.quantity, doc.currency, null, doc.rate);
      if (cents === null) throw new InvoiceStockError("Перевірте курс накладної.");
      return cents;
    };
    product.start = (Math.round((product.start ?? 0) * 100)
      + cost(invoice, after) - cost(previous, before)) / 100;
    return;
  }
  if (!after || after.quantity < 0) return;
  const cents = unitCents(invoice, after);
  if (!(cents > 0)) throw new InvoiceStockError(`Перевірте курс та ціну товару ${product.code}.`);
  const old = Math.round(product.start * 100);
  if (!(old > 0)) product.start = cents / 100;
  else if (old !== cents && cents !== unitCents(previous, before)) {
    product.start = Math.round((old + cents) / 2) / 100;
    return `${product.code}: змінилася ціна закупівлі з $${(old / 100).toFixed(2)} на $${(cents / 100).toFixed(2)}. Середня: $${product.start.toFixed(2)}`;
  }
}

function byCode(items = []) {
  const map = new Map();
  for (const item of items) {
    if (map.has(item.productCode)) throw new InvoiceStockError(`Повторний код товару ${item.productCode}.`);
    map.set(item.productCode, item);
  }
  return map;
}

export async function syncInvoiceStock(previous, invoice, session) {
  const before = byCode(previous?.items);
  const after = byCode(invoice.items);
  const messages = [];
  for (const code of new Set([...before.keys(), ...after.keys()])) {
    const product = await Product.findOne({ code }).session(session);
    if (!product) throw new InvoiceStockError(`Товар ${code} не знайдено.`);
    const message = applyInvoiceChange(product, before.get(code), after.get(code), previous, invoice);
    if (message) messages.push(message);
    if (product.isModified()) await product.save({ session });
  }
  return messages;
}
