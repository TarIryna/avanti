import type {
  FiscalizationBlocker,
  FiscalizationEligibilityContext,
  FiscalizationEligibilityResult,
  FiscalizationOrder,
  PaymentEvent,
  SettlementMethod,
} from "./types";

const eligibleOrderStatuses = new Set(["new", "in_progress", "in process", "delivery", "success"]);
const managerMethods = new Set<SettlementMethod>(["cash_on_delivery", "bank_transfer", "cash", "card"]);

function nonBlank(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function positiveKopiykas(amount: unknown): number | null {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return null;
  const scaled = amount * 100;
  const whole = Math.round(scaled);
  // Legacy totals were summed in hryvnias. Allow floating-point noise but
  // reject amounts with meaningful fractions of a kopiyka.
  const tolerance = Math.min(1e-5, 4 * Number.EPSILON * Math.abs(scaled));
  return Number.isSafeInteger(whole) && whole > 0 && Math.abs(scaled - whole) <= tolerance ? whole : null;
}

function validDate(value: unknown): value is string | Date {
  return (value instanceof Date || nonBlank(value)) && Number.isFinite(new Date(value).getTime());
}

export function liqPayEvent(payment: NonNullable<FiscalizationOrder["payment"]>): PaymentEvent | null {
  if (payment.method !== "liqpay") return null;
  const amount = positiveKopiykas(payment.amount);
  const reference = payment.providerPaymentId || payment.providerOrderId;
  if (payment.status !== "paid" || payment.sandbox !== false || payment.currency !== "UAH" ||
      payment.providerStatus !== "success" || !nonBlank(payment.providerOrderId) ||
      !nonBlank(reference) || !validDate(payment.paidAt) || amount === null) return null;

  return {
    method: "liqpay", status: "paid", amountInKopiykas: amount, currency: "UAH",
    confirmedAt: payment.paidAt, reference, sandbox: false,
  };
}

function confirmedManagerEvent(event: PaymentEvent | null | undefined): event is PaymentEvent {
  return event != null && managerMethods.has(event.method) && event.status === "paid" &&
    event.sandbox === false && event.currency === "UAH" &&
    Number.isSafeInteger(event.amountInKopiykas) && event.amountInKopiykas > 0 &&
    validDate(event.confirmedAt) && nonBlank(event.reference);
}

export function checkFiscalizationEligibility(
  order: FiscalizationOrder,
  context: FiscalizationEligibilityContext,
): FiscalizationEligibilityResult {
  const reasons = new Set<FiscalizationBlocker>();
  if (context.source !== "avanti") reasons.add("unsupported_source");
  if (!eligibleOrderStatuses.has(order.status ?? "")) reasons.add("order_status_ineligible");
  if (!nonBlank(context.fopId)) reasons.add("seller_missing");
  if (context.requireRegister && !nonBlank(context.registerId)) reasons.add("register_missing");

  switch (context.fiscalizationStatus) {
    case "not_issued": break;
    case "issued":
    case "issued_external": reasons.add("receipt_already_registered"); break;
    case "processing": reasons.add("fiscalization_in_progress"); break;
    case "failed":
    case "submission_unknown":
    case "reconcile_required": reasons.add("fiscalization_reconciliation_required"); break;
    default: reasons.add("receipt_history_unknown");
  }
  if (nonBlank(context.registeredFiscalNumber) || context.registeredPaymentEvent) reasons.add("receipt_already_registered");
  if (context.registeredPrepaymentReceipt) reasons.add("prepayment_receipt_registered");
  if (context.reservedOperation) reasons.add("operation_already_reserved");
  if (nonBlank(order.check)) reasons.add("receipt_history_unknown");

  const total = positiveKopiykas(order.totalPrice);
  if (total === null) reasons.add("order_total_invalid");
  let itemsTotal = 0;
  if (!Array.isArray(order.items) || order.items.length === 0) {
    reasons.add("items_missing");
  } else {
    for (const item of order.items) {
      const quantity = item?.quantity;
      const validQuantity = typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity > 0;
      const price = positiveKopiykas(item?.price);
      if (!validQuantity) reasons.add("item_quantity_invalid");
      if (price === null) reasons.add("item_price_invalid");
      if (validQuantity && price !== null) itemsTotal += quantity * price;
    }
    if (!Number.isSafeInteger(itemsTotal)) reasons.add("order_total_invalid");
    else if (total !== null && !reasons.has("item_quantity_invalid") &&
        !reasons.has("item_price_invalid") && itemsTotal !== total) {
      reasons.add("order_total_mismatch");
    }
  }

  let payment: PaymentEvent | null = null;
  let method: SettlementMethod | undefined;
  const managerPayment = context.managerPayment;
  const paymentControl = context.novaPoshtaPaymentControl;
  if (paymentControl) {
    method = "cash_on_delivery";
    if (order.payment?.status !== "refunded" && confirmedManagerEvent(paymentControl.payment) &&
        paymentControl.payment.method === method) {
      payment = paymentControl.payment;
    }
  } else if (order.payment?.method === "liqpay") {
    method = "liqpay";
    if (order.payment.sandbox === true) reasons.add("sandbox_payment");
    payment = liqPayEvent(order.payment);
  } else if (order.payment?.method === "manager" || order.payment?.method == null) {
    if (managerPayment && managerMethods.has(managerPayment.method)) method = managerPayment.method;
    if (managerPayment?.sandbox === true) reasons.add("sandbox_payment");
    if (order.payment?.status !== "refunded" && confirmedManagerEvent(managerPayment)) {
      payment = managerPayment;
    }
  }

  if (!method) reasons.add("payment_method_unknown");
  else {
    for (const actualMethod of [method, ...(paymentControl?.prepaymentMethods ?? [])]) {
      const rule = context.paymentRules?.[actualMethod];
      if (rule === "not_required") reasons.add("fiscalization_not_required");
      else if (rule !== "required") reasons.add("payment_rule_undefined");
    }
  }
  if (!payment) reasons.add("payment_unconfirmed");
  else {
    const advance = paymentControl?.prepaymentAmountInKopiykas ?? 0;
    if (!Number.isSafeInteger(advance) || advance < 0 ||
        (total !== null && payment.amountInKopiykas !== total - advance)) {
      reasons.add("payment_amount_mismatch");
    }
  }

  const [firstReason, ...otherReasons] = reasons;
  if (firstReason) return { eligible: false, reasons: [firstReason, ...otherReasons] };
  // The missing-payment and invalid-total blockers above guarantee these
  // values on the eligible branch.
  return { eligible: true, reasons: [], payment: payment!, totalInKopiykas: total! };
}
