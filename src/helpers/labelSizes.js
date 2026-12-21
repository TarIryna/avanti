import { getSizesList } from "../data/sizes.js";

export const isOneSize = size => String(size ?? "").trim().toLowerCase() === "один розмір";

export function getLabelStock(item, shop) {
  const rows = item.sizes_all?.[shop] ?? [];
  return rows.reduce((total, row) => total + (Number(row.q) || 0), 0);
}

export function getLabelSizes(group, stock) {
  const template = getSizesList({ sizesGroup: Number(group) }) ?? [];
  const quantities = new Map();
  for (const { size, q } of stock) {
    const key = String(size ?? "").trim();
    if (!key || isOneSize(key) || !(Number(q) > 0)) continue;
    quantities.set(key, (quantities.get(key) ?? 0) + Number(q));
  }

  const cells = [];
  for (const { size } of template) {
    if (isOneSize(size)) continue;
    const key = String(size);
    cells.push({ size: key, quantity: quantities.get(key) ?? 0 });
    quantities.delete(key);
  }
  // Keep stocked sizes outside the template visible after the grid.
  const extras = [...quantities.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return cells.concat(extras.map(size => ({ size, quantity: quantities.get(size) })));
}
