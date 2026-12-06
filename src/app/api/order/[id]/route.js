import Order from "@/models/order";
import { connectToDB } from "@/utils/database";
import { adminEmails } from "@/components/Admin/constants";
import { getSectionAccess } from "@/lib/sectionAccess";
import { isValidObjectId } from "mongoose";
import { ORDER_STATUSES_BEFORE_SHIPPING } from "@/constants/constants";

export const DELETE = async (request, { params }) => {
  try {
    await connectToDB();

    // Find the product by ID and remove it
    await Order.findByIdAndRemove(params.id);

    return new Response("Product deleted successfully", { status: 200 });
  } catch (error) {
    return new Response("Error deleting product", { status: 500 });
  }
};

export const PUT = async (req, { params }) => {
  const body = await req.json().catch(() => null);
  const { id } = params;

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Некоректні дані замовлення." }, { status: 400 });
  }

  const attachingTtn = Object.hasOwn(body, "ttn");
  if (attachingTtn || body.status === "in_progress") {
    const access = await getSectionAccess(adminEmails);
    if (access !== "allowed") {
      return new Response(null, { status: access === "unauthenticated" ? 401 : 403 });
    }

    if (!isValidObjectId(id)) {
      return Response.json({ error: "Некоректний номер замовлення." }, { status: 400 });
    }
    const number = typeof body.ttn === "string" ? body.ttn.replace(/\s/g, "") : "";
    if (attachingTtn && !/^\d{14}$/.test(number)) {
      return Response.json({ error: "Введіть номер ТТН із 14 цифр." }, { status: 400 });
    }

    await connectToDB();
    const order = await Order.findOneAndUpdate(
      attachingTtn ? {
        _id: id,
        status: { $in: ORDER_STATUSES_BEFORE_SHIPPING },
        "ttn.IntDocNumber": { $in: [null, ""] },
        "delivery.ttn": { $in: [null, ""] },
      } : { _id: id, status: "new" },
      attachingTtn
        ? [{ $set: { "ttn.IntDocNumber": number, status: "delivery" } }]
        : { $set: { status: "in_progress" } },
      { new: true }
    );
    if (order) return Response.json(order);
    if (!await Order.exists({ _id: id })) {
      return Response.json({ error: "Замовлення не знайдено." }, { status: 404 });
    }
    return Response.json({
      error: attachingTtn
        ? "ТТН можна додати до нового замовлення або замовлення в роботі, якщо в нього ще немає ТТН."
        : "Взяти в роботу можна лише нове замовлення.",
    }, { status: 409 });
  }

  await connectToDB();
  const fieldMap = {
    check: "check",
    status: "status",
  };

  const updateData = Object.entries(body)
    .filter(([_, value]) => value !== undefined)
    .reduce((acc, [key, value]) => {
      if (fieldMap[key]) {
        acc[fieldMap[key]] = value;
      }
      return acc;
    }, {});

  const order = await Order.findByIdAndUpdate(
    id,
    { $set: updateData },
    { new: true }
  );

  return Response.json(order);
};
