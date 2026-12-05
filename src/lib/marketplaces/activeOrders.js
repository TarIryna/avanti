import { attachOrderItemDetails } from "./orderItems";
import { searchPromOrders } from "./prom/client";
import { searchRozetkaOrders } from "./rozetka/client";

async function loadRozetkaGroup(type) {
  const orders = [];
  let page = 1;
  let pageCount;
  do {
    const result = await searchRozetkaOrders(page, undefined, undefined, type);
    if (result.pagination.page !== page && result.pagination.pageCount > 0) {
      throw new Error("Unexpected Rozetka order page");
    }
    orders.push(...result.orders);
    pageCount = result.pagination.pageCount;
  } while (++page <= pageCount);
  return orders;
}

async function loadPromStatus(status) {
  const orders = [];
  let cursor;
  do {
    const result = await searchPromOrders(status, cursor);
    orders.push(...result.orders.filter((order) => order.status.id === status));
    if (result.nextCursor == null) break;
    const nextCursor = Number(result.nextCursor);
    if (!Number.isSafeInteger(nextCursor) || nextCursor <= 0 || (cursor && nextCursor >= cursor)) {
      throw new Error("Unexpected Prom order cursor");
    }
    cursor = nextCursor;
  } while (true);
  return orders;
}

function uniqueOrders(groups) {
  return [...new Map(groups.flat().map((order) => [order.id, order])).values()];
}

export async function loadActiveRozetkaOrders() {
  const groups = await Promise.all([loadRozetkaGroup("4"), loadRozetkaGroup("2")]);
  return attachOrderItemDetails(uniqueOrders(groups), 4);
}

export async function loadActivePromOrders() {
  const groups = await Promise.all([loadPromStatus("pending"), loadPromStatus("received")]);
  return attachOrderItemDetails(uniqueOrders(groups), 5);
}
