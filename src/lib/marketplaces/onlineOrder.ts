export type OnlineOrderSource = "rozetka" | "prom" | "avanti";

export interface OnlineOrderStatus {
  id: number | string;
  label: string;
}

export interface OnlineOrderItem {
  id: string;
  name: string;
  sku: string | null;
  offerId?: string;
  image?: string | null;
  quantity: number | null;
  unitPrice: number | null;
}

export interface OnlineOrder {
  source: OnlineOrderSource;
  id: string;
  createdAt: string;
  status: OnlineOrderStatus;
  paymentMethod: string | null;
  fiscalReceipt?: {
    fiscalized: boolean;
    number: string | null;
    service: string | null;
  } | null;
  total: number | null;
  currency: string;
  items: OnlineOrderItem[];
}

export interface OnlineOrderPage {
  orders: OnlineOrder[];
  statuses: OnlineOrderStatus[];
  pagination: {
    page: number;
    pageCount: number;
    pageSize: number;
    totalCount: number;
  };
}
