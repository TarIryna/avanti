import type { OnlineOrderSource } from "../marketplaces/onlineOrder";

// The first two methods are stored in Order.payment.method. The others describe
// a verified settlement for an order placed through a manager.
export type PaymentMethod = "manager" | "liqpay" | "cash_on_delivery" | "bank_transfer" | "cash" | "card";
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed" | "refunded";
export type SettlementMethod = Exclude<PaymentMethod, "manager">;

export type FiscalizationStatus =
  | "unknown"
  | "needs_review"
  | "not_issued"
  | "processing"
  | "issued"
  | "issued_external"
  | "failed"
  | "submission_unknown"
  | "reconcile_required";

export interface PaymentEvent {
  method: SettlementMethod;
  status: PaymentStatus;
  amountInKopiykas: number;
  currency: "UAH";
  confirmedAt: string | Date;
  reference: string;
  sandbox: boolean;
}

export interface NovaPoshtaPaymentControl {
  payment: PaymentEvent & { method: "cash_on_delivery" };
  prepaymentAmountInKopiykas: number | null;
  prepaymentMethods?: readonly SettlementMethod[];
}

export interface FiscalReceiptItem {
  code: string;
  name: string;
  quantity: number;
  unitPriceInKopiykas: number;
  discountInKopiykas: number;
  totalInKopiykas: number;
}

export interface FiscalReceiptData {
  source: OnlineOrderSource;
  orderId: string;
  fopId: string;
  registerId: string;
  idempotencyKey: string;
  currency: "UAH";
  items: readonly FiscalReceiptItem[];
  payment: PaymentEvent;
  totalInKopiykas: number;
}

export interface FiscalOperationPayment {
  eventKey: string;
  method: SettlementMethod;
  role: "prepayment" | "final";
  amountInKopiykas: number;
  paidAt: string;
  reference: string;
}

export interface FiscalOperationSnapshot {
  operationId: string;
  orderId: string;
  orderNumber: string | null;
  source: "avanti";
  shopId: 6;
  fopId: string;
  registerId: string;
  ttn: string;
  shipmentReceivedAt: string;
  currency: "UAH";
  fullAmountInKopiykas: number;
  prepaymentInKopiykas: number;
  finalAmountInKopiykas: number;
  items: readonly Readonly<Omit<FiscalReceiptItem, "discountInKopiykas"> & {
    discountInKopiykas: number | null;
    nameSource: "catalog";
  }>[];
  payments: readonly Readonly<FiscalOperationPayment>[];
  comment: string;
}

export interface PreparedFiscalOperation {
  source: "avanti";
  orderId: string;
  kind: "sale";
  idempotencyKey: string;
  eventKeys: readonly string[];
  fopId: string;
  registerId: string;
  snapshot: Readonly<FiscalOperationSnapshot>;
  status: "not_issued";
  createdBy: string;
}

export type FiscalizationResult =
  | { status: "issued"; fiscalNumber: string; providerReceiptId: string }
  | { status: "failed" | "reconcile_required"; code: string; message: string };

export interface FiscalizationProvider {
  issueReceipt(receipt: FiscalReceiptData): Promise<FiscalizationResult>;
}

// Read-only projection of existing Order fields. Missing fields are possible
// in historical records, particularly when reading with Mongoose lean().
export interface FiscalizationOrder {
  status?: string | null;
  items?: readonly ({ quantity?: number | null; price?: number | null } | null)[] | null;
  totalPrice?: number | null;
  check?: string | null;
  payment?: {
    method?: Extract<PaymentMethod, "manager" | "liqpay"> | null;
    status?: PaymentStatus | null;
    amount?: number | null;
    currency?: string | null;
    sandbox?: boolean | null;
    providerOrderId?: string | null;
    providerPaymentId?: string | null;
    providerStatus?: string | null;
    paidAt?: string | Date | null;
  } | null;
}

export interface FiscalizationEligibilityContext {
  source: OnlineOrderSource;
  fopId?: string | null;
  registerId?: string | null;
  requireRegister?: boolean;
  // Only set not_issued when a trusted workflow has established that no
  // receipt exists. An empty Order.check alone provides no such evidence.
  fiscalizationStatus?: FiscalizationStatus | null;
  registeredFiscalNumber?: string | null;
  registeredPaymentEvent?: boolean;
  registeredPrepaymentReceipt?: boolean;
  reservedOperation?: boolean;
  managerPayment?: PaymentEvent | null;
  novaPoshtaPaymentControl?: NovaPoshtaPaymentControl | null;
  paymentRules?: Partial<Record<SettlementMethod, "required" | "not_required">>;
}

export type FiscalizationBlocker =
  | "unsupported_source"
  | "order_status_ineligible"
  | "payment_method_unknown"
  | "payment_unconfirmed"
  | "sandbox_payment"
  | "payment_amount_mismatch"
  | "payment_rule_undefined"
  | "fiscalization_not_required"
  | "items_missing"
  | "item_quantity_invalid"
  | "item_price_invalid"
  | "order_total_invalid"
  | "order_total_mismatch"
  | "receipt_already_registered"
  | "prepayment_receipt_registered"
  | "operation_already_reserved"
  | "receipt_history_unknown"
  | "fiscalization_in_progress"
  | "fiscalization_reconciliation_required"
  | "seller_missing"
  | "register_missing";

export type FiscalizationEligibilityResult =
  | { eligible: true; reasons: []; payment: PaymentEvent; totalInKopiykas: number }
  | { eligible: false; reasons: [FiscalizationBlocker, ...FiscalizationBlocker[]] };
