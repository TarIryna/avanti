import Link from "next/link";
import Image from "next/image";
import ImageWrapper from "@/components/Product/ImageWrapper";
import { shopEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import SectionAccessNotice from "@/components/SectionAccessNotice";
import Order from "@/models/order";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";
import { loadActivePromOrders, loadActiveRozetkaOrders } from "@/lib/marketplaces/activeOrders";
import styles from "./styles.module.css";
import OrderStatusActions from "./OrderStatusActions";
import WebsiteOrderTabs from "./WebsiteOrderTabs";

const statusLabels = {
  new: "Нове",
  "in process": "В обробці",
};

const platforms = {
  avanti: { name: "Сайт Avanti", logo: "/avanti2.png" },
  rozetka: { name: "Rozetka", logo: "/rozetka.ico" },
  prom: { name: "Prom", logo: "/prom.ico" },
};

function OrderItem({ item, platform }) {
  return (
    <li className={styles.saleItem}>
      <div className={styles.itemPhoto}>
        {item.image ? <ImageWrapper src={item.image} fill sizes="72px" /> : <small>Без фото</small>}
      </div>
      <div className={styles.itemDetails}>
        <span className={styles.platform}>
          <Image src={platform.logo} alt="" width={20} height={20} unoptimized />
          {platform.name}
        </span>
        <strong>{item.name}</strong>
        <small>Код товару {item.productCode ?? "—"}</small>
        {!item.productCode && (item.sku || item.offerId) && <small>Артикул {item.sku || item.offerId}</small>}
        <small>Розмір {item.size ?? "—"}</small>
        <small>Кількість {item.quantity ?? "—"}</small>
      </div>
    </li>
  );
}

async function loadWebsiteOrders() {
  await connectToDB();
  const orders = await Order.find({ status: { $in: Object.keys(statusLabels) } })
    .select("status orderId createdAt items.product items.code items.size items.quantity items.image")
    .populate({ path: "items.product", model: Product, select: "code name model small_image images" })
    .lean();

  return orders.map((order) => ({
    source: "avanti",
    id: String(order._id),
    displayId: order.orderId,
    createdAt: order.createdAt,
    status: { id: order.status, label: statusLabels[order.status] },
    items: (order.items ?? []).map((item) => ({
      id: item._id,
      name: item.product?.name || item.product?.model || "Товар",
      productCode: item.code ?? item.product?.code,
      size: typeof item.size === "string" ? item.size : item.size?.size,
      quantity: item.quantity ?? 1,
      image: item.image && item.image !== "no image"
        ? item.image : item.product?.small_image || item.product?.images?.[0],
    })),
  }));
}

const loaders = {
  avanti: loadWebsiteOrders,
  rozetka: loadActiveRozetkaOrders,
  prom: loadActivePromOrders,
};

function orderTime(order) {
  const time = new Date(order.createdAt ?? "").getTime();
  return Number.isFinite(time) ? time : Number.MAX_SAFE_INTEGER;
}

export default async function OnlineOrderQueue() {
  const access = await getSectionAccess(shopEmails);
  if (access !== "allowed") return <SectionAccessNotice access={access} section="Замовлення" />;

  const sources = Object.keys(loaders);
  const results = await Promise.allSettled(sources.map((source) => loaders[source]()));
  const failures = [];
  const orders = results.flatMap((result, index) => {
    if (result.status === "fulfilled") return result.value;
    failures.push(platforms[sources[index]].name);
    console.error(`Failed to load ${sources[index]} orders`, result.reason);
    return [];
  });
  orders.sort((a, b) => orderTime(a) - orderTime(b));

  return (
    <section className={`container page ${styles.shop}`}>
      <Link href="/shop">← До магазинів</Link>
      <WebsiteOrderTabs tab="queue" />
      <h1>Онлайн-замовлення до обробки</h1>
      {failures.length > 0 && (
        <p role="alert">Не вдалося завантажити замовлення з {failures.join(", ")}. Оновіть сторінку, щоб спробувати ще раз.</p>
      )}
      {orders.length === 0 && failures.length === 0 && (
        <p>Немає нових замовлень або замовлень в обробці.</p>
      )}
      {orders.length > 0 && (
        <div className={styles.orders}>
          {orders.map((order) => (
            <article className={styles.order} key={`${order.source}:${order.id}`}>
              <h2 className={styles.orderHeading}>
                <strong>№ {order.displayId || order.id}</strong>
                <span>{order.status.label}</span>
              </h2>
              {order.items?.length ? (
                <ul className={styles.items} aria-label="Склад замовлення">
                  {order.items.map((item, index) => (
                    <OrderItem key={`${item.id}:${index}`} item={item} platform={platforms[order.source]} />
                  ))}
                </ul>
              ) : <p>Немає даних про товари.</p>}
              <OrderStatusActions source={order.source} id={order.id} status={order.status.id} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
