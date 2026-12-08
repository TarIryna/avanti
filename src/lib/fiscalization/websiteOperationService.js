import { adminEmails } from "@/components/Admin/constants";
import { getSectionAccess } from "@/lib/sectionAccess";
import { connectToDB } from "@/utils/database";
import { shipmentNumber } from "./novaPoshtaPaymentControl";
import { prepareFiscalOperation } from "./prepareOperation";
import { reviewPreviewContext } from "./reviewLogic";
import { websiteFiscalizationConfig } from "./websiteConfig";
import { loadWebsiteFiscalEvidence, websiteFiscalOrderQuery } from "./websiteFiscalData";

const objectId = /^[a-f0-9]{24}$/i;
const batchLimit = 100;

export async function dryRunWebsiteFiscalOperations(session, orderIds) {
  const access = await getSectionAccess(adminEmails, session);
  const actorId = session?.user?.id;
  if (access !== "allowed" || typeof actorId !== "string" || !objectId.test(actorId)) {
    return { status: access === "unauthenticated" ? 401 : 403, error: "Немає доступу до підготовки операцій." };
  }
  if (!Array.isArray(orderIds) || !orderIds.length || orderIds.length > batchLimit ||
      orderIds.some((id) => typeof id !== "string" || !objectId.test(id))) {
    return { status: 400, error: `Виберіть від 1 до ${batchLimit} замовлень.` };
  }
  const ids = [...new Set(orderIds.map((id) => id.toLowerCase()))];
  await connectToDB();
  const orders = await websiteFiscalOrderQuery({ _id: { $in: ids } }).lean();
  const byId = new Map(orders.map((order) => [String(order._id), order]));
  const { tracking, reviews, operations } = await loadWebsiteFiscalEvidence(orders);
  const config = websiteFiscalizationConfig();
  const claimedEvents = new Set();
  const collisions = new Set();
  const results = ids.map((id) => {
    const order = byId.get(id);
    if (!order) return { orderId: id, prepared: false, reasons: ["order_not_found"] };

    const result = prepareFiscalOperation(order, {
      ...config, ...reviewPreviewContext(order, reviews.get(id), operations),
      tracking: tracking.get(shipmentNumber(order)),
    }, actorId);
    if (result.prepared) {
      for (const key of result.operation.eventKeys) {
        if (claimedEvents.has(key)) collisions.add(key);
        claimedEvents.add(key);
      }
    }
    return { orderId: id, ...result };
  });
  return {
    status: 200,
    results: results.map((result) => result.prepared && result.operation.eventKeys.some((key) => collisions.has(key))
      ? { orderId: result.orderId, prepared: false, reasons: ["duplicate_payment_event"] }
      : result),
  };
}
