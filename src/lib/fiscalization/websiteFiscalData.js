import FiscalOperation from "@/models/fiscalOperation";
import FiscalOrderReview from "@/models/fiscalOrderReview";
import Order from "@/models/order";
import Product from "@/models/product";
import { orderEventKeys } from "./reviewLogic";
import { loadWebsiteTracking } from "./websiteTracking";

export function websiteFiscalOrderQuery(filter) {
  return Order.find(filter)
    .select("orderId status createdAt totalPrice items.product items.code items.price items.quantity payment check ttn.IntDocNumber delivery.ttn delivery.phone")
    .populate({ path: "items.product", model: Product, select: "name -_id" });
}

export async function loadWebsiteFiscalEvidence(orders) {
  const ids = orders.map((order) => order._id);
  const [tracking, reviewRows] = await Promise.all([
    loadWebsiteTracking(orders),
    ids.length ? FiscalOrderReview.find({ orderId: { $in: ids } }).select("orderId payments receipts").lean() : [],
  ]);
  const reviews = new Map(reviewRows.map((review) => [String(review.orderId), review]));
  const eventKeys = [...new Set(orders.flatMap((order) => orderEventKeys(order, reviews.get(String(order._id)))))];
  const operations = ids.length ? await FiscalOperation.find({
    source: "avanti", kind: "sale",
    $or: [{ orderId: { $in: ids } }, { eventKeys: { $in: eventKeys } }],
  }).select("orderId eventKeys status fiscalNumber").lean() : [];
  return { tracking, reviews, operations };
}
