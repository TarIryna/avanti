import { getServerSession } from "next-auth";
import { adminEmails } from "@/components/Admin/constants";
import { shopEmails } from "@/data/emails";
import { previewWebsiteOrder } from "@/lib/fiscalization/orderPreview";
import { shipmentNumber } from "@/lib/fiscalization/novaPoshtaPaymentControl";
import { paymentEventKey, reviewPreviewContext } from "@/lib/fiscalization/reviewLogic";
import { websiteFiscalizationConfig } from "@/lib/fiscalization/websiteConfig";
import { loadWebsiteFiscalEvidence, websiteFiscalOrderQuery } from "@/lib/fiscalization/websiteFiscalData";
import { getSectionAccess } from "@/lib/sectionAccess";
import { authOptions } from "@/lib/auth";
import Order from "@/models/order";
import { connectToDB } from "@/utils/database";

export const dynamic = "force-dynamic";

const dayInMs = 86_400_000;
const kyivTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Kyiv", timeZoneName: "longOffset",
});
const noStore = { "Cache-Control": "private, no-store" };

function calendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function kyivMidnight(date) {
  const localOffset = kyivTime.formatToParts(date).find(({ type }) => type === "timeZoneName").value;
  const [, sign, hours, minutes, seconds = 0] = /^GMT([+-])(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(localOffset);
  const offset = (Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)) * 1000;
  return new Date(date.getTime() - (sign === "+" ? offset : -offset));
}

export async function GET(request) {
  const session = await getServerSession(authOptions);
  const access = await getSectionAccess([...shopEmails, ...adminEmails], session);
  if (access !== "allowed") {
    return Response.json({ error: "Немає доступу до звіту." }, {
      status: access === "unauthenticated" ? 401 : 403, headers: noStore,
    });
  }

  const params = new URL(request.url).searchParams;
  const start = params.get("start");
  const end = params.get("end");
  const from = start !== null ? calendarDate(start) : null;
  const through = end !== null ? calendarDate(end) : null;
  const page = Number(params.get("page") ?? 1);
  const pageSize = Number(params.get("pageSize") ?? 20);
  const skip = (page - 1) * pageSize;
  if ((start !== null && !from) || (end !== null && !through) || (from && through && from > through) ||
      !Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) ||
      pageSize < 1 || pageSize > 100 || !Number.isSafeInteger(skip)) {
    return Response.json({ error: "Некоректний період або номер сторінки." }, { status: 400, headers: noStore });
  }

  try {
    const filter = { status: "success" };
    if (from || through) {
      filter.createdAt = {
        ...(from && { $gte: kyivMidnight(from) }),
        ...(through && { $lt: kyivMidnight(new Date(through.getTime() + dayInMs)) }),
      };
    }

    await connectToDB();
    const [orders, totalCount] = await Promise.all([
      websiteFiscalOrderQuery(filter)
        .sort({ createdAt: -1, _id: -1 }).skip(skip).limit(pageSize).lean(),
      Order.countDocuments(filter),
    ]);
    const { tracking, reviews, operations } = await loadWebsiteFiscalEvidence(orders);
    const config = websiteFiscalizationConfig();
    return Response.json({
      canReview: /^[a-f0-9]{24}$/i.test(session?.user?.id ?? "") &&
        await getSectionAccess(adminEmails, session) === "allowed",
      orders: orders.map((order) => {
        const review = reviews.get(String(order._id));
        const preview = previewWebsiteOrder(order, {
          ...config, ...reviewPreviewContext(order, review, operations), requirePaymentControl: true,
          tracking: tracking.get(shipmentNumber(order)),
        });
        return {
          ...preview,
          attachedCheck: order.check || null,
          settlement: {
            ...preview.settlement,
            prepayments: preview.settlement.prepayments.map((event) => ({
              key: paymentEventKey(event), method: event.method,
              amountInKopiykas: event.amountInKopiykas, paidAt: event.confirmedAt,
            })),
          },
          receipts: (review?.receipts ?? []).map(({ result, scope, fiscalNumber, registerId, registeredAt, source, url }) => (
            { result, scope, fiscalNumber, registerId, registeredAt, source, url }
          )),
        };
      }),
      pagination: { page, pageSize, totalCount, pageCount: Math.ceil(totalCount / pageSize) },
    }, { headers: noStore });
  } catch (error) {
    console.error("Could not load fiscalization previews:", error.message);
    return Response.json({ error: "Не вдалося завантажити замовлення." }, { status: 500, headers: noStore });
  }
}
