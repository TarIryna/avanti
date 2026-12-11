import Order from "@/models/order";
import { connectToDB } from "@/utils/database";
import mongoose from "mongoose";
import { getTrackingStatusDocuments } from "@/lib/novaposhta/tracking";
import { adminEmails } from "@/components/Admin/constants";
import { denyApiAccess, denyOtherUser } from "@/lib/sectionAccess";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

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
  for (const item of await getTrackingStatusDocuments(documents)) {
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
  const userId = new URL(request.url).searchParams.get("userId");
  const session = await getServerSession(authOptions);
  const denial = userId === null
    ? await denyApiAccess(adminEmails, session)
    : await denyOtherUser(userId, session);
  if (denial) return denial;

  try {
    await connectToDB();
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
