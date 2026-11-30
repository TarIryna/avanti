import { shopEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import { attachOrderItemDetails } from "@/lib/marketplaces/orderItems";
import { PromApiError, searchPromOrders } from "@/lib/marketplaces/prom/client";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(request) {
  const access = await getSectionAccess(shopEmails);
  if (access === "unauthenticated") return json({ error: "Увійдіть до свого облікового запису." }, 401);
  if (access !== "allowed") return json({ error: "У вас немає доступу до замовлень." }, 403);

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") ?? undefined;
  const rawCursor = searchParams.get("cursor");
  const cursor = rawCursor === null ? undefined : Number(rawCursor);
  if ((status !== undefined && !/^[a-z][a-z0-9_-]{0,63}$/.test(status)) ||
      (rawCursor !== null && (!/^[1-9]\d*$/.test(rawCursor) || !Number.isSafeInteger(cursor)))) {
    return json({ error: "Некоректний статус або сторінка." }, 400);
  }

  try {
    const result = await searchPromOrders(status, cursor);
    return json({ ...result, orders: await attachOrderItemDetails(result.orders, 5) });
  } catch (error) {
    if (error instanceof PromApiError && error.kind === "config") {
      return json({ error: "Підключення до Prom не налаштовано." }, 503);
    }
    if (error instanceof PromApiError && error.kind === "auth") {
      return json({ error: "Prom відхилив авторизацію. Перевірте токен і його права." }, 502);
    }
    return json({ error: "Не вдалося отримати замовлення Prom." }, 502);
  }
}
