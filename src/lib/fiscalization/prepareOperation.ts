import { paymentEventKey, shipmentPaymentEventKey } from "./novaPoshtaPaymentControl";
import { previewWebsiteOrder } from "./orderPreview";
import type { WebsiteOrder } from "./orderPreview";
import type { FiscalOperationPayment, FiscalOperationSnapshot, PreparedFiscalOperation } from "./types";

type Options = NonNullable<Parameters<typeof previewWebsiteOrder>[1]>;
type Blocker = ReturnType<typeof previewWebsiteOrder>["eligibility"]["reasons"][number] | "operation_snapshot_invalid";

export function prepareFiscalOperation(
  order: WebsiteOrder,
  options: Options,
  actorId: string,
): { prepared: true; operation: Readonly<PreparedFiscalOperation> } | { prepared: false; reasons: Blocker[] } {
  const preview = previewWebsiteOrder(order, { ...options, requirePaymentControl: true, requireRegister: true });
  const reasons = new Set<Blocker>(preview.eligibility.reasons);
  if (order.status !== "success") reasons.add("order_status_ineligible");
  if (reasons.size) return { prepared: false, reasons: [...reasons] };

  const { id, ttn, receipt, settlement, paymentControl } = preview;
  const { orderNumber, fopId, registerId, comment } = receipt;
  const { fullAmountInKopiykas, prepaymentInKopiykas, finalAmountInKopiykas } = settlement;
  const receivedAt = paymentControl?.receivedAt;
  const invalid = { prepared: false as const, reasons: ["operation_snapshot_invalid" as const] };
  if (!/^[a-f0-9]{24}$/i.test(actorId) || !/^[a-f0-9]{24}$/i.test(id) ||
      !ttn || !receivedAt || !paymentControl?.amountVerified || !fopId || !registerId || !comment ||
      fullAmountInKopiykas === null || prepaymentInKopiykas === null || finalAmountInKopiykas === null ||
      fullAmountInKopiykas - prepaymentInKopiykas !== finalAmountInKopiykas) return invalid;

  const items: FiscalOperationSnapshot["items"][number][] = [];
  for (const item of receipt.items) {
    const { code, name, quantity, unitPriceInKopiykas, totalInKopiykas, nameSource, discountInKopiykas } = item;
    if (!code || !name || !nameSource || quantity === null || unitPriceInKopiykas === null || totalInKopiykas === null) return invalid;
    items.push(Object.freeze({ code, name, quantity, unitPriceInKopiykas, totalInKopiykas, nameSource, discountInKopiykas }));
  }
  if (items.reduce((sum, item) => sum + item.totalInKopiykas, 0) !== fullAmountInKopiykas) return invalid;

  const payments: Readonly<FiscalOperationPayment>[] = settlement.prepayments.map((event) => Object.freeze({
    eventKey: paymentEventKey(event), method: event.method, role: "prepayment",
    amountInKopiykas: event.amountInKopiykas, paidAt: new Date(event.confirmedAt).toISOString(), reference: event.reference,
  }));
  payments.push(Object.freeze({
    eventKey: shipmentPaymentEventKey(ttn), method: "cash_on_delivery", role: "final",
    amountInKopiykas: finalAmountInKopiykas, paidAt: receivedAt, reference: ttn,
  }));
  const eventKeys = payments.map((payment) => payment.eventKey);
  if (new Set(eventKeys).size !== eventKeys.length) return invalid;
  const operationId = `avanti:sale:${id}`;
  const snapshot: Readonly<FiscalOperationSnapshot> = Object.freeze({
    operationId, orderId: id, orderNumber, source: "avanti", shopId: 6, fopId, registerId, ttn,
    shipmentReceivedAt: receivedAt, currency: "UAH", fullAmountInKopiykas, prepaymentInKopiykas,
    finalAmountInKopiykas, items: Object.freeze(items), payments: Object.freeze(payments), comment,
  });
  return {
    prepared: true,
    operation: Object.freeze({
      source: "avanti", orderId: id, kind: "sale", fopId, registerId, idempotencyKey: operationId,
      eventKeys: Object.freeze(eventKeys), snapshot, status: "not_issued", createdBy: actorId,
    }),
  };
}
