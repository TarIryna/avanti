import type { OnlineOrderPage, OnlineOrderStatus } from "../onlineOrder";
import { mapRozetkaOrder, type RozetkaOrder } from "./mapper";

declare const process: {
  env: { ROZETKA_API_TOKEN?: string; ROZETKA_API_URL?: string };
};

if (typeof window !== "undefined") {
  throw new Error("The Rozetka API client must run on the server");
}

interface RozetkaResponse<T> {
  success: boolean;
  content?: T;
  errors?: { code?: number };
}

interface RozetkaOrderSearch {
  orders: RozetkaOrder[];
  _meta: { currentPage: number; pageCount: number; perPage: number; totalCount: number };
}

interface RozetkaSearchData {
  search_status: Array<{ id: number; name: string }>;
}

export class RozetkaApiError extends Error {
  constructor(readonly kind: "config" | "auth" | "upstream") {
    super(`Rozetka API: ${kind}`);
  }
}

type FiscalStatus = "0" | "1";

export async function searchCompletedRozetkaOrders(start: string, page: number, { id, fiscalStatus }: {
  id?: string;
  fiscalStatus?: FiscalStatus;
} = {}) {
  const query = new URLSearchParams({
    page: String(page),
    types: "3",
    created_from: start,
    expand: "active_purchases,status_data,payment,prro",
  });
  if (id) query.set("id", id);
  if (fiscalStatus !== undefined) query.set("prro_receipt_status", fiscalStatus);
  const result = await readRozetka<RozetkaOrderSearch>("/orders/search", query);
  if (!Array.isArray(result.orders) || !result._meta ||
      ![result._meta.currentPage, result._meta.pageCount].every(Number.isSafeInteger)) {
    throw new RozetkaApiError("upstream");
  }
  return {
    orders: result.orders.map((order) => mapRozetkaOrder({ ...order, purchases: order.active_purchases })),
    page: result._meta.currentPage,
    pageCount: result._meta.pageCount,
  };
}

async function readRozetka<T>(path: string, query?: URLSearchParams): Promise<T> {
  const token = process.env.ROZETKA_API_TOKEN?.trim();
  const apiUrl = process.env.ROZETKA_API_URL?.trim();
  if (!token || !apiUrl) throw new RozetkaApiError("config");

  let url: URL;
  try {
    const base = new URL(apiUrl);
    if (base.origin !== "https://api-seller.rozetka.com.ua" || base.username || base.password) {
      throw new Error("Invalid ROZETKA_API_URL");
    }
    url = new URL(path, base);
  } catch {
    throw new RozetkaApiError("config");
  }
  if (query) url.search = query.toString();

  let body: RozetkaResponse<T> | null;
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Language": "uk",
      },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401 || response.status === 403) throw new RozetkaApiError("auth");
    if (!response.ok) throw new RozetkaApiError("upstream");
    body = await response.json();
  } catch (error) {
    if (error instanceof RozetkaApiError) throw error;
    throw new RozetkaApiError("upstream");
  }

  if (body?.errors?.code === 5401 || body?.errors?.code === 5403) {
    throw new RozetkaApiError("auth");
  }
  if (body?.success !== true || !body.content) throw new RozetkaApiError("upstream");
  return body.content;
}

export async function searchRozetkaOrders(page: number, status?: number, fiscalStatus?: FiscalStatus): Promise<OnlineOrderPage> {
  const query = new URLSearchParams({
    page: String(page),
    types: "1",
    expand: "purchases,status_data,payment,prro",
  });
  if (status !== undefined) query.set("status", String(status));
  if (fiscalStatus !== undefined) query.set("prro_receipt_status", fiscalStatus);

  const [result, filters] = await Promise.all([
    readRozetka<RozetkaOrderSearch>("/orders/search", query),
    readRozetka<RozetkaSearchData>("/v1/orders/search-data"),
  ]);
  const meta = result._meta;
  if (!Array.isArray(result.orders) || !Array.isArray(filters.search_status) ||
      !meta || ![meta.currentPage, meta.pageCount, meta.perPage, meta.totalCount].every(Number.isSafeInteger)) {
    throw new RozetkaApiError("upstream");
  }

  const orders = result.orders.map(mapRozetkaOrder);
  const statuses = new Map<OnlineOrderStatus["id"], OnlineOrderStatus>(
    filters.search_status.map(({ id, name }) => [id, { id, label: name }]),
  );
  for (const order of orders) {
    if (!statuses.has(order.status.id)) statuses.set(order.status.id, order.status);
  }
  return {
    orders,
    statuses: [...statuses.values()].sort((a, b) => a.label.localeCompare(b.label, "uk")),
    pagination: {
      page: meta.currentPage,
      pageCount: meta.pageCount,
      pageSize: meta.perPage,
      totalCount: meta.totalCount,
    },
  };
}
