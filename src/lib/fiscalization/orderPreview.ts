import { checkFiscalizationEligibility, positiveKopiykas } from "./eligibility";
import { confirmedPrepayments, deriveNovaPoshtaPaymentControl, shipmentNumber } from "./novaPoshtaPaymentControl";
import type { ShipmentOrder } from "./novaPoshtaPaymentControl";
import type {
  FiscalReceiptItem,
  FiscalizationBlocker,
  FiscalizationEligibilityContext,
  FiscalizationOrder,
  PaymentEvent,
} from "./types";

type WebsiteOrderItem = NonNullable<FiscalizationOrder["items"]>[number] & {
  code?: number | null;
  product?: { name?: string | null } | null;
};

export interface WebsiteOrder extends Omit<ShipmentOrder, "items"> {
  _id: { toString(): string };
  orderId?: string | null;
  createdAt?: Date | string | null;
  items?: readonly (WebsiteOrderItem | null)[] | null;
}

type PreviewItem = { [Field in keyof FiscalReceiptItem]: FiscalReceiptItem[Field] | null } & {
  nameSource: "catalog" | null;
};
type VerifiedContext = Omit<FiscalizationEligibilityContext, "source" | "novaPoshtaPaymentControl">;
type PreviewOptions = VerifiedContext & {
  tracking?: Record<string, unknown>;
  verifiedPrepayment?: PaymentEvent | null;
  verifiedPrepayments?: readonly PaymentEvent[];
  requirePaymentControl?: boolean;
};

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function buildReceiptPreview(
  order: WebsiteOrder,
  context: VerifiedContext = {},
  paymentControl = false,
) {
  const paymentMethod = paymentControl ? "cash_on_delivery" : order.payment?.method === "liqpay" ? "liqpay" :
    context.managerPayment?.method ?? order.payment?.method ?? null;
  const items = (Array.isArray(order.items) ? order.items : []).map((item): PreviewItem => {
    const name = text(item?.product?.name);
    const code = item?.code;
    const quantity = item?.quantity;
    const validQuantity = typeof quantity === "number" && Number.isSafeInteger(quantity) && quantity > 0
      ? quantity : null;
    const unitPriceInKopiykas = positiveKopiykas(item?.price);
    const total = validQuantity !== null && unitPriceInKopiykas !== null
      ? validQuantity * unitPriceInKopiykas : null;
    return {
      code: typeof code === "number" && Number.isSafeInteger(code) && code > 0 ? String(code) : null,
      name,
      nameSource: name === null ? null : "catalog",
      quantity: validQuantity,
      unitPriceInKopiykas,
      discountInKopiykas: null,
      totalInKopiykas: Number.isSafeInteger(total) ? total : null,
    };
  });
  return {
    orderId: String(order._id),
    orderNumber: text(order.orderId),
    source: "avanti" as const,
    items,
    paymentMethod,
    totalInKopiykas: positiveKopiykas(order.totalPrice),
    fopId: text(context.fopId),
  };
}

type PreviewBlocker = FiscalizationBlocker | "item_name_missing" | "item_code_missing" |
  NonNullable<ReturnType<typeof deriveNovaPoshtaPaymentControl>["reason"]>;

// Context may only come from verified server sources. Order.check can contain
// arbitrary manual input, so it cannot establish whether a receipt was issued.
export function previewWebsiteOrder(order: WebsiteOrder, options: PreviewOptions = {}) {
  const { tracking, verifiedPrepayment, verifiedPrepayments = [], requirePaymentControl, ...context } = options;
  const manual = verifiedPrepayment ? [...verifiedPrepayments, verifiedPrepayment] : verifiedPrepayments;
  const control = deriveNovaPoshtaPaymentControl(order, tracking, manual);
  const receipt = buildReceiptPreview(order, context, control.detected);
  const hasAttachedCheck = text(order.check) !== null;
  const verifiedReceipt = text(context.registeredFiscalNumber) !== null;
  const fiscalizationStatus = verifiedReceipt && context.fiscalizationStatus !== "issued"
    ? "issued_external"
    : hasAttachedCheck && context.fiscalizationStatus === "not_issued" ? "unknown" :
      context.fiscalizationStatus ?? "unknown";
  const result = checkFiscalizationEligibility(order, {
    ...context,
    source: receipt.source,
    fiscalizationStatus,
    novaPoshtaPaymentControl: control.event,
  });
  const reasons = new Set<PreviewBlocker>(result.reasons);
  const requiresControl = requirePaymentControl || (order.payment?.method !== "liqpay" && !context.managerPayment) ||
    (control.evidence?.amountInKopiykas ?? 0) > 0 || control.reason === "np_shipment_excluded";
  if (requiresControl && control.reason !== null) reasons.add(control.reason);
  if (receipt.items.some((item) => item.name === null)) reasons.add("item_name_missing");
  if (receipt.items.some((item) => item.code === null)) reasons.add("item_code_missing");

  const prepayments = confirmedPrepayments(order, manual);
  const confirmed = prepayments.reduce((sum, payment) => sum + payment.amountInKopiykas, 0);
  const full = receipt.totalInKopiykas;
  const final = control.evidence?.amountInKopiykas ?? null;
  const difference = full !== null && final !== null ? full - final : null;
  const verifiedAmount = control.event !== null;
  const commentAmount = verifiedAmount ? confirmed : difference;
  const comment = control.detected && final !== null && commentAmount !== null && commentAmount >= 0
    ? paymentComment(commentAmount, final) : null;

  return {
    id: receipt.orderId,
    orderNumber: receipt.orderNumber,
    createdAt: order.createdAt ?? null,
    ttn: shipmentNumber(order),
    fiscalizationStatus,
    hasAttachedCheck,
    paymentControl: control.evidence ? {
      ...control.evidence,
      detected: control.detected,
      amountVerified: verifiedAmount,
      prepaymentAmountInKopiykas: control.event?.prepaymentAmountInKopiykas ?? null,
    } : null,
    settlement: {
      fullAmountInKopiykas: full,
      finalAmountInKopiykas: final,
      suggestedPrepaymentInKopiykas: difference,
      prepaymentInKopiykas: Number.isSafeInteger(confirmed) ? confirmed : null,
      prepayments,
      proposedComment: verifiedAmount ? null : comment,
    },
    eligibility: { eligible: reasons.size === 0, reasons: [...reasons] },
    receipt: { ...receipt, registerId: text(context.registerId), comment: verifiedAmount ? comment : null },
  };
}

const uah = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });

function paymentComment(advance: number, final: number) {
  const money = (cents: number) => `${uah.format(cents / 100).replace(/\s/g, " ")} грн`;
  return advance > 0 ? `Передоплата ${money(advance)} + NovaPay ${money(final)}` :
    `Післяплата NovaPay ${money(final)}`;
}
