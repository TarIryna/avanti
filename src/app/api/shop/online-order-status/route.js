import { shopEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import { getOrderStatusActions } from "@/lib/marketplaces/orderStatusActions";
import { changePromOrderStatus, PromApiError } from "@/lib/marketplaces/prom/client";
import { changeRozetkaOrderStatus, RozetkaApiError } from "@/lib/marketplaces/rozetka/client";
import Order from "@/models/order";
import { connectToDB } from "@/utils/database";

export const runtime = "nodejs";

export async function PATCH(request) {
  const access = await getSectionAccess(shopEmails);
  if (access !== "allowed") {
    return Response.json({ error: "У вас немає доступу до замовлень." }, {
      status: access === "unauthenticated" ? 401 : 403,
    });
  }

  const { source, id, status, nextStatus } = (await request.json().catch(() => null)) ?? {};
  const validId = typeof id === "string" && (source === "avanti"
    ? /^[a-f\d]{24}$/i.test(id)
    : /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)));
  if (!validId || !getOrderStatusActions(source, status).some((action) => action.status === nextStatus)) {
    return Response.json({ error: "Недоступна зміна статусу замовлення." }, { status: 400 });
  }

  try {
    let updated;
    if (source === "avanti") {
      await connectToDB();
      const result = await Order.updateOne({ _id: id, status }, { $set: { status: nextStatus } });
      updated = result.modifiedCount === 1;
    } else if (source === "prom") {
      updated = await changePromOrderStatus(Number(id), status, nextStatus);
    } else {
      updated = await changeRozetkaOrderStatus(Number(id), status, nextStatus);
    }

    if (!updated) {
      return Response.json({ error: "Статус замовлення вже змінився. Оновіть сторінку." }, { status: 409 });
    }
    return Response.json({ status: nextStatus });
  } catch (error) {
    if (error instanceof PromApiError || error instanceof RozetkaApiError) {
      if (error.kind === "config") {
        return Response.json({ error: "Підключення до маркетплейсу не налаштовано." }, { status: 503 });
      }
      if (error.kind === "auth") {
        return Response.json({ error: "Маркетплейс відхилив авторизацію. Перевірте права токена." }, { status: 502 });
      }
      return Response.json({ error: "Маркетплейс не підтвердив зміну статусу. Оновіть сторінку і перевірте статус." }, { status: 502 });
    }
    console.error("Failed to update online order status", error);
    return Response.json({ error: "Не вдалося змінити статус замовлення." }, { status: 500 });
  }
}
