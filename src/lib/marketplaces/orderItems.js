import { inspectSales } from "./rozetka/sales";
import { connectToDB } from "@/utils/database";

export async function attachOrderItemDetails(orders, shop) {
  if (!orders.some(({ items }) => items.length)) return orders;
  await connectToDB();
  const checkedOrders = await inspectSales(orders, {}, null, shop);

  return checkedOrders.map(({ order, lines }) => ({
    ...order,
    items: lines.map(({ item, product, size }) => ({
      ...item,
      productCode: product?.code ?? null,
      image: product?.small_image || product?.images?.[0] || item.image || null,
      size,
    })),
  }));
}
