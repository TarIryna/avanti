import { useState } from "react";
import CartList from "../Cart/CartList";
import * as S from "./styles";
import { MODALS, ORDER_STATUSES_BEFORE_SHIPPING, statuses } from "@/constants/constants"
import { registerDynamicModal } from "@/helpers/useDynamicModal";
import { useModal } from "@ebay/nice-modal-react";
import { useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import IconCheck from "@/assets/icons/reciept.svg";
import toast from "react-hot-toast";
import { PAYMENT_METHODS, PAYMENT_STATUS_LABELS } from "@/constants/payment";
import DuplicateOrderModal from "./DuplicateOrderModal";

registerDynamicModal(
  MODALS.DELIVERY_TTN,
  import("@/components/modals/DeliveryTTN/DeliveryTtnModal")
);
    
export const OrderAdmin = ({order}) => {
    const displayStatus = order.status === "in process" ? "in_progress" : order.status;
    const phone = String(order.delivery.phone ?? "").trim();
    const compactPhone = phone.replace(/[\s()-]/g, "");
    const viberNumber = /^0\d{9}$/.test(compactPhone)
      ? `+38${compactPhone}`
      : /^380\d{9}$/.test(compactPhone) ? `+${compactPhone}` : compactPhone;
    const viberUrl = /^\+[1-9]\d{7,14}$/.test(viberNumber)
      ? `viber://chat?number=${encodeURIComponent(viberNumber)}`
      : null;
    const ttn = order.ttn?.IntDocNumber || order.delivery.ttn;
    const canAddTtn = !ttn && ORDER_STATUSES_BEFORE_SHIPPING.includes(order.status);
    const [existingTtn, setExistingTtn] = useState("");
    const [savingTtn, setSavingTtn] = useState(false);
    const [takingOrder, setTakingOrder] = useState(false);
    const [check, setCheck] = useState("");
    const [savingCheck, setSavingCheck] = useState(false);
    const [markingSuccessful, setMarkingSuccessful] = useState(false);
    const {show: showDeliveryModal} = useModal(MODALS.DELIVERY_TTN)
    const queryClient = useQueryClient();
    const [duplicating, setDuplicating] = useState(false);

  const createTTN = async (order, payment) => {
      setSavingTtn(true);
      const data = {...order.delivery, cost: order?.totalPrice, items: order?.items?.length, orderId: order._id, payment}
        try {
            const response = await fetch(`/api/shipping/novaposhta/ttn`, {
                method: "PUT",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  data  
                }),
              });
              if (response.status === 409) queryClient.invalidateQueries({ queryKey: ["orders"] });
              if (!response.ok) throw new Error("Failed to generate TTN");
              const updatedOrder = await response.json();
              refreshOrderShipping(updatedOrder);
            } catch (error) {
              toast.error("Не вдалося згенерувати ТТН");
            } finally {
              setSavingTtn(false);
            }
          };

  const refreshOrderShipping = (updatedOrder) => {
    queryClient.setQueryData(["orders"], (orders) =>
      orders?.map((item) => item._id === order._id
        ? { ...item, ttn: updatedOrder.ttn, status: updatedOrder.status }
        : item)
    );
    queryClient.invalidateQueries({ queryKey: ["orders"] });
  };

  const takeOrder = async () => {
    setTakingOrder(true);
    try {
      const response = await fetch(`/api/order/${order._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "in_progress" }),
      });
      const updatedOrder = await response.json().catch(() => null);
      if (response.status === 409) queryClient.invalidateQueries({ queryKey: ["orders"] });
      if (!response.ok || updatedOrder?.status !== "in_progress") {
        throw new Error(updatedOrder?.error || "Не вдалося взяти замовлення в роботу.");
      }
      refreshOrderShipping(updatedOrder);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setTakingOrder(false);
    }
  };

  const attachTtn = async (event) => {
    event.preventDefault();
    if (savingTtn) return;
    if (!/^\d{14}$/.test(existingTtn.replace(/\s/g, ""))) {
      toast.error("Введіть номер ТТН із 14 цифр.");
      return;
    }
    setSavingTtn(true);
    try {
      const response = await fetch(`/api/order/${order._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ttn: existingTtn }),
      });
      const updatedOrder = await response.json().catch(() => null);
      if (!response.ok || !updatedOrder?.ttn?.IntDocNumber) {
        if (response.status === 409) queryClient.invalidateQueries({ queryKey: ["orders"] });
        throw new Error(updatedOrder?.error || "Не вдалося додати ТТН.");
      }
      refreshOrderShipping(updatedOrder);
      toast.success("ТТН додано до замовлення");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSavingTtn(false);
    }
  };

