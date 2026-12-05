import Link from "next/link";
import { notFound } from "next/navigation";
import { getShopStockByPrice } from "@/lib/shopStock";
import { connectToDB } from "@/utils/database";
import StockTable from "./StockTable";
import styles from "./styles.module.css";

export const dynamic = "force-dynamic";

export default async function GeneralStockPage({ params }) {
  const shop = Number(params.shop);
  if (!Number.isInteger(shop) || shop < 1) notFound();

  let rows;
  let total;
  try {
    await connectToDB();
    ({ rows, total } = await getShopStockByPrice(shop, { includeProducts: true }));
  } catch (error) {
    console.error("General shop stock report failed:", error);
    return (
      <section className={`container page ${styles.report}`}>
        <Link href={`/shop/${shop}/product`}>← До товарів</Link>
        <h1>Залишки за цінами · Магазин {shop}</h1>
        <p role="alert">Не вдалося завантажити звіт. Оновіть сторінку.</p>
      </section>
    );
  }

  return (
    <section className={`container page ${styles.report}`}>
      <Link href={`/shop/${shop}/product`}>← До товарів</Link>
      <h1>Залишки за цінами · Магазин {shop}</h1>
      <p>Поточні залишки всіх товарів за ціною продажу (price).</p>
      {rows.length ? (
        <StockTable rows={rows} total={total} shop={shop} />
      ) : <p>Немає даних про залишки цього магазину.</p>}
    </section>
  );
}
