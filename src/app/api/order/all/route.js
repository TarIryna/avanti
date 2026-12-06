import Order from "@/models/order";
import { connectToDB } from "@/utils/database";
import mongoose from "mongoose";

export const dynamic = "force-dynamic";

async function refreshDeliveryStatuses(orders) {
  const ordersByNumber = new Map();
  const documents = [];
  for (const order of orders) {
    const number = order.ttn?.IntDocNumber;
    if (!number) continue;
    const key = String(number);
    if (!ordersByNumber.has(key)) {
      ordersByNumber.set(key, []);
      documents.push({ DocumentNumber: key, Phone: order.delivery?.phone });
    }
    ordersByNumber.get(key).push(order);
  }
  if (!documents.length) return;

  const response = await fetch("https://api.novaposhta.ua/v2.0/json/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(5000),
    body: JSON.stringify({
      apiKey: process.env.NOVA_POSHTA_API_KEY,
      modelName: "TrackingDocument",
      calledMethod: "getStatusDocuments",
      methodProperties: { Documents: documents },
    }),
  });
  if (!response.ok) throw new Error(`Tracking API returned HTTP ${response.status}`);
  const result = await response.json();
  if (result.success === false || !Array.isArray(result.data)) {
    throw new Error("Tracking API did not return delivery statuses");
  }

  for (const item of result.data) {
    const matchingOrders = ordersByNumber.get(String(item?.Number));
    if (!matchingOrders || typeof item.Status !== "string") continue;
    const update = { deliveryStatus: item.Status };
    if (item.Status === "Відмова від отримання") update.status = "canceled";
    else if (item.LightReturnNumber) update.status = "returned";
    else if (item.Status === "Відправлення отримано") update.status = "success";

    const changed = matchingOrders.filter((order) =>
      order.deliveryStatus !== update.deliveryStatus || (update.status && order.status !== update.status)
    );
    if (!changed.length) continue;
    await Order.updateMany({ _id: { $in: changed.map((order) => order._id) } }, { $set: update });
    for (const order of changed) Object.assign(order, update);
  }
}

export const GET = async (request) => {
  try {
    await connectToDB();
    const userId = new URL(request.url).searchParams.get("userId");
    const filter = userId ? { creator: new mongoose.Types.ObjectId(userId) } : {};
    const orders = await Order.find(filter).sort({ createdAt: -1 }).lean();

    try {
      await refreshDeliveryStatuses(orders);
    } catch (error) {
      console.warn("Could not refresh order delivery statuses:", error.message);
    }

    return Response.json(orders);
  } catch (error) {
    console.error("Error fetching orders:", error);
    return Response.json({ error: "Не вдалося завантажити замовлення." }, { status: 500 });
  }
};
