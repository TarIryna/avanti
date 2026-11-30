"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "@/components/ui/Button/Button";
import ImageWrapper from "@/components/Product/ImageWrapper";
import FiscalReceipt from "./FiscalReceipt";
import FiscalStatusFilter from "./FiscalStatusFilter";
import { FlexLeft } from "../styles";
import styles from "./styles.module.css";

const endpoint = "/api/marketplaces/rozetka/sales";
const startKey = "rozetka-sales-start";

async function requestSales(query = "", options = {}) {
  const response = await fetch(`${endpoint}${query}`, { cache: "no-store", ...options });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body) throw new Error(body?.error || "Не вдалося виконати запит.");
  return body;
}

function SaleCard({ order, start, queryKey }) {
  const [selections, setSelections] = useState({});
  const queryClient = useQueryClient();
  const save = useMutation({
    mutationFn: (action) => requestSales("", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: order.id, start, selections, action }),
    }),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  });
  const lines = order.lines.map((line) => ({
    ...line,
    chosen: selections[line.id] ?? line.size ?? "",
  }));
  const checks = lines.map((line) => {
    if (!line.options.length || !Number.isSafeInteger(line.quantity) || line.quantity < 1 ||
        line.unitPrice === null || line.unitPrice < 0) {
      return { ready: false, message: line.issue || "Потрібна звірка товару" };
    }
    if (!line.chosen) return { ready: false, message: "Виберіть розмір" };
    const available = line.options.find(({ size }) => size === line.chosen)?.available ?? 0;
    const needed = lines.filter((other) => other.productCode === line.productCode && other.chosen === line.chosen)
      .reduce((sum, other) => sum + Number(other.quantity ?? 0), 0);
    return {
      ready: available >= needed,
      shortage: available < needed,
      message: available < needed ? `Не вистачає в транзиті · потрібно ${needed}, є ${available}` :
        `У транзиті ${available}, потрібно ${needed}`,
    };
  });
  const ready = lines.length > 0 && checks.every((check) => check.ready);
  const hasShortage = checks.some((check) => check.shortage);

  return (
    <article className={styles.order}>
      <h2>№ {order.id} · {order.status.label}</h2>
      <p>{order.createdAt}{order.paymentMethod && ` · ${order.paymentMethod}`}</p>
      <FiscalReceipt receipt={order.fiscalReceipt} />
      {order.recorded ? (
        <p>{order.recorded === "manual" ? "Внесено раніше" : "Проведено"}</p>
      ) : (
        <>
          {lines.length === 0 && <p>Немає активних позицій для проведення.</p>}
          <ul className={styles.items}>
            {lines.map((line, index) => (
              <li key={line.id} className={styles.saleItem}>
                <div className={styles.itemPhoto}>
                  {line.image ? (
                    <ImageWrapper src={line.image} alt="" fill sizes="72px" />
                  ) : <small>Без фото</small>}
                </div>
                <div className={styles.itemDetails}>
                  {line.name}
                  <small>Код товару {line.productCode ?? "—"}</small>
                  {!line.productCode && (line.sku || line.offerId) && <small>Артикул Rozetka {line.sku || line.offerId}</small>}
                  {line.options.length <= 1 && <small>Розмір {line.chosen || "—"}</small>}
                  <small>Кількість пар {line.quantity ?? "—"}</small>
                  {line.unitPrice !== null && <small>{line.unitPrice.toLocaleString("uk-UA")} грн за пару</small>}
                  <small>{checks[index].message}</small>
                </div>
                {line.options.length > 1 && (
                  <label>
                    Розмір{" "}
                    <select value={line.chosen} disabled={save.isPending} onChange={(event) =>
                      setSelections({ ...selections, [line.id]: event.target.value })}>
                      <option value="">Виберіть</option>
                      {line.options.map(({ size, available }) => (
                        <option key={size} value={size}>{size} · {available} у транзиті</option>
                      ))}
                    </select>
                  </label>
                )}
              </li>
            ))}
          </ul>
          {!ready && (
            <p role="status">{hasShortage
              ? "Продаж заблоковано: на балансі Rozetka бракує пар. Перевірте списання в Rozetka й оновіть список."
              : "Продаж заблоковано. Перевірте дані позицій замовлення."}</p>
          )}
          <FlexLeft>
            <Button type="button" disabled={!ready || save.isPending} onClick={() => save.mutate("post")}>
              Провести продаж
            </Button>
            <Button type="button" disabled={save.isPending} onClick={() => {
              if (window.confirm("Підтвердьте, що цей продаж уже внесено в операції.")) {
                save.mutate("previously-recorded");
              }
            }}>
              Внесено раніше
            </Button>
          </FlexLeft>
          {save.isError && <p role="alert">{save.error.message}</p>}
        </>
      )}
    </article>
  );
}

export default function RozetkaSales() {
  const { data: session, status } = useSession();
  const [start, setStart] = useState("");
  const [page, setPage] = useState(1);
  const [fiscalStatus, setFiscalStatus] = useState("");
  const queryKey = ["rozetka-sales", session?.user?.email, start];
  useEffect(() => { setStart(window.localStorage.getItem(startKey) ?? ""); }, []);
  const sales = useQuery({
    queryKey: [...queryKey, page, fiscalStatus],
    enabled: Boolean(start && status === "authenticated"),
    retry: false,
    queryFn: ({ signal }) => {
      const params = new URLSearchParams({ start, page: String(page) });
      if (fiscalStatus) params.set("prro_receipt_status", fiscalStatus);
      return requestSales(`?${params}`, { signal });
    },
  });

  return (
    <>
      <FlexLeft className={styles.controls}>
        <label>
          Дата створення замовлення від
          <input type="date" value={start} onChange={(event) => {
            setStart(event.target.value);
            setPage(1);
            window.localStorage.setItem(startKey, event.target.value);
          }} />
        </label>
        <FiscalStatusFilter value={fiscalStatus} onChange={(value) => {
          setFiscalStatus(value);
          setPage(1);
        }} />
        <Button type="button" disabled={!start || sales.isFetching || status !== "authenticated"} onClick={() => sales.refetch()}>
          Оновити
        </Button>
      </FlexLeft>
      {!start && <p>Виберіть, з якої дати створення показувати замовлення.</p>}
      {sales.isError && <p role="alert">{sales.error.message}</p>}
      {start && sales.isPending && <p role="status">Завантажуємо замовлення…</p>}
      {sales.data && (
        <>
          <div className={styles.orders}>
            {sales.data.orders.map((order) => <SaleCard key={`${start}:${order.id}`} order={order} start={start} queryKey={queryKey} />)}
            {!sales.data.orders.length && <p>Замовлень за цими фільтрами немає.</p>}
          </div>
          {sales.data.pageCount > 1 && (
            <nav className={styles.pagination} aria-label="Сторінки замовлень">
              <Button type="button" disabled={sales.data.page <= 1 || sales.isFetching} onClick={() => setPage(sales.data.page - 1)}>Назад</Button>
              <span>Сторінка {sales.data.page} із {sales.data.pageCount}</span>
              <Button type="button" disabled={sales.data.page >= sales.data.pageCount || sales.isFetching} onClick={() => setPage(sales.data.page + 1)}>Далі</Button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
