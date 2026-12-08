import { liqPayEvent, positiveKopiykas } from "./eligibility";
import type { FiscalizationOrder, NovaPoshtaPaymentControl, PaymentEvent } from "./types";

export interface ShipmentOrder extends FiscalizationOrder {
  delivery?: { ttn?: unknown; phone?: string | null } | null;
  ttn?: { IntDocNumber?: unknown } | null;
}

type TrackingRecord = Record<string, unknown>;

type PaymentControlBlocker =
  | "np_ttn_missing" | "np_tracking_unavailable" | "np_shipment_excluded" | "np_shipment_not_received"
  | "np_payment_control_missing" | "np_recipient_datetime_missing" | "np_prepayment_unverified"
  | "np_payment_control_amount_mismatch";

const receivedStatuses = new Set(["9", "10", "11"]);
const excludedStatuses = new Set(["2", "102", "103", "106", "108"]);
const kyiv = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit",
  hour12: false, hour: "2-digit", minute: "2-digit", second: "2-digit",
});

function field(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value).trim() : "";
}

export function shipmentNumber(order: ShipmentOrder) {
  const number = field(order.ttn?.IntDocNumber) || field(order.delivery?.ttn);
  return /^\d{14}$/.test(number) ? number : null;
}

export const paymentEventKey = (event: PaymentEvent) =>
  event.method === "liqpay" ? `liqpay:${event.reference}` : event.reference;

export const shipmentPaymentEventKey = (ttn: string) => `nova_poshta:${ttn}`;

function providerAmount(value: unknown) {
  const amount = field(value);
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(amount)) return null;
  const parsed = Number(amount.replace(",", "."));
  return parsed === 0 ? 0 : positiveKopiykas(parsed);
}

export function parseKyivPaymentDate(value: unknown) {
  const input = field(value);
  const normalized = input.replace(/^(\d{2})\.(\d{2})\.(\d{4}) /, "$3-$2-$1 ").replace("T", " ");
  const local = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(normalized) ? `${normalized}:00` : normalized;
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(local)) return null;
  const utc = Date.parse(local.replace(" ", "T") + "Z");
  if (!Number.isFinite(utc)) return null;
  // Kyiv wall-clock times must round-trip, including on dates with a clock change.
  const candidates = [2, 3].map((hours) => new Date(utc - hours * 3_600_000))
    .filter((date) => kyiv.format(date) === local);
  return candidates.length === 1 ? candidates[0].toISOString() : null;
}

export function confirmedPrepayments(order: ShipmentOrder, payments: readonly PaymentEvent[] = []) {
  const liqPay = order.payment && liqPayEvent(order.payment);
  return liqPay ? [liqPay, ...payments] : [...payments];
}

export function deriveNovaPoshtaPaymentControl(
  order: ShipmentOrder,
  tracking?: TrackingRecord,
  payments: readonly PaymentEvent[] = [],
) {
  const number = shipmentNumber(order);
  const row = number && tracking && field(tracking.Number) === number ? tracking : undefined;
  const statusCode = field(row?.StatusCode) || null;
  const amountInKopiykas = providerAmount(row?.AfterpaymentOnGoodsCost);
  const confirmedAt = parseKyivPaymentDate(row?.RecipientDateTime);
  const evidence = row ? {
    statusCode,
    amountInKopiykas,
    receivedAt: confirmedAt,
    redelivery: field(row.Redelivery) || null,
    redeliverySumInKopiykas: providerAmount(row.RedeliverySum),
    moneyTransferNumberPresent: Boolean(field(row.MoneyTransferNumber) && field(row.MoneyTransferNumber) !== "0"),
    moneyTransferDatePresent: Boolean(field(row.MoneyTransferDate)),
  } : null;

  const block = (reason: PaymentControlBlocker, detected = false) => ({ evidence, reason, detected, event: null });
  if (["canceled", "returned"].includes(order.status ?? "") || order.payment?.status === "refunded") {
    return block("np_shipment_excluded");
  }
  if (!number) return block("np_ttn_missing");
  if (!row) return block("np_tracking_unavailable");
  if (excludedStatuses.has(statusCode ?? "") ||
      (field(row.LightReturnNumber) !== "" && field(row.LightReturnNumber) !== "0") ||
      (Array.isArray(row.PartialReturnGoods) && row.PartialReturnGoods.length > 0)) {
    return block("np_shipment_excluded");
  }
  if (!receivedStatuses.has(statusCode ?? "")) return block("np_shipment_not_received");
  if (amountInKopiykas === null || amountInKopiykas <= 0) return block("np_payment_control_missing");
  if (confirmedAt === null) return block("np_recipient_datetime_missing");

  const advances = confirmedPrepayments(order, payments);
  if (advances.some((advance) => advance.method === "cash_on_delivery" || advance.status !== "paid" || advance.sandbox !== false ||
      advance.currency !== "UAH" || !advance.reference?.trim() ||
      !Number.isSafeInteger(advance.amountInKopiykas) || advance.amountInKopiykas <= 0 ||
      !Number.isFinite(new Date(advance.confirmedAt).getTime()) || new Date(advance.confirmedAt) > new Date(confirmedAt))) {
    return block("np_prepayment_unverified", true);
  }

  const total = positiveKopiykas(order.totalPrice);
  const prepaymentAmountInKopiykas = advances.reduce((sum, event) => sum + event.amountInKopiykas, 0);
  if (total === null || !Number.isSafeInteger(prepaymentAmountInKopiykas) ||
      amountInKopiykas !== total - prepaymentAmountInKopiykas) {
    return block("np_payment_control_amount_mismatch", true);
  }

  const event: NovaPoshtaPaymentControl = {
    payment: { method: "cash_on_delivery", status: "paid", amountInKopiykas,
      currency: "UAH", confirmedAt, reference: number, sandbox: false },
    prepaymentAmountInKopiykas: prepaymentAmountInKopiykas || null,
    prepaymentMethods: advances.map((event) => event.method),
  };
  return { evidence, reason: null, detected: true, event };
}
