import type { OnlineOrder, OnlineOrderStatus } from "../onlineOrder";

declare const process: {
  env: { PROM_API_URL?: string; PROM_API_TOKEN?: string };
};

if (typeof window !== "undefined") throw new Error("The Prom API client must run on the server");

interface PromOrder {
  id: number;
  date_created: string;
  status: string;
  status_name?: string;
  price?: string;
  full_price?: string;
  payment_option?: { name?: string };
  products?: Array<{
    id: number;
    external_id?: string | number | null;
    sku?: string | null;
    name: string;
    quantity?: number;
    price?: number | string;
    image?: string;
  }>;
}

export class PromApiError extends Error {
  constructor(readonly kind: "config" | "auth" | "upstream") {
    super(`Prom API: ${kind}`);
  }
}

function price(value: number | string | undefined): number | null {
  const plain = String(value ?? "").replace(/\s+/g, "").replace(/(?:грн\.?|UAH)$/iu, "").replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(plain)) return null;
  const amount = Number(plain);
  return Number.isFinite(amount) ? amount : null;
}

function productImage(value?: string) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.origin === "https://images.prom.ua" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

function mapOrder(order: PromOrder): OnlineOrder {
  return {
    source: "prom",
    id: String(order.id),
    createdAt: order.date_created,
    status: { id: order.status, label: order.status_name || order.status },
    paymentMethod: order.payment_option?.name || null,
    total: price(order.full_price) ?? price(order.price),
    currency: "UAH",
    items: (order.products ?? []).map((item) => ({
      id: String(item.id),
      name: item.name,
      sku: item.sku?.trim() || null,
      offerId: String(item.external_id ?? "").trim() || undefined,
      image: productImage(item.image),
      quantity: price(item.quantity),
      unitPrice: price(item.price),
    })),
  };
}

async function requestProm<T>(path: string, query?: URLSearchParams, body?: object): Promise<T> {
  const token = process.env.PROM_API_TOKEN?.trim();
  if (!token) throw new PromApiError("config");
  let url: URL;
  try {
    const base = new URL(process.env.PROM_API_URL?.trim() || "https://my.prom.ua/api/v1");
    if (base.origin !== "https://my.prom.ua" || base.pathname.replace(/\/$/, "") !== "/api/v1" ||
        base.username || base.password || base.search || base.hash) throw new Error("Invalid PROM_API_URL");
    url = new URL(`/api/v1/${path}`, base);
  } catch {
    throw new PromApiError("config");
  }
  if (query) url.search = query.toString();
  try {
    const response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "X-LANGUAGE": "uk",
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 401 || response.status === 403) throw new PromApiError("auth");
    if (!response.ok) throw new PromApiError("upstream");
    return await response.json();
  } catch (error) {
    if (error instanceof PromApiError) throw error;
    throw new PromApiError("upstream");
  }
}

export async function changePromOrderStatus(id: number, currentStatus: string, nextStatus: string) {
  const path = `orders/${id}`;
  const before = await requestProm<{ order: PromOrder }>(path);
  if (before?.order?.id !== id || typeof before.order.status !== "string") throw new PromApiError("upstream");
  if (before.order.status !== currentStatus) return false;
  await requestProm("orders/set_status", undefined, { ids: [id], status: nextStatus });
  const after = await requestProm<{ order: PromOrder }>(path);
  if (after?.order?.id !== id || after.order.status !== nextStatus) throw new PromApiError("upstream");
  return true;
}

export async function searchPromOrders(status?: string, cursor?: number) {
  const pageSize = 20;
  const query = new URLSearchParams({ limit: String(pageSize + 1), sort_dir: "desc" });
  if (status) query.set("status", status);
  if (cursor !== undefined) query.set("last_id", String(cursor));
  const [result, options] = await Promise.all([
    requestProm<{ orders: PromOrder[] }>("orders/list", query),
    requestProm<{ order_status_options: Array<{ name: string; title: string }> }>("order_status_options/list"),
  ]);
  if (!Array.isArray(result?.orders) || !Array.isArray(options?.order_status_options)) {
    throw new PromApiError("upstream");
  }
  const orders = result.orders.slice(0, pageSize).map(mapOrder);
  const statuses: OnlineOrderStatus[] = options.order_status_options.map(({ name, title }) => ({ id: name, label: title }));
  return { orders, statuses, nextCursor: result.orders.length > pageSize ? orders[orders.length - 1].id : null };
}
