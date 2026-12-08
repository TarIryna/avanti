import { positiveKopiykas } from "./eligibility";
import { confirmedPrepayments, deriveNovaPoshtaPaymentControl, parseKyivPaymentDate, paymentEventKey, shipmentNumber, shipmentPaymentEventKey } from "./novaPoshtaPaymentControl";

export { paymentEventKey };

const paymentSources = new Map([
  ["bank_transfer", "bank_statement"], ["card", "acquirer_report"], ["cash", "cash_record"],
]);
const receiptResults = new Set(["verified", "not_found", "unverified"]);
const receiptSources = new Set(["webrro", "register_journal", "receipt_copy"]);
const text = (value, max) => typeof value === "string" && value.trim().length <= max ? value.trim() : "";

export class FiscalReviewError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function parseReviewRequest(action, body, now = new Date()) {
  const requestId = text(body?.requestId, 36).toLowerCase();
  const evidence = text(body?.evidence, 500);
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestId) || !evidence || body?.confirmed !== true) {
    throw new FiscalReviewError("Підтвердьте перевірку та вкажіть підставу.");
  }
  if (action === "payment") {
    const { method, source, amountInKopiykas } = body;
    const paidAt = parseKyivPaymentDate(body.paidAt);
    const paymentId = text(body.paymentId, 120);
    if (!paymentSources.has(method) || paymentSources.get(method) !== source ||
        !Number.isSafeInteger(amountInKopiykas) || amountInKopiykas < 1 ||
        !paidAt || new Date(paidAt) > now || (body.paymentId && !paymentId)) {
      throw new FiscalReviewError("Перевірте суму, спосіб, джерело та дату оплати.");
    }
    return { requestId, input: { amountInKopiykas, method, paidAt, source, paymentId, evidence } };
  }

  if (action !== "receipt") throw new FiscalReviewError("Дію не знайдено.", 404);
  const { scope, result, source } = body;
  const paymentKey = scope === "prepayment" ? text(body.paymentKey, 400) : "";
  const fields = { scope, paymentKey, result, source, evidence };
  if (!["final", "prepayment"].includes(scope) || (scope === "prepayment" && !paymentKey) ||
      !receiptResults.has(result) || !receiptSources.has(source) ||
      (result === "not_found" && (source === "receipt_copy" || body.fiscalNumber || body.registerId || body.registeredAt || body.url))) {
    throw new FiscalReviewError("Перевірте результат та джерело звірки.");
  }
  const fiscalNumber = text(body.fiscalNumber, 40);
  const registerId = text(body.registerId, 25);
  const registeredAt = body.registeredAt ? parseKyivPaymentDate(body.registeredAt) : null;
  const url = text(body.url, 700);
  if ((body.fiscalNumber && !/^[a-z0-9-]{1,40}$/i.test(fiscalNumber)) ||
      (body.registerId && !/^\d{5,25}$/.test(registerId)) ||
      (body.registeredAt && (!registeredAt || new Date(registeredAt) > now))) {
    throw new FiscalReviewError("Перевірте фіскальний номер, номер ПРРО та дату чека.");
  }
  if (url || body.url) {
    const parsed = URL.canParse(url) ? new URL(url) : null;
    if (!parsed || parsed.protocol !== "https:" || parsed.username || parsed.password) {
      throw new FiscalReviewError("Вкажіть коректне HTTPS-посилання.");
    }
  }
  if (result === "verified" && (!fiscalNumber || !registerId || !registeredAt)) {
    throw new FiscalReviewError("Для підтвердженого чека потрібні фіскальний номер, номер ПРРО та дата реєстрації.");
  }
  return { requestId, input: { ...fields, fiscalNumber: fiscalNumber.toUpperCase(), registerId, registeredAt, url } };
}

export function paymentEvents(review) {
  return (review?.payments ?? []).map((payment) => ({
    method: payment.method,
    status: "paid",
    amountInKopiykas: payment.amountInKopiykas,
    confirmedAt: payment.paidAt,
    reference: payment.key,
    currency: "UAH",
    sandbox: false,
  }));
}

export function orderEventKeys(order, review) {
  const ttn = shipmentNumber(order);
  return [
    ...confirmedPrepayments(order, paymentEvents(review)).map(paymentEventKey),
    ...(ttn ? [shipmentPaymentEventKey(ttn)] : []),
  ];
}

