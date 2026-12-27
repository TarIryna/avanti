import { priceCart } from "@/lib/cartPricing";
import { denyOtherUser } from "@/lib/sectionAccess";
import Order from "@/models/order";
import Cart from "@/models/cart";
import Product from "@/models/product";
import User from "@/models/user";
import { connectToDB } from "@/utils/database";
import { sendTelegramMessage } from "@/fetchActions/orders/sendTelegramMessage";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS } from "@/constants/payment";
import { randomUUID } from "node:crypto";
import { createLiqPayCheckout, getLiqPayKeys } from "@/utils/liqpay";

export const POST = async (request) => {
  let { delivery, items, userId, paymentMethod = PAYMENT_METHODS.MANAGER } = await request.json();
  const accountId = userId;
  if (accountId != null) {
    const denial = await denyOtherUser(accountId);
    if (denial) return denial;
  }
  if (!Object.values(PAYMENT_METHODS).includes(paymentMethod)) {
    return new Response("Невідомий спосіб оплати", { status: 400 });
  }
  const isLiqPay = paymentMethod === PAYMENT_METHODS.LIQPAY;
  const liqPayKeys = isLiqPay ? getLiqPayKeys() : null;
  if (isLiqPay && (!liqPayKeys || (!liqPayKeys.sandbox && !process.env.LIQPAY_SITE_URL))) {
    return new Response("Оплата LiqPay недоступна", { status: 503 });
  }
  try {
    await connectToDB();
    const quote = await priceCart(items, delivery?.phone);
    if (!quote) return new Response("Перевірте телефон і товари", { status: 400 });
    const { pricedItems, total } = quote;
    if (pricedItems.some((item, index) => item.price !== Number(items[index].price))) {
      return new Response("Ціни змінилися. Оновіть кошик.", { status: 409 });
    }

    if (isLiqPay) {
      const payment = {
        method: paymentMethod,
        status: "pending",
        sandbox: liqPayKeys.sandbox,
        amount: total,
        currency: "UAH",
        providerOrderId: randomUUID(),
      };
      const checkout = createLiqPayCheckout(
        payment,
        liqPayKeys,
        process.env.LIQPAY_SITE_URL || new URL(request.url).origin
      );
      if (!checkout) {
        return new Response("Оплата LiqPay недоступна", { status: 503 });
      }
      const creator = userId || (await User.create({
        email: `guest_${payment.providerOrderId}@avanti.local`,
        username: `guest_${payment.providerOrderId}@avanti.local`,
        name: delivery.name || "Guest",
        surname: delivery.surname || "",
        phone: delivery.phone || "",
        password: "",
        isGuest: true,
      }))._id;
      await Order.create({ creator, items: pricedItems, delivery, totalPrice: payment.amount, payment });
      return Response.json({ checkout }, { status: 201 });
    }

    // 1️⃣ Если userId нет → создаём гостевого пользователя
    let createdGuest = false;
    if (!userId) {
      const guestEmail = `guest_${Date.now()}@avanti.local`;
      const newGuest = await User.create({
        email: guestEmail,
        username: guestEmail,
        name: delivery.name || "Guest",
        surname: delivery.surname || "",
        phone: delivery.phone || "",
        password: "",
        isGuest: true,
      });
      userId = newGuest._id;
      createdGuest = true;
    }

    for (const item of pricedItems) {
      const sizeValue = item.size?.size ?? item.size;
      if (sizeValue) {
        await Product.updateOne(
          { _id: item.product, "sizes.size": sizeValue },
          { $inc: { "sizes.$.q": -item.quantity } }
        );
      }
    }

    // 3️⃣ Создаём заказ с валидированными данными
    const newOrder = await Order.create({
      creator: userId,
      items: pricedItems,
      status: "new",
      delivery,
      totalPrice: total,
      payment: { method: paymentMethod },
    });

    // 4️⃣ Чистим корзину (если пользователь был авторизован)
    if (accountId) {
      await Cart.deleteMany({ creator: accountId });
    }

    // 5️⃣ Отправка уведомления в Telegram
    const text =
      `🛒 Нове замовлення!\n` +
      `👤 Клієнт: ${delivery.surname} ${delivery.name}, тел: ${delivery.phone}\n` +
      `Реквізити: ${delivery.cityDescription}, ${delivery.addressDescription}\n` +
      `💳 Оплата: ${PAYMENT_METHOD_LABELS[paymentMethod]}\n` +
      `📦 Товари: всього ${pricedItems.length}:\n` +
      pricedItems
        .map(
          (item) =>
            `код: ${item.code} розмір: ${item.size?.size ?? item.size} кількість: ${item.quantity} ціна: ${item.price}`
        )
        .join("\n");

    await sendTelegramMessage(text);

    return new Response(
      JSON.stringify({
        order: newOrder,
        userId,
        isGuest: createdGuest,
      }),
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/order/new error:", error);
    return new Response("Failed to create a new order", { status: 500 });
  }
};
