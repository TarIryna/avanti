import { useRef, useState } from "react";
import ReactModal from "react-modal";
import { Button, Input } from "@/components/ui";
import toast from "react-hot-toast";
import Head from "../components/Head/Head";
import * as S from "./styles";

const modalStyles = {
  overlay: { zIndex: 210, backgroundColor: "rgba(15, 15, 15, 0.55)" },
  content: {
    inset: "50% auto auto 50%",
    transform: "translate(-50%, -50%)",
    width: "min(440px, calc(100vw - 24px))",
    padding: 16,
    borderRadius: 14,
  },
};

export default function InvoicePricesModal({ invoiceId, currentRate, onClose, onApplied }) {
  const [markup, setMarkup] = useState("1,85");
  const [dollarRate, setDollarRate] = useState(String(currentRate ?? "").replace(".", ","));
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  const apply = async (event) => {
    event.preventDefault();
    if (submitting.current) return;
    const multiplier = Number(markup.trim().replace(",", "."));
    const rate = Number(dollarRate.trim().replace(",", "."));
    if (!Number.isFinite(multiplier) || multiplier <= 0 || !Number.isFinite(rate) || rate <= 0) {
      toast.error("Вкажіть додатну націнку та курс долара.");
      return;
    }

    submitting.current = true;
    setLoading(true);
    try {
      const response = await fetch("/api/company/invoice/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId, markup: multiplier, dollarRate: rate }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Не вдалося проставити ціни.");
      if (result.updatedCount) toast.success(`Оновлено цін: ${result.updatedCount}`);
      else toast("Усі товари накладної вже мають ціну.");
      onApplied();
      onClose();
    } catch (error) {
      toast.error(error.message);
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const close = () => {
    if (!submitting.current) onClose();
  };

  return (
    <ReactModal isOpen style={modalStyles} contentLabel="Проставити ціни" onRequestClose={close} ariaHideApp={false}>
      <Head title="Проставити ціни" close={close} />
      <S.PriceForm onSubmit={apply}>
        <p>Роздрібні ціни буде проставлено для збережених позицій накладної без ціни або з ціною 0 грн.</p>
        <Input label="Націнка" inputMode="decimal" isBorder required value={markup} onChange={(event) => setMarkup(event.target.value)} />
        <Input label="Курс долара" inputMode="decimal" isBorder required value={dollarRate} onChange={(event) => setDollarRate(event.target.value)} />
        <Button type="submit" loading={loading}>Проставити</Button>
      </S.PriceForm>
    </ReactModal>
  );
}
