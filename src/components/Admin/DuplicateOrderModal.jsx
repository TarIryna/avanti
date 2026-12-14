import { useEffect, useRef, useState } from "react";
import ReactModal from "react-modal";
import { Button } from "@/components/ui";
import toast from "react-hot-toast";
import Head from "@/components/modals/components/Head/Head";
import * as S from "./styles";

const modalStyles = {
  overlay: { zIndex: 210, backgroundColor: "rgba(15, 15, 15, 0.55)" },
  content: {
    inset: "50% auto auto 50%",
    transform: "translate(-50%, -50%)",
    width: "min(480px, calc(100vw - 24px))",
    maxHeight: "calc(100dvh - 24px)",
    padding: 16,
    borderRadius: 14,
  },
};

export default function DuplicateOrderModal({ orderId, onClose, onCreated }) {
  const [items, setItems] = useState(null);
  const [sizes, setSizes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestId = useRef(null);
  const submitting = useRef(false);
  const endpoint = `/api/order/${encodeURIComponent(orderId)}/duplicate`;

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Не вдалося завантажити розміри.");
        setItems(result.items);
        setSizes(result.items.map((item) =>
          item.sizes.some(({ size, available }) => size === item.currentSize && available >= item.quantity)
            ? item.currentSize
            : ""
        ));
      } catch (requestError) {
        if (!controller.signal.aborted) setError(requestError.message);
      }
    };
    load();
    return () => controller.abort();
  }, [endpoint]);

  const close = () => {
    if (!submitting.current) onClose();
  };

  const duplicate = async (event) => {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    submitting.current = true;
    setLoading(true);
    try {
      requestId.current ??= crypto.randomUUID().replaceAll("-", "").slice(0, 24);
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: requestId.current, sizes }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не вдалося дублювати замовлення.");
      toast.success("Створено нове замовлення");
      onCreated();
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <ReactModal isOpen style={modalStyles} contentLabel="Дублювати замовлення" onRequestClose={close} ariaHideApp={false}>
      <Head title="Дублювати замовлення" close={close} />
      <S.DuplicateOrderForm onSubmit={duplicate}>
        <p>Дублікат буде новим неоплаченим замовленням без ТТН.</p>
        {!items && !error && <p role="status">Завантаження розмірів…</p>}
        {items?.map((item, index) => (
          <label key={index}>
            <span>{[item.code, item.model].filter(Boolean).join(" · ")} · {item.quantity} од.</span>
            {item.currentSize && <small>Попередній розмір: {item.currentSize}</small>}
            <select
              aria-label={`Розмір позиції ${index + 1}`}
              value={sizes[index]}
              disabled={loading || !item.sizes.length}
              required
              onChange={(event) => {
                const { value } = event.target;
                setSizes((previous) => previous.map((size, position) => position === index ? value : size));
              }}
            >
              <option value="">{item.sizes.length ? "Оберіть розмір" : "Немає доступних розмірів"}</option>
              {item.sizes.map(({ size, available }) => (
                <option key={size} value={size}>{size} · залишок {available}</option>
              ))}
            </select>
          </label>
        ))}
        {error && <p role="alert">{error}</p>}
        <Button type="submit" loading={loading} disabled={!items?.length || sizes.some((size) => !size)}>
          Створити дублікат
        </Button>
      </S.DuplicateOrderForm>
    </ReactModal>
  );
}
