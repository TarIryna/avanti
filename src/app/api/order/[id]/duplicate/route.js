import { adminEmails } from "@/components/Admin/constants";
import { PAYMENT_METHODS } from "@/constants/payment";
import { denyApiAccess } from "@/lib/sectionAccess";
import Order from "@/models/order";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";
import { Types } from "mongoose";

const isOrderId = (value) => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);
const orderItemCode = (item) => String(item.code ?? "").trim();

export const dynamic = "force-dynamic";

async function resolveProducts(items, session) {
  const ids = [...new Set(items.map(({ product }) => String(product)).filter(isOrderId))];
  const codes = [...new Set(items.map(orderItemCode).filter(Boolean))];
  const numericCodes = codes.map(Number).filter((code) => Number.isSafeInteger(code) && codes.includes(String(code)));
  const query = Product.aggregate([
    { $match: { $or: [
      { _id: { $in: ids.map((id) => new Types.ObjectId(id)) } },
      { code: { $in: [...codes, ...numericCodes] } },
    ] } },
    { $project: { code: 1, model: 1, sizes: 1 } },
  ]);
  if (session) query.session(session);
  const products = await query;
  const byId = new Map(products.map((product) => [String(product._id), product]));
  const byCode = new Map(products.map((product) => [product.code, product]));

  return items.map((item) => {
    const linked = byId.get(String(item.product));
    const code = orderItemCode(item);
    const numericCode = Number(code);
    const foundByCode = byCode.get(code) ?? (String(numericCode) === code ? byCode.get(numericCode) : undefined);
    return linked?.sizes?.length ? linked : foundByCode ?? linked;
  });
}

class DuplicateOrderConflict extends Error {}

export async function GET(_request, { params }) {
  const denial = await denyApiAccess(adminEmails);
  if (denial) return denial;
  if (!isOrderId(params.id)) return Response.json({ error: "Некоректний номер замовлення." }, { status: 400 });

  try {
    await connectToDB();
    const order = await Order.findById(params.id).select("items").lean();
    if (!order) return Response.json({ error: "Замовлення не знайдено." }, { status: 404 });

    const products = await resolveProducts(order.items);
    const items = order.items.map((item, index) => {
      const product = products[index];
      const quantity = item.quantity ?? 1;
      return {
        code: product?.code ?? item.code,
        model: product?.model ?? "",
        currentSize: item.size?.size ?? "",
        quantity,
        sizes: (product?.sizes ?? []).filter(({ size }) => size).map(({ size, q }) => ({
          size,
          available: Math.max(0, Number(q) || 0),
        })),
      };
    });
    return Response.json({ items }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Loading sizes for order duplication failed:", error);
    return Response.json({ error: "Не вдалося завантажити доступні розміри." }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const denial = await denyApiAccess(adminEmails);
  if (denial) return denial;
  const { requestId, sizes } = (await request.json().catch(() => null)) ?? {};
  if (!isOrderId(params.id) || !isOrderId(requestId) || !Array.isArray(sizes) ||
      !sizes.length || sizes.some((size) => typeof size !== "string" || !size.trim())) {
    return Response.json({ error: "Оберіть розмір для кожної позиції." }, { status: 400 });
  }

  try {
    const db = await connectToDB();
    await db.connection.transaction(async (session) => {
      const existing = await Order.findById(requestId).select("duplicatedFrom").session(session).lean();
      if (existing) {
        if (String(existing.duplicatedFrom) === params.id) return;
        throw new DuplicateOrderConflict("Цей запит уже використано.");
      }

      const source = await Order.findById(params.id).session(session).lean();
      if (!source?.items?.length || source.items.length !== sizes.length) {
        throw new DuplicateOrderConflict("Замовлення змінилося. Відкрийте форму ще раз.");
      }

      const method = source.payment?.method === PAYMENT_METHODS.LIQPAY ? PAYMENT_METHODS.LIQPAY : PAYMENT_METHODS.MANAGER;
      const products = await resolveProducts(source.items, session);
      const items = [];
      const onlineQuantities = new Map();
      for (const [index, item] of source.items.entries()) {
        const size = sizes[index].trim();
        const quantity = item.quantity ?? 1;
        const product = products[index];
        if (!product || !Number.isSafeInteger(quantity) || quantity < 1) {
          throw new DuplicateOrderConflict(`Не вдалося знайти товар ${item.code ?? ""} або перевірити кількість.`);
        }

        const key = JSON.stringify([String(product._id), size]);
        const needed = method === PAYMENT_METHODS.LIQPAY ? (onlineQuantities.get(key) ?? 0) + quantity : quantity;
        const filter = { _id: product._id, sizes: { $elemMatch: { size, q: { $gte: needed } } } };
        const available = method === PAYMENT_METHODS.MANAGER
          ? (await Product.updateOne(filter, { $inc: { "sizes.$.q": -quantity } }, { session })).matchedCount
          : await Product.exists(filter).session(session);
        if (!available) {
          throw new DuplicateOrderConflict(`Товар ${item.code ?? ""}, розмір ${size}: недостатньо залишку.`);
        }
        if (method === PAYMENT_METHODS.LIQPAY) onlineQuantities.set(key, needed);
        const { _id, ...line } = item;
        items.push({ ...line, product: product._id, size: { size, q: quantity } });
      }

      const { ttn, ...delivery } = source.delivery ?? {};
      await Order.create([{
        _id: requestId,
        duplicatedFrom: source._id,
        creator: source.creator,
        items,
        delivery,
        totalPrice: source.totalPrice,
        status: "new",
        payment: { method, status: "unpaid" },
      }], { session });
    });

    return Response.json({ id: requestId }, { status: 201 });
  } catch (error) {
    if (error instanceof DuplicateOrderConflict) return Response.json({ error: error.message }, { status: 409 });
    if (error.code === 11000 && await Order.exists({ _id: requestId, duplicatedFrom: params.id })) {
      return Response.json({ id: requestId });
    }
    console.error("Order duplication failed:", error);
    return Response.json({ error: "Не вдалося дублювати замовлення." }, { status: 500 });
  }
}
