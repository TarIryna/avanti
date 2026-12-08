"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui";
import { InputControl } from "@/components/ui/Input/Input";
import FiscalOrderReview from "./FiscalOrderReview";
import WebsiteOrderTabs from "./WebsiteOrderTabs";
import styles from "./styles.module.css";

const paymentLabels = {
  manager: "Через менеджера",
  liqpay: "LiqPay",
  cash_on_delivery: "Післяплата",
  bank_transfer: "Банківський переказ",
  cash: "Готівка",
  card: "Картка",
};
const fiscalizationLabels = {
  unknown: "Невідомий (unknown)",
  needs_review: "Потребує перевірки",
  not_issued: "Чек не створено",
  processing: "В обробці",
  issued: "Чек створено",
  issued_external: "Зовнішній чек",
  failed: "Помилка",
  submission_unknown: "Результат відправлення невідомий",
  reconcile_required: "Потрібна звірка",
};
const blockerLabels = {
  unsupported_source: "Джерело замовлення не підтримується.",
  order_status_ineligible: "Статус замовлення не допускає фіскалізацію.",
  payment_method_unknown: "Фактичний спосіб оплати не підтверджено.",
  payment_unconfirmed: "Оплату не підтверджено.",
  sandbox_payment: "Оплата проведена в тестовому режимі.",
  payment_amount_mismatch: "Підтверджена сума оплати відрізняється від суми замовлення.",
  payment_rule_undefined: "Правило фіскалізації для цього способу оплати не визначено.",
  fiscalization_not_required: "Для цього способу оплати фіскалізацію не передбачено.",
  items_missing: "У замовленні немає товарів.",
  item_quantity_invalid: "У замовленні відсутня або некоректна кількість товару.",
  item_price_invalid: "У замовленні відсутня або некоректна ціна товару.",
  item_name_missing: "Не знайдено назву товару в каталозі.",
  item_code_missing: "У замовленні відсутній або некоректний артикул.",
  order_total_invalid: "Сума замовлення відсутня або некоректна.",
  order_total_mismatch: "Сума позицій відрізняється від суми замовлення.",
  receipt_already_registered: "Чек для замовлення вже зареєстровано.",
  prepayment_receipt_registered: "Чек передоплати вже зареєстровано. Потрібна окрема обробка.",
  operation_already_reserved: "Для замовлення або платежу вже зарезервовано операцію.",
  receipt_history_unknown: "Історію фіскальних чеків не підтверджено.",
  fiscalization_in_progress: "Фіскалізація ще триває.",
  fiscalization_reconciliation_required: "Потрібно звірити попередню спробу фіскалізації.",
  seller_missing: "Не визначено ФОП-продавця.",
  register_missing: "Не визначено ПРРО.",
  np_ttn_missing: "Немає номера ТТН Нової пошти для перевірки контролю оплати.",
  np_tracking_unavailable: "Нова пошта не надала дані відстеження для цієї ТТН.",
  np_shipment_excluded: "Відправлення скасоване, повернене або має ознаки повернення.",
  np_shipment_not_received: "Нова пошта не підтвердила видачу відправлення.",
  np_payment_control_missing: "У даних Нової пошти немає дійсної суми контролю оплати.",
  np_recipient_datetime_missing: "Нова пошта не надала дійсну дату й час отримання.",
  np_prepayment_unverified: "Дані передоплати не вдалося підтвердити.",
  np_payment_control_amount_mismatch: "Сума контролю оплати не дорівнює сумі замовлення за вирахуванням підтвердженої передоплати.",
  order_not_found: "Замовлення не знайдено.",
  operation_snapshot_invalid: "Дані для підготовки знімка неповні або суперечать одне одному.",
  duplicate_payment_event: "У вибраних замовленнях є спільна розрахункова подія.",
};

const uah = new Intl.NumberFormat("uk-UA", { style: "currency", currency: "UAH" });
const dateTime = new Intl.DateTimeFormat("uk-UA", {
  timeZone: "Europe/Kyiv", dateStyle: "short", timeStyle: "short",
});
const money = (value) => value === null ? "—" : uah.format(value / 100);

