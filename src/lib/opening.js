export const openingDate = new Date("2027-01-01T00:00:00+02:00");
export const isLive = (now = new Date()) => now >= openingDate;

export const sumSizes = rows => Array.isArray(rows)
  ? rows.reduce((sum, row) => sum + Number(row?.q ?? 0), 0) : 0;

export function shopCounts(stock) {
  return new Map(Object.entries(stock ?? {}).map(([shop, rows]) => [Number(shop), sumSizes(rows)]));
}

// Preserve any mismatch recorded by the physical inventory.
export function applyMovement(product, before, after) {
  let change = 0;
  for (const shop of new Set([...before.keys(), ...after.keys()])) {
    const delta = (after.get(shop) ?? 0) - (before.get(shop) ?? 0);
    if (!delta) continue;
    const entry = product.total.find(row => row.shop === shop);
    if (entry) entry.q = (entry.q ?? 0) + delta;
    else product.total.push({ shop, q: delta });
    change += delta;
  }
  if (change) product.totalCount = (product.totalCount ?? 0) + change;
}

export function recordSale(product, shop, quantity, totalUSD, createdAt) {
  // Size rows can be incomplete. Use the signed movement, even if a size is missing.
  applyMovement(product, new Map(), new Map([[Number(shop), quantity]]));
  product.$locals.saleMovement = true;
  if (!isLive(createdAt)) return;
  product.pop = (product.pop ?? 0) - quantity;
  const signedCents = -Math.sign(quantity) * Math.round(totalUSD * 100);
  product.res = (Math.round((product.res ?? 0) * 100) + signedCents) / 100;
}
