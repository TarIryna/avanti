import { shopEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import { connectToDB } from "@/utils/database";
import { searchCompletedRozetkaOrders } from "@/lib/marketplaces/rozetka/client";
import { inspectSales, recordSale, SaleConflict, saleKey, salesLedger } from "@/lib/marketplaces/rozetka/sales";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(body, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

async function rejectUnauthorized() {
  const access = await getSectionAccess(shopEmails);
  if (access !== "allowed") return json({ error: "Немає доступу." }, access === "unauthenticated" ? 401 : 403);
}

function validDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function GET(request) {
  const denied = await rejectUnauthorized();
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const start = searchParams.get("start");
  const page = Number(searchParams.get("page") ?? 1);
  const fiscalStatus = searchParams.get("prro_receipt_status") ?? undefined;
  if (fiscalStatus !== undefined && fiscalStatus !== "0" && fiscalStatus !== "1") {
    return json({ error: "Некоректний статус фіскалізації." }, 400);
  }
  if (!validDate(start) || !Number.isSafeInteger(page) || page < 1) {
    return json({ error: "Вкажіть коректну дату початку та сторінку." }, 400);
  }
  try {
    const result = await searchCompletedRozetkaOrders(start, page, { fiscalStatus });
    await connectToDB();
    const [checks, recorded] = await Promise.all([
      inspectSales(result.orders),
      salesLedger().find({ _id: { $in: result.orders.map(({ id }) => saleKey(id)) } }).toArray(),
    ]);
    const byId = new Map(recorded.map((row) => [row._id, row]));
    return json({
      page: result.page,
      pageCount: result.pageCount,
      orders: checks.map(({ order, lines }) => {
        const record = byId.get(saleKey(order.id));
        return {
          ...order,
          recorded: record ? (record.previouslyRecorded ? "manual" : "posted") : null,
          lines: lines.map(({ item, product, options, size, issue }) => ({
            ...item,
            productCode: product?.code ?? null,
            image: product?.small_image || product?.images?.[0] || null,
            options, size, issue,
          })),
        };
      }),
    });
  } catch {
    return json({ error: "Не вдалося завантажити завершені замовлення." }, 502);
  }
}

export async function POST(request) {
  const denied = await rejectUnauthorized();
  if (denied) return denied;
  const contentType = request.headers.get("content-type")?.split(";")[0].trim();
  const fetchSite = request.headers.get("sec-fetch-site");
  if (contentType !== "application/json" || (fetchSite && fetchSite !== "same-origin")) {
    return json({ error: "Некоректний запит." }, 400);
  }
  const input = await request.json().catch(() => null);
  if (!input || typeof input.id !== "string" || !/^[1-9]\d{0,15}$/.test(input.id) ||
      !validDate(input.start) || !["post", "previously-recorded"].includes(input.action)) {
    return json({ error: "Некоректні дані замовлення." }, 400);
  }
  const selections = input.selections ?? {};
  if (typeof selections !== "object" || Array.isArray(selections) ||
      Object.values(selections).some((value) => typeof value !== "string")) {
    return json({ error: "Некоректні розміри." }, 400);
  }
  try {
    const result = await searchCompletedRozetkaOrders(input.start, 1, { id: input.id });
    const order = result.orders.find(({ id }) => id === input.id);
    if (!order) return json({ error: "Завершене замовлення не знайдено за цей період." }, 404);
    await connectToDB();
    await recordSale(order, selections, input.action === "previously-recorded");
    return json({ success: true });
  } catch (error) {
    if (error instanceof SaleConflict) return json({ error: error.message }, 409);
    return json({ error: "Не вдалося провести замовлення. Оновіть список і перевірте стан." }, 502);
  }
}