function ReceiptDetails({ receipt }) {
  return (
    <details className={styles.receiptPreview}>
      <summary>Попередній склад чека</summary>
      <p>Джерело {receipt.source} · ID {receipt.orderId}</p>
      <p>ФОП-продавець {receipt.fopId ?? "не визначено"}</p>
      <p>ПРРО {receipt.registerId ?? "не визначено"}</p>
      {receipt.items.length ? (
        <ul className={styles.items}>
          {receipt.items.map((item, index) => (
            <li key={index}>
              <div>
                <strong>{item.name ?? "Назва відсутня"}</strong>
                {item.nameSource === "catalog" && <small>Назва з поточного каталогу</small>}
                <small>Артикул {item.code ?? "—"}</small>
              </div>
              <div>
                <small>Кількість {item.quantity ?? "—"} · Ціна {money(item.unitPriceInKopiykas)}</small>
                <small>Знижка {item.discountInKopiykas === null ? "не збережена" : money(item.discountInKopiykas)}</small>
                <small>Сума позиції {money(item.totalInKopiykas)}</small>
              </div>
            </li>
          ))}
        </ul>
      ) : <p>Позиції відсутні.</p>}
    </details>
  );
}

export default function FiscalizationPreview() {
  const [filters, setFilters] = useState({ start: "", end: "" });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const query = useQuery({
    queryKey: ["website-fiscalization-preview", filters, page],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ page: String(page) });
      if (filters.start) params.set("start", filters.start);
      if (filters.end) params.set("end", filters.end);
      const response = await fetch(`/api/shop/fiscalization/preview?${params}`, { cache: "no-store", signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не вдалося завантажити замовлення.");
      return result;
    },
  });

  const orders = query.data?.orders ?? [];
  const readyIds = orders.filter(({ eligibility }) => eligibility.eligible).map(({ id }) => id);
  const selectedIds = readyIds.filter((id) => selected.includes(id));
  const selectedCount = selectedIds.length;
  const dryRun = useMutation({
    mutationFn: async (orderIds) => {
      const response = await fetch("/api/shop/fiscalization/dry-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderIds }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не вдалося підготувати операції.");
      return result.results;
    },
  });
  const changePage = (next) => {
    dryRun.reset();
    setSelected([]);
    setPage(next);
  };

  return (
    <section className={`container page ${styles.shop}`}>
      <Link href="/shop">← До магазинів</Link>
      <WebsiteOrderTabs tab="fiscalization" />
      <h1>Готовність замовлень до фіскалізації</h1>
      <form className={`${styles.controls} ${styles.orderTabs}`} onSubmit={(event) => {
        event.preventDefault();
        const values = new FormData(event.currentTarget);
        setFilters({ start: values.get("start"), end: values.get("end") });
        changePage(1);
      }}>
        <label>Дата створення від <InputControl type="date" name="start" /></label>
        <label>До включно <InputControl type="date" name="end" /></label>
        <Button type="submit">Показати</Button>
      </form>

      <div className={styles.orderTabs}>
        <Button type="button" disabled={!readyIds.length} onClick={() => {
          setSelected(selectedCount === readyIds.length ? [] : readyIds);
        }}>
          {readyIds.length > 0 && selectedCount === readyIds.length ? "Зняти вибір" : "Вибрати готові на сторінці"}
        </Button>
        {query.data?.canReview && <Button type="button" disabled={!selectedCount || dryRun.isPending}
          onClick={() => dryRun.mutate(selectedIds)}>
          {dryRun.isPending ? "Перевірка…" : `Тестова підготовка (${selectedCount})`}
        </Button>}
        <Button type="button" disabled>Фіскалізувати ({selectedCount})</Button>
      </div>
      {dryRun.isError && <p role="alert">{dryRun.error.message}</p>}
      {dryRun.isSuccess && <section className={styles.order} aria-label="Результати тестової підготовки" aria-live="polite">
        <strong>Результати тестової підготовки</strong>
        <ul className={styles.items}>
          {dryRun.data.map((result) => <li key={result.orderId}>
            <strong>№ {result.orderNumber ?? orders.find((order) => order.id === result.orderId)?.orderNumber ?? result.orderId}</strong>
            {result.prepared ? <div>
              <span>Підготовлено · {money(result.fullAmountInKopiykas)}</span>
              <small>{result.comment}</small>
              <small>{result.operationId}</small>
            </div> : <div>{result.reasons.map((reason) => <small key={reason}>{blockerLabels[reason] ?? reason}</small>)}</div>}
          </li>)}
        </ul>
      </section>}
      {query.isPending && <p role="status">Завантаження…</p>}
      {query.isError && <p role="alert">{query.error.message}</p>}
      {query.isSuccess && orders.length === 0 && <p>Успішних замовлень за вибраний період немає.</p>}
      <div className={styles.orders}>
        {orders.map((order) => {
          const { eligibility, receipt } = order;
          const date = order.createdAt ? new Date(order.createdAt) : null;
          return (
            <article key={order.id} className={styles.order}>
              <h2 className={styles.orderHeading}>
                <strong>№ {order.orderNumber ?? order.id}</strong>
                <span>{date && Number.isFinite(date.getTime()) ? dateTime.format(date) : "Дата відсутня"}</span>
              </h2>
              <p>ТТН {order.ttn ?? "—"} · Отримано {order.paymentControl?.receivedAt
                ? dateTime.format(new Date(order.paymentControl.receivedAt)) : "—"}</p>
              <p>
                {paymentLabels[receipt.paymentMethod] ?? "Спосіб оплати невідомий"}
                {" · "}Вартість товарів {money(order.settlement.fullAmountInKopiykas)}
                {" · "}Підтверджена передоплата {money(order.settlement.prepaymentInKopiykas)}
                {" · "}NovaPay {money(order.settlement.finalAmountInKopiykas)}
              </p>
              <p>Статус фіскалізації · {fiscalizationLabels[order.fiscalizationStatus] ?? order.fiscalizationStatus}</p>
              {order.hasAttachedCheck && <p>До замовлення прикріплено чек для звірки, зокрема з WebRRO.</p>}
              {eligibility.reasons.includes("receipt_history_unknown") && <p>Історія чеків WebRRO потребує окремої звірки.</p>}
              {order.paymentControl?.detected && (
                <p>
                  Попередню розрахункову подію визначено.
                  {order.paymentControl.amountVerified ? " Суму звірено." : " Сума потребує звірки."}
                  {" "}Зарахування на рахунок не перевірялося.
                </p>
              )}
              {receipt.comment && <p>Коментар до попереднього чека · {receipt.comment}</p>}
              {order.settlement.proposedComment && <p>Чернетка коментаря до звірки · {order.settlement.proposedComment}</p>}
              <p><strong>{eligibility.eligible ? "Готове до фіскалізації" : "Заблоковано"}</strong></p>
              {!eligibility.eligible && (
                <ul className={styles.fiscalBlockers}>
                  {eligibility.reasons.map((reason) => <li key={reason}>{blockerLabels[reason] ?? reason}</li>)}
                </ul>
              )}
              {eligibility.eligible && (
                <label>
                  <InputControl type="checkbox" checked={selected.includes(order.id)} onChange={(event) => {
                    const checked = event.target.checked;
                    setSelected((previous) => checked ? [...previous, order.id] : previous.filter((id) => id !== order.id));
                  }} /> Вибрати замовлення № {order.orderNumber ?? order.id}
                </label>
              )}
              <FiscalOrderReview order={order} canReview={query.data?.canReview} money={money} dateTime={dateTime} />
              <ReceiptDetails receipt={receipt} />
            </article>
          );
        })}
      </div>
      {query.data && (page > 1 || query.data.pagination.pageCount > 1) && (
        <nav className={styles.orderTabs} aria-label="Сторінки замовлень">
          <Button type="button" disabled={page <= 1} onClick={() => changePage(page - 1)}>Назад</Button>
          <span>Сторінка {page} · Замовлень {query.data.pagination.totalCount}</span>
          <Button type="button" disabled={page >= query.data.pagination.pageCount} onClick={() => changePage(page + 1)}>
            Далі
          </Button>
        </nav>
      )}
    </section>
  );
}