const deleteOrder = async () => {
        try {
            const response = await fetch(`/api/order/${order._id}`, {
                method: "DELETE",
                headers: {
                  "Content-Type": "application/json",
                },
              });
              if (response) {
               queryClient.invalidateQueries({ queryKey: ["orders"] });
              }
            } catch (error) {
              console.log(error);
            }
          };

const cancelOrder = async () => {
  try {
    const response = await fetch(`/api/order/${order._id}`, { // Укажите ваш правильный путь к API
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        status: "canceled" // 🌟 Передаем поле статуса
      }),
    });

    if (!response.ok) throw new Error("Failed to cancel order");
    const updatedOrder = await response.json();
    refreshOrderShipping(updatedOrder);
    toast.success("Заказ успешно отменен");
  } catch (error) {
    console.log(error)
    toast.error("Ошибка при отмене заказа:");
  }
};


  const markOrderSuccessful = async () => {
    setMarkingSuccessful(true);
    try {
      const response = await fetch(`/api/order/${order._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "success" }),
      });

      if (!response.ok) throw new Error("Failed to update order status");
      const updatedOrder = await response.json();
      if (updatedOrder?.status !== "success") throw new Error("Order status was not updated");

      queryClient.setQueryData(["orders"], (orders) =>
        orders?.map((item) =>
          item._id === order._id ? { ...item, status: updatedOrder.status } : item
        )
      );
      toast.success("Замовлення позначено як успішне");
    } catch (error) {
      console.error(error);
      toast.error("Не вдалося оновити статус замовлення");
    } finally {
      setMarkingSuccessful(false);
    }
  };

  const addCheck = async () => {
    setSavingCheck(true);
    try {
      const response = await fetch(`/api/order/${order._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ check: check.trim() }),
      });

      if (!response.ok) throw new Error("Failed to save receipt");
      const updatedOrder = await response.json();
      if (!updatedOrder?.check) throw new Error("Receipt was not saved");

      queryClient.setQueryData(["orders"], (orders) =>
        orders?.map((item) =>
          item._id === order._id ? { ...item, check: updatedOrder.check } : item
        )
      );
    } catch (error) {
      console.error(error);
      toast.error("Не вдалося прикріпити чек");
    } finally {
      setSavingCheck(false);
    }
  };


    return (
        <S.CartWrapper>
            <S.Subtitle>{`Зaмовлення № :${order.createdAt?.replace("T", " ")?.slice(0, 16)}`}
                {displayStatus && <S.Status status={displayStatus}>{statuses[displayStatus] ?? displayStatus}</S.Status>}
                </S.Subtitle>
                {order.payment?.method === PAYMENT_METHODS.LIQPAY && (
                  <S.Payment>
                    {order.payment.sandbox ? "Тестова оплата" : "Онлайн-оплата"} LiqPay ·{" "}
                    {PAYMENT_STATUS_LABELS[order.payment.status] ?? order.payment.status}
                  </S.Payment>
                )}
                <S.BlockTitle>Реквізити отримувача:</S.BlockTitle>
                <S.Text>{`ПІБ: ${order.delivery.surname} ${order.delivery.name}`}</S.Text>
                <S.Text>
                  Телефон: {phone}
                  {viberUrl && (
                    <S.ViberLink href={viberUrl} aria-label="Відкрити чат у Viber" title="Відкрити чат у Viber">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
                        aria-hidden="true">
                        <path d="M21 10a7 7 0 0 0-7-7h-4a7 7 0 0 0-7 7v2a7 7 0 0 0 4 6.3V22l4-3h3a7 7 0 0 0 7-7z" />
                        <path d="M8 8.5 9.5 8l1.5 2-1 1a7 7 0 0 0 3 3l1-1 2 1.5-.5 1.5c-3 .5-8-4.5-7.5-7.5Z" />
                        <path d="M14 6.5a4 4 0 0 1 3.5 3.5M13.5 9a1.5 1.5 0 0 1 1.5 1.5" />
                      </svg>
                    </S.ViberLink>
                  )}
                </S.Text>
                <S.Text>{`Email: ${order.delivery.email}`}</S.Text>
                <S.Text>{`Місто: ${order.delivery.cityDescription}`}</S.Text>
                <S.Text>{`Адреса: ${order.delivery.addressDescription}`}</S.Text>
                <S.ReceiptRow>
                    {order.check ? (
                      <>
                        <Image src={IconCheck.src} width={24} height={24} alt="" />
                        <S.Text>Чек прикріплено</S.Text>
                      </>
                    )
                    : order.status === 'success' ? (
                      <>
                        <S.ReceiptInput
                           aria-label="Чек"
                           isBorder
                           prefix={<Image src={IconCheck.src} width={24} height={24} alt="" />}
                           onChange={(e) => setCheck(e.target.value)}
                           disabled={savingCheck}
                        />
                        <S.ReceiptButton type="button" onClick={addCheck} disabled={savingCheck || !check.trim()}>
                          {savingCheck ? "Збереження…" : "Додати чек"}
                        </S.ReceiptButton>
                      </>
                    ) 
                    : null}
                    </S.ReceiptRow>
                <CartList products={order.items} total={order?.total}/>
                {canAddTtn && (
                  <S.TtnForm onSubmit={attachTtn}>
                    <S.Button type="button" disabled={savingTtn || takingOrder} onClick={() => showDeliveryModal({order, createTTN})}>
                      Згенерувати ТТН
                    </S.Button>
                    <S.Input
                      aria-label="Номер наявної ТТН"
                      placeholder="Номер наявної ТТН"
                      inputMode="numeric"
                      value={existingTtn}
                      onChange={(event) => setExistingTtn(event.target.value)}
                      disabled={savingTtn || takingOrder}
                    />
                    <S.Button type="submit" disabled={savingTtn || takingOrder || !existingTtn.trim()}>
                      Додати наявну ТТН
                    </S.Button>
                  </S.TtnForm>
                )}
                {(ttn || order.deliveryStatus) && (
                  <S.DeliveryData>
                    {ttn && <S.DeliveryText>ТТН: {ttn}</S.DeliveryText>}
                    {!!order.deliveryStatus && <S.DeliveryText>{order.deliveryStatus}</S.DeliveryText>}
                  </S.DeliveryData>
                )}
                <S.OrderActions data-four-actions={order.status === "new" ? "true" : undefined}>
                {order.status === "new" && (
                  <S.Button type="button" onClick={takeOrder} disabled={takingOrder || savingTtn}>
                    {takingOrder ? "Збереження…" : "Взяти в роботу"}
                  </S.Button>
                )}
                {order.status !== "success" && (
                  <S.Button onClick={markOrderSuccessful} disabled={markingSuccessful}>
                    Позначити як успішне
                  </S.Button>
                )}
                {(ORDER_STATUSES_BEFORE_SHIPPING.includes(order.status) || order.status === "delivery") && (
                  <S.Button onClick={cancelOrder}>Відмінити</S.Button>
                )}
                {order.status === "new" && <S.Button onClick={deleteOrder}>Видалити</S.Button>}
                {!!order.items?.length && <S.Button type="button" variant="secondary" onClick={() => setDuplicating(true)}>Дублювати замовлення</S.Button>}
                </S.OrderActions>
                {duplicating && (
                  <DuplicateOrderModal
                    orderId={order._id}
                    onClose={() => setDuplicating(false)}
                    onCreated={() => queryClient.invalidateQueries({ queryKey: ["orders"] })}
                  />
                )}
            </S.CartWrapper>
        )
      }
