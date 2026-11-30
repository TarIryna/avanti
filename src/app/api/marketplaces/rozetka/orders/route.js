import { shopEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import { RozetkaApiError, searchRozetkaOrders } from "@/lib/marketplaces/rozetka/client";
import { attachOrderItemDetails } from "@/lib/marketplaces/orderItems";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

function positiveInteger(value) {
  if (!/^[1-9]\d*$/.test(value ?? "")) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : null;
}

export async function GET(request) {
  const access = await getSectionAccess(shopEmails);
  if (access === "unauthenticated") return json({ error: "Увійдіть до свого облікового запису." }, 401);
  if (access !== "allowed") return json({ error: "У вас немає доступу до замовлень." }, 403);

  const { searchParams } = new URL(request.url);
  const page = positiveInteger(searchParams.get("page") ?? "1");
  const rawStatus = searchParams.get("status");
  const status = rawStatus === null ? undefined : positiveInteger(rawStatus);
  const fiscalStatus = searchParams.get("prro_receipt_status") ?? undefined;
  if (fiscalStatus !== undefined && fiscalStatus !== "0" && fiscalStatus !== "1") {
    return json({ error: "Некоректний статус фіскалізації." }, 400);
  }
  if (page === null || status === null) return json({ error: "Некоректна сторінка або статус." }, 400);

  try {
    const result = await searchRozetkaOrders(page, status, fiscalStatus);
    return json({ ...result, orders: await attachOrderItemDetails(result.orders, 4) });
  } catch (error) {
    if (error instanceof RozetkaApiError && error.kind === "config") {
      return json({ error: "Підключення до Rozetka не налаштовано." }, 503);
    }
    if (error instanceof RozetkaApiError && error.kind === "auth") {
      return json({ error: "Rozetka відхилила авторизацію. Перевірте токен продавця." }, 502);
    }
    return json({ error: "Не вдалося отримати замовлення Rozetka." }, 502);
  }
}
