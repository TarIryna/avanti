"use client";

import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui";
import { InputControl } from "@/components/ui/Input/Input";
import { SelectControl } from "@/components/ui/Select/Select";
import styles from "./styles.module.css";

const methods = {
  bank_transfer: { name: "Банківський переказ", source: "bank_statement", proof: "банківська виписка" },
  card: { name: "Картка", source: "acquirer_report", proof: "звіт еквайрингу" },
  cash: { name: "Готівка", source: "cash_record", proof: "касовий облік" },
  liqpay: { name: "LiqPay" },
};
const receiptResults = {
  verified: "Реєстрацію підтверджено",
  not_found: "Чек не знайдено після звірки",
  unverified: "Реєстрацію не підтверджено",
};

function ReviewForm({ orderId, action, submitLabel, fields, children }) {
  const cache = useQueryClient();
  const pending = useRef(null);
  const mutation = useMutation({
    mutationFn: async (body) => {
      const fingerprint = JSON.stringify(body);
      if (pending.current?.fingerprint !== fingerprint) {
        pending.current = { fingerprint, requestId: crypto.randomUUID() };
      }
      const response = await fetch(`/api/shop/fiscalization/review/${orderId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, requestId: pending.current.requestId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Не вдалося зберегти звірку.");
    },
    onSuccess: () => {
      pending.current = null;
      return cache.invalidateQueries({ queryKey: ["website-fiscalization-preview"] });
    },
  });

  return (
    <form className={styles.reviewForm} onSubmit={(event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (mutation.isPending) return;
      const values = new FormData(form);
      mutation.mutate({ ...fields(values), evidence: values.get("evidence"), confirmed: values.has("confirmed") }, {
        onSuccess: () => form.reset(),
      });
    }}>
      <fieldset disabled={mutation.isPending}>
        {children}
        <label>Підстава перевірки <InputControl name="evidence" maxLength={500} required /></label>
        <label className={styles.reviewConfirmation}>
          <InputControl type="checkbox" name="confirmed" required /> Підтверджую, що звірив дані з указаним джерелом
        </label>
        <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Збереження…" : submitLabel}</Button>
      </fieldset>
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      {mutation.isSuccess && <p role="status">Звірку збережено.</p>}
    </form>
  );
}

function PaymentReview({ orderId, due }) {
  const [method, setMethod] = useState("bank_transfer");
  return (
    <ReviewForm orderId={orderId} action="payment" submitLabel="Підтвердити передоплату" fields={(data) => {
      const [whole, fraction = ""] = String(data.get("amount")).replace(",", ".").split(".");
      return {
        method, source: methods[method].source,
        amountInKopiykas: Number(whole) * 100 + Number(fraction.padEnd(2, "0")),
        paidAt: data.get("paidAt"), paymentId: data.get("paymentId"),
      };
    }}>
      <h3>Підтвердження передоплати</h3>
      <label>
        Отримана сума, грн
        <InputControl name="amount" inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" defaultValue={String(due / 100)} required />
      </label>
      <label>Спосіб
        <SelectControl value={method} onChange={(event) => setMethod(event.target.value)}>
          {Object.entries(methods).filter(([, value]) => value.source).map(([value, label]) => (
            <option key={value} value={value}>{label.name}</option>
          ))}
        </SelectControl>
      </label>
      <p>Джерело: {methods[method].proof}</p>
      <label>Дата й час оплати (Київ) <InputControl name="paidAt" type="datetime-local" required /></label>
      <label>Ідентифікатор платежу, якщо є <InputControl name="paymentId" maxLength={120} /></label>
    </ReviewForm>
  );
}

function ReceiptReview({ order, money }) {
  const [result, setResult] = useState("verified");
  const [source, setSource] = useState("webrro");
  return (
    <ReviewForm orderId={order.id} action="receipt" submitLabel="Зберегти звірку чека" fields={(data) => ({
      result, source, scope: data.get("paymentKey") ? "prepayment" : "final", paymentKey: data.get("paymentKey"),
      fiscalNumber: data.get("fiscalNumber"), registerId: data.get("registerId"),
      registeredAt: data.get("registeredAt"), url: data.get("url"),
    })}>
      <h3>Звірка історії чеків</h3>
      <label>Чек
        <SelectControl name="paymentKey">
          <option value="">Підсумковий чек замовлення</option>
          {order.settlement.prepayments.map((payment) => (
            <option key={payment.key} value={payment.key}>
              Передоплата {money(payment.amountInKopiykas)} · {methods[payment.method]?.name ?? payment.method}
            </option>
          ))}
        </SelectControl>
      </label>
      <label>Результат
        <SelectControl value={result} onChange={(event) => {
          const next = event.target.value;
          setResult(next);
          if (next === "not_found" && source === "receipt_copy") setSource("webrro");
        }}>
          {Object.entries(receiptResults).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </SelectControl>
      </label>
      {result === "not_found" && <p>Для підсумкового чека звірте також чеки підтверджених передоплат.</p>}
      <label>Джерело
        <SelectControl value={source} onChange={(event) => setSource(event.target.value)}>
          <option value="webrro">WebRRO</option>
          <option value="register_journal">Журнал ПРРО</option>
          {result !== "not_found" && <option value="receipt_copy">Копія чека</option>}
        </SelectControl>
      </label>
      {result !== "not_found" && <>
        <label>Фіскальний номер <InputControl name="fiscalNumber" maxLength={40} required={result === "verified"} /></label>
        <label>Номер ПРРО <InputControl name="registerId" inputMode="numeric" maxLength={25}
          defaultValue={order.receipt.registerId ?? ""} required={result === "verified"} /></label>
        <label>Дата й час реєстрації (Київ) <InputControl name="registeredAt" type="datetime-local" required={result === "verified"} /></label>
        <label>Посилання на чек <InputControl name="url" type="url" maxLength={700} /></label>
      </>}
    </ReviewForm>
  );
}

export default function FiscalOrderReview({ order, canReview, money, dateTime }) {
  const { settlement, paymentControl } = order;
  const due = (settlement.suggestedPrepaymentInKopiykas ?? 0) - (settlement.prepaymentInKopiykas ?? 0);
  return (
    <details className={styles.receiptPreview}>
      <summary>Перевірка замовлення</summary>
      <dl className={styles.reviewAmounts}>
        <dt>Вартість товарів</dt><dd>{money(settlement.fullAmountInKopiykas)}</dd>
        <dt>Контроль оплати</dt><dd>{money(settlement.finalAmountInKopiykas)}</dd>
        <dt>Різниця до звірки</dt><dd>{money(settlement.suggestedPrepaymentInKopiykas)}</dd>
        <dt>Підтверджена передоплата</dt><dd>{money(settlement.prepaymentInKopiykas)}</dd>
        <dt>Отримано</dt><dd>{paymentControl?.receivedAt ? dateTime.format(new Date(paymentControl.receivedAt)) : "—"}</dd>
        <dt>Звірка сум</dt><dd>{paymentControl?.amountVerified ? "Суму звірено" : "Потребує звірки"}</dd>
        <dt>Чек у замовленні</dt><dd>{order.attachedCheck || "—"}</dd>
      </dl>
      {settlement.prepayments.length > 0 && <ul className={styles.items} aria-label="Підтверджені передоплати">
        {settlement.prepayments.map((payment) => (
          <li key={payment.key}>
            <span>{methods[payment.method]?.name ?? payment.method} · {money(payment.amountInKopiykas)}</span>
            <span>{dateTime.format(new Date(payment.paidAt))}</span>
          </li>
        ))}
      </ul>}
      {order.receipts.length > 0 && <ul className={styles.items} aria-label="Результати звірки чеків">
        {order.receipts.map((receipt, index) => <li key={index}>
          <span>{receipt.scope === "final" ? "Підсумковий чек" : "Чек передоплати"} · {receiptResults[receipt.result]}</span>
          {receipt.fiscalNumber && <span>№ {receipt.fiscalNumber} · ПРРО {receipt.registerId}</span>}
          {receipt.registeredAt && <span>{dateTime.format(new Date(receipt.registeredAt))}</span>}
          {receipt.url?.startsWith("https://") && <a href={receipt.url} target="_blank" rel="noreferrer">Переглянути чек</a>}
        </li>)}
      </ul>}
      {canReview && <div className={styles.reviewForms}>
        {paymentControl?.detected && due > 0 && <PaymentReview orderId={order.id} due={due} />}
        <ReceiptReview order={order} money={money} />
      </div>}
    </details>
  );
}