export function reviewPreviewContext(order, review, operations = []) {
  const payments = paymentEvents(review);
  const keys = orderEventKeys(order, review);
  const ownOperation = (op) => String(op.orderId) === String(order._id);
  const relevant = operations.filter((op) => ownOperation(op) || op.eventKeys?.some((key) => keys.includes(key)));
  const duplicate = relevant.find((op) => ["issued", "issued_external"].includes(op.status));
  const issued = relevant.find((op) => ownOperation(op) && ["issued", "issued_external"].includes(op.status));
  const hold = relevant.find((op) => ["submission_unknown", "reconcile_required", "failed"].includes(op.status)) ??
    relevant.find((op) => op.status === "processing");
  const verifiedReceipt = review?.receipts?.find((row) => row.result === "verified" && row.scope === "final");
  const verifiedPrepayment = review?.receipts?.some((row) => row.result === "verified" && row.scope === "prepayment");
  const lastByScope = new Map();
  for (const row of review?.receipts ?? []) lastByScope.set(row.paymentKey || "final", row);
  const latest = lastByScope.get("final");
  const currentKeys = [...keys].sort();
  const hasUnverified = [...lastByScope.values()].some((row) => row.result === "unverified");
  const historyClear = !hasUnverified && latest?.result === "not_found" &&
    JSON.stringify(latest.coveredPaymentKeys) === JSON.stringify(currentKeys);
  return {
    verifiedPrepayments: payments,
    fiscalizationStatus: issued?.status ?? (verifiedReceipt ? "issued_external" : hold?.status ??
      (verifiedPrepayment || duplicate ? "needs_review" : historyClear ? "not_issued" :
        latest || hasUnverified ? "needs_review" : "unknown")),
    registeredPaymentEvent: Boolean(duplicate || verifiedReceipt),
    registeredFiscalNumber: issued?.fiscalNumber ?? verifiedReceipt?.fiscalNumber,
    registeredPrepaymentReceipt: Boolean(verifiedPrepayment),
    reservedOperation: relevant.some((op) => op.status === "not_issued"),
  };
}

export function prepareReviewChange({ action, input, order, review, tracking, actorId, now }) {
  const reviewer = { reviewedBy: actorId, reviewedAt: now };
  const payments = paymentEvents(review);
  const control = deriveNovaPoshtaPaymentControl(order, tracking, payments);
  const total = positiveKopiykas(order.totalPrice);
  const final = control.evidence?.amountInKopiykas;
  const confirmed = confirmedPrepayments(order, payments).reduce((sum, event) => sum + event.amountInKopiykas, 0);
  const settlement = total !== null && final != null && Number.isSafeInteger(confirmed)
    ? { fullAmountInKopiykas: total, prepaymentInKopiykas: confirmed, finalAmountInKopiykas: final } : null;

  if (action === "payment") {
    if (!settlement || !control.detected || new Date(input.paidAt) > new Date(control.evidence.receivedAt)) {
      throw new FiscalReviewError("Спочатку потрібні актуальні дані видачі й контролю оплати Нової пошти.", 409);
    }
    const key = JSON.stringify(input.paymentId
      ? [input.source, input.paymentId.toUpperCase()]
      : [String(order._id), input.method, input.paidAt, input.amountInKopiykas]);
    if (review?.payments?.some((payment) => payment.key === key ||
        (payment.method === input.method && new Date(payment.paidAt).toISOString() === input.paidAt &&
          payment.amountInKopiykas === input.amountInKopiykas && (!input.paymentId || !payment.paymentId)))) {
      throw new FiscalReviewError("Цю оплату вже внесено.", 409);
    }
    if (input.amountInKopiykas > total - final - confirmed) {
      throw new FiscalReviewError("Підтверджена передоплата перевищує поточну різницю між замовленням і післяплатою.", 409);
    }
    settlement.prepaymentInKopiykas += input.amountInKopiykas;
    return { fields: { payments: { ...input, key, ...reviewer } }, settlement };
  }

  const keys = orderEventKeys(order, review);
  if (input.scope === "prepayment" && !keys.some((key) => key === input.paymentKey && !key.startsWith("nova_poshta:"))) {
    throw new FiscalReviewError("Передоплату для звірки не знайдено.", 409);
  }
  const receiptKey = input.result === "verified" ? `${input.registerId}:${input.fiscalNumber}` : null;
  if (receiptKey && review?.receiptKeys?.includes(receiptKey)) {
    throw new FiscalReviewError("Цей чек уже зареєстровано у звірці.", 409);
  }
  const { paymentKey, ...receipt } = input;
  return {
    fields: {
      receipts: {
        ...receipt, ...(paymentKey && { paymentKey }),
        ...(input.result === "not_found" && { coveredPaymentKeys: [...keys].sort() }),
        ...reviewer,
      },
      ...(receiptKey && { receiptKeys: receiptKey }),
    },
    settlement,
  };
}

export function replayReview(review, requestId, action, input) {
  const entry = review?.journal?.find((row) => row.requestId === requestId);
  if (!entry) return false;
  if (entry.action !== action || JSON.stringify(entry.input) !== JSON.stringify(input)) {
    throw new FiscalReviewError("Ідентифікатор запиту вже використано для інших даних.", 409);
  }
  return true;
}
