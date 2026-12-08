import { getServerSession } from "next-auth";
import { adminEmails } from "@/components/Admin/constants";
import { authOptions } from "@/lib/auth";
import { shipmentNumber } from "@/lib/fiscalization/novaPoshtaPaymentControl";
import { FiscalReviewError, parseReviewRequest, replayReview } from "@/lib/fiscalization/reviewLogic";
import { saveFiscalReview } from "@/lib/fiscalization/reviewStore";
import { loadWebsiteTracking } from "@/lib/fiscalization/websiteTracking";
import { getSectionAccess } from "@/lib/sectionAccess";
import FiscalOrderReview from "@/models/fiscalOrderReview";
import Order from "@/models/order";
import { connectToDB } from "@/utils/database";

const headers = { "Cache-Control": "private, no-store" };
const objectId = /^[a-f0-9]{24}$/i;
const reply = (body, status = 200) => Response.json(body, { status, headers });

export async function POST(request, { params }) {
  const session = await getServerSession(authOptions);
  const access = await getSectionAccess(adminEmails, session);
  if (access !== "allowed" || !objectId.test(session?.user?.id ?? "")) {
    return reply({ error: "Немає доступу до збереження звірки." }, access === "unauthenticated" ? 401 : 403);
  }
  const { id, action } = await params;
  if (!objectId.test(id) || !["payment", "receipt"].includes(action)) {
    return reply({ error: "Замовлення або дію не знайдено." }, 404);
  }
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) {
    return reply({ error: "Недійсне джерело запиту." }, 403);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "Очікуються дані JSON." }, 415);
  }

  try {
    const { requestId, input } = parseReviewRequest(action, await request.json().catch(() => null));
    await connectToDB();
    const existing = await FiscalOrderReview.findOne({ orderId: id }).select("journal").lean();
    if (replayReview(existing, requestId, action, input)) return reply({ saved: true, repeated: true });

    const order = await Order.findOne({ _id: id, status: "success" })
      .select("status totalPrice payment ttn.IntDocNumber delivery.ttn delivery.phone").lean();
    if (!order) return reply({ error: "Успішне замовлення не знайдено." }, 404);
    const rows = await loadWebsiteTracking([order]);
    const tracking = rows.get(shipmentNumber(order));
    const result = await saveFiscalReview({ order, action, input, requestId, tracking, actorId: session.user.id });
    return reply({ saved: true, ...result }, result.repeated ? 200 : 201);
  } catch (error) {
    if (error instanceof FiscalReviewError) return reply({ error: error.message }, error.status);
    console.error("Could not save fiscal review:", error.name, error.code ?? "");
    return reply({ error: "Не вдалося зберегти звірку." }, 500);
  }
}
