export function roundInvoiceRetailPrice(value) {
  if (!Number.isFinite(value) || value <= 0) return null;
  const hundred = Math.floor(value / 100) * 100;
  const candidates = [hundred, hundred + 20, hundred + 50, hundred + 80, hundred + 100].filter((price) => price > 0);
  return candidates.reduce((nearest, price) =>
    Math.abs(price - value) <= Math.abs(nearest - value) ? price : nearest
  );
}
