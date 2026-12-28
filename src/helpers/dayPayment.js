import { OPERATION_TYPE } from "../constants/constants.js";

export function editablePayment(row) {
  return [OPERATION_TYPE.SALE, OPERATION_TYPE.RETURN].includes(row.type) &&
    !row.giftPurchaseId && row.comment !== "Погашення подарункового сертифіката" &&
    Number.isSafeInteger(row.quantity) && row.quantity !== 0 && row.salePrice > 0;
}

// Legacy refunds can have a negative unit amount. Only quantity sets the direction.
export function movementCents(row) {
  const quantity = Number(row.quantity || 0);
  const amount = Math.round(Math.abs(quantity * (row.terminal || 0)) * 100);
  return amount ? Math.sign(quantity) * amount : 0;
}

export const lineTerminal = row => Math.abs(movementCents(row)) / 100;
export const signedTerminal = row => movementCents(row) / 100;

export function splitPayment(row, value) {
  const text = String(value).trim().replace(",", ".");
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return null;
  const count = Math.abs(row.quantity);
  const total = Math.round(row.salePrice * count * 100);
  const cents = Math.round(Number(text) * 100);
  if (!Number.isSafeInteger(total) || !count || !Number.isSafeInteger(cents) || cents > total) return null;
  return { terminal: cents / 100 / count, cash: (total - cents) / 100 };
}
