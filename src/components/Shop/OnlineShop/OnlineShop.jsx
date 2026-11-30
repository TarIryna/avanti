"use client";

import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import Button from "@/components/ui/Button/Button";
import ImageWrapper from "@/components/Product/ImageWrapper";
import FiscalReceipt from "./FiscalReceipt";
import FiscalStatusFilter from "./FiscalStatusFilter";
import RozetkaSales from "./RozetkaSales";
import { FlexLeft } from "../styles";
import styles from "./styles.module.css";

const endpoints = {
  rozetka: "/api/marketplaces/rozetka/orders",
  prom: "/api/marketplaces/prom/orders",
};
const completedStatuses = {
  rozetka: { id: 6, label: "Замовлення виконано" },
  prom: { id: "delivered", label: "Виконано" },
};

function money(amount, currency) {
  return amount === null ? "—" : new Intl.NumberFormat("uk-UA", {
    style: "currency",
    currency,
  }).format(amount);
}

function OrderCard({ order }) {
  return (
    <details className={styles.order}>
      <summary>
        <strong>№ {order.id}</strong>
        <span>{order.status.label}</span>
        <span>{money(order.total, order.currency)}</span>
      </summary>
      <p>{order.createdAt} · {order.paymentMethod || "Спосіб оплати не вказано"}</p>
      {order.source === "rozetka" && <FiscalReceipt receipt={order.fiscalReceipt} />}
      {order.items.length === 0 ? <p>Немає даних про товари.</p> : (
        <ul className={styles.items} aria-label="Склад замовлення">
          {order.items.map((item, index) => (
            <li key={`${item.id}:${index}`} className={styles.saleItem}>
              <div className={styles.itemPhoto}>
                {item.image ? (
                  <ImageWrapper src={item.image} alt="" fill sizes="72px" />
                ) : <small>Без фото</small>}
              </div>
              <div className={styles.itemDetails}>
                {item.name}
                <small>Код товару {item.productCode ?? "—"}</small>
                {!item.productCode && (item.sku || item.offerId) && <small>Артикул {item.sku || item.offerId}</small>}
                <small>Розмір {item.size ?? "—"}</small>
                <small>{item.quantity ?? "—"} шт. · {money(item.unitPrice, order.currency)}</small>
              </div>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}

function OrderList({ source }) {
  const endpoint = endpoints[source];
  const completedStatus = completedStatuses[source];
  const isProm = source === "prom";
  const { data: session, status: sessionStatus } = useSession();
  const [page, setPage] = useState(1);
  const [cursors, setCursors] = useState([null]);
  const cursor = cursors[page - 1];
  const [status, setStatus] = useState(completedStatus ? String(completedStatus.id) : "");
  const [fiscalStatus, setFiscalStatus] = useState("");
  const orders = useQuery({
    queryKey: ["online-orders", source, session?.user?.email, page, cursor, status, fiscalStatus],
    enabled: Boolean(endpoint && sessionStatus === "authenticated"),
    retry: false,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(isProm ? {} : { page: String(page) });
      if (cursor) params.set("cursor", cursor);
      if (status) params.set("status", status);
      if (fiscalStatus) params.set("prro_receipt_status", fiscalStatus);
      const response = await fetch(`${endpoint}?${params}`, { cache: "no-store", signal });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Не вдалося отримати замовлення.");
      }
      return response.json();
    },
  });

  const filterOptions = [...(orders.data?.statuses ?? [])];
  if (completedStatus && !filterOptions.some(({ id }) => id === completedStatus.id)) filterOptions.unshift(completedStatus);
  if (status && !filterOptions.some(({ id }) => String(id) === status)) {
    filterOptions.push({ id: status, label: `Статус ${status}` });
  }
  const pagination = orders.data?.pagination;
  const nextCursor = orders.data?.nextCursor;

  return (
    <>
      {!endpoint ? <p>Джерело замовлень ще не підключено.</p> : (
        <>
          <FlexLeft className={styles.controls}>
            <label>
              Статус
              <select value={status} onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
                setCursors([null]);
              }}>
                <option value="">Усі статуси</option>
                {filterOptions.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
            {source === "rozetka" && <FiscalStatusFilter value={fiscalStatus} onChange={(value) => {
              setFiscalStatus(value);
              setPage(1);
            }} />}
            <Button type="button" disabled={orders.isFetching || sessionStatus !== "authenticated"} onClick={() => orders.refetch()}>
              Оновити
            </Button>
          </FlexLeft>
          {sessionStatus === "unauthenticated" ? <p role="alert">Увійдіть до свого облікового запису.</p> : (
            <div aria-busy={orders.isFetching}>
              {orders.isError && <p role="alert">{orders.error.message}</p>}
              {orders.isPending && <p role="status">Завантажуємо замовлення…</p>}
              {!orders.isError && orders.data && (
                orders.data.orders.length ? (
                  <div className={styles.orders}>
                    {orders.data.orders.map((order) => <OrderCard key={order.id} order={order} />)}
                  </div>
                ) : <p>Замовлень за цим фільтром немає.</p>
              )}
            </div>
          )}
          {isProm && (page > 1 || nextCursor) && (
            <nav className={styles.pagination} aria-label="Сторінки замовлень">
              <Button type="button" disabled={page <= 1 || orders.isFetching} onClick={() => setPage(page - 1)}>Назад</Button>
              <span>Сторінка {page}</span>
              <Button type="button" disabled={!nextCursor || orders.isFetching} onClick={() => {
                setCursors([...cursors.slice(0, page), nextCursor]);
                setPage(page + 1);
              }}>Далі</Button>
            </nav>
          )}
          {pagination?.pageCount > 1 && !orders.isError && (
            <nav className={styles.pagination} aria-label="Сторінки замовлень">
              <Button type="button" disabled={orders.isFetching || pagination.page <= 1} onClick={() => setPage(pagination.page - 1)}>
                Назад
              </Button>
              <span>Сторінка {pagination.page} із {pagination.pageCount}</span>
              <Button type="button" disabled={orders.isFetching || pagination.page >= pagination.pageCount} onClick={() => setPage(pagination.page + 1)}>
                Далі
              </Button>
            </nav>
          )}
        </>
      )}
    </>
  );
}

export default function OnlineShop({ source, name }) {
  const [showSales, setShowSales] = useState(false);

  return (
    <section className={`container page ${styles.shop}`}>
      <Link href="/shop">← До магазинів</Link>
      <h1>Онлайн-замовлення · {name}</h1>
      {source === "rozetka" && (
        <FlexLeft className={styles.controls}>
          <Button type="button" aria-pressed={!showSales} onClick={() => setShowSales(false)}>Замовлення</Button>
          <Button type="button" aria-pressed={showSales} onClick={() => setShowSales(true)}>До обліку</Button>
        </FlexLeft>
      )}
      {showSales ? <RozetkaSales /> : <OrderList source={source} />}
    </section>
  );
}
