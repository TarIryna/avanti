"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { clearLocalCart } from "@/fetchActions/cart/utils/localCart";

export const useAddNewOrder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ items, delivery, paymentMethod, userId }) => {
      const params = {
        items,
        delivery,
        paymentMethod,
        userId
      };

      const res = await fetch("/api/order/new", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      if (!res.ok) {
        const error = await res.text();
        throw Object.assign(new Error(error || "Не вдалося створити замовлення"), { status: res.status });
      }
      const result = await res.json();
      if (result.checkout) return result;

      try {
       await fetch("/api/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: ["avanti2uzh@gmail.com", delivery.email],
          title: "Нове замовлення на avanti.shoes!",
          items,
        }),
      });

      } catch (error) {
        console.log(error)
        toast.error(error.message);
      }

      return result;
    },

    onSuccess: (result, variables) => {
      if (result.checkout) return;
      if (typeof window !== "undefined" && window.dataLayer) {
        const total = variables.items.reduce(
          (sum, item) => sum + item.price * item.quantity,
          0
        );
       window.dataLayer.push({
          event: "purchase",
          value: total,
          currency: "UAH",
          items: variables.items.map(item => ({
            item_id: item.code,
            item_name: item.name,
            price: item.salePrice,
            quantity: item.quantity
          }))
        });

          }

      // например, обновляем список заказов
      queryClient.invalidateQueries(["orders"]);
      queryClient.invalidateQueries(["cart"]);
      clearLocalCart()
      toast.success("Статус замовлення оновлено ✅");
    },

    onError: (error) => {
      console.log(error)
      console.error("Помилка оновлення:", error);
      toast.error(error.status === 409 ? "Ціни змінилися. Перевірте суму та підтвердьте замовлення ще раз." : "Не вдалося створити замовлення");
    },
  });
};
