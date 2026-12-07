export function toMinorUnits(amount) {
  return Math.round(Math.abs(amount) * 100) * (amount < 0 ? -1 : 1);
}

export function hasInvalidHryvniaRate(currency, rate) {
  return Number(currency) === 2 && Number(rate) === 1;
}

export function operationUsdCents(amount, currency, storedUSD, rate) {
  if (Number(currency) === 1) return Number.isFinite(amount) ? toMinorUnits(amount) : null;
  if (hasInvalidHryvniaRate(currency, rate)) return null;
  if (Number.isFinite(storedUSD)) return toMinorUnits(storedUSD);
  if (!Number.isFinite(amount)) return null;
  return Number.isFinite(rate) && rate > 0 ? toMinorUnits(amount / rate) : null;
}

export function sumKnownAmounts(amounts) {
  return amounts.includes(null) ? null : amounts.reduce((total, amount) => total + amount, 0);
}
