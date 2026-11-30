import type { OnlineOrder } from "../onlineOrder";

type Money = string | number | null;

export interface RozetkaOrder {
  id: number;
  created: string;
  status: number;
  status_data?: { name_uk?: string; name_ua?: string; name?: string };
  amount?: Money;
  amount_with_discount?: Money;
  cost?: Money;
  cost_with_discount?: Money;
  payment?: {
    payment_method_name?: string;
    payment_type_title?: string;
  };
  prro?: {
    prro_receipt_status?: number | string | null;
    prro_receipt_fiscal_code?: string | number | null;
    prro_receipt_service_name?: string | null;
  } | null;
  purchases?: Array<{
    id: number;
    item_name?: string;
    item?: { article?: string | number; name_ua?: string; uploader_offer_id?: string | number };
    quantity?: Money;
    price?: Money;
    price_with_discount?: Money;
  }>;
  active_purchases?: RozetkaOrder["purchases"];
}

function numeric(value: Money | undefined): number | null {
  if (value == null || (typeof value === "string" && !value.trim())) return null;
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

export function mapRozetkaOrder(order: RozetkaOrder): OnlineOrder {
  const receipt = order.prro;
  const receiptStatus = receipt?.prro_receipt_status;
  const fiscalized = receiptStatus === 1 || receiptStatus === "1";
  return {
    source: "rozetka",
    id: String(order.id),
    createdAt: order.created,
    status: {
      id: order.status,
      label: order.status_data?.name_uk || order.status_data?.name_ua ||
        order.status_data?.name || `Статус ${order.status}`,
    },
    paymentMethod: order.payment?.payment_method_name || order.payment?.payment_type_title || null,
    fiscalReceipt: fiscalized || receiptStatus === 0 || receiptStatus === "0" ? {
      fiscalized,
      number: fiscalized ? String(receipt?.prro_receipt_fiscal_code ?? "").trim() || null : null,
      service: fiscalized ? receipt?.prro_receipt_service_name?.trim() || null : null,
    } : null,
    total: numeric(order.cost_with_discount) ?? numeric(order.cost) ??
      numeric(order.amount_with_discount) ?? numeric(order.amount),
    currency: "UAH",
    items: (order.purchases ?? []).map((purchase) => ({
      id: String(purchase.id),
      name: purchase.item?.name_ua || purchase.item_name || "Товар",
      sku: String(purchase.item?.article ?? "").trim() || null,
      ...(purchase.item?.uploader_offer_id != null && {
        offerId: String(purchase.item.uploader_offer_id).trim(),
      }),
      quantity: numeric(purchase.quantity),
      unitPrice: numeric(purchase.price_with_discount) ?? numeric(purchase.price),
    })),
  };
}
