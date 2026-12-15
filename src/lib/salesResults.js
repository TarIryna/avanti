import { OPERATION_TYPE } from "../constants/constants.js";

export const saleTypes = [OPERATION_TYPE.SALE, OPERATION_TYPE.RETURN];

export function saleUSD(price, quantity, rate) {
  return Math.round(Math.abs(quantity) * price / rate * 100) / 100;
}

export function getSalesTotals(operations, rates) {
  let totalUAH = 0;
  let totalUSD = 0;
  let totalCount = 0;
  for (const operation of operations) {
    if (!saleTypes.includes(operation.type)) continue;
    const sign = operation.type === OPERATION_TYPE.RETURN ? -1 : 1;
    const count = sign * Math.abs(operation.quantity ?? 1);
    const amount = count * (operation.salePrice ?? 0);
    totalCount += count;
    totalUAH += amount;
    if (!amount || totalUSD === null) continue;

    // Rates are sorted by createdAt and _id ascending. Exclude equal timestamps.
    let low = 0;
    let high = rates.length;
    while (low < high) {
      const mid = Math.floor((low + high) / 2);
      if (rates[mid].createdAt < operation.createdAt) low = mid + 1;
      else high = mid;
    }
    const rate = rates[low - 1]?.rate;
    totalUSD = rate > 1 ? totalUSD + sign * saleUSD(operation.salePrice, count, rate) : null;
  }
  return { totalUAH, totalUSD, totalCount };
}
