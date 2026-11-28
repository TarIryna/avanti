import Link from "next/link";
import { notFound } from "next/navigation";
import ImageWrapper from "@/components/Product/ImageWrapper";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";
import styles from "./styles.module.css";

export const dynamic = "force-dynamic";

const quantity = (input) => ({ $convert: { input, to: "double", onError: 0, onNull: 0 } });
const number = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 20 });

export default async function StockErrorsPage({ params }) {
  const shop = Number(params.shop);
  if (!Number.isInteger(shop) || shop < 1) notFound();

  let rows;
  try {
    await connectToDB();
    const stockPath = `$sizes_all.${shop}`;
    rows = await Product.aggregate([
      {
        $project: {
          code: 1,
          image: {
            $cond: [
              { $eq: [{ $ifNull: ["$small_image", ""] }, ""] },
              { $arrayElemAt: ["$images", 0] },
              "$small_image",
            ],
          },
          sizes: {
            $map: {
              input: { $cond: [{ $isArray: stockPath }, stockPath, []] },
              as: "entry",
              in: { size: "$$entry.size", q: quantity("$$entry.q") },
            },
          },
          storedTotal: {
            $sum: {
              $map: {
                input: { $cond: [{ $isArray: "$total" }, "$total", []] },
                as: "entry",
                in: {
                  $cond: [
                    { $in: ["$$entry.shop", [shop, String(shop)]] },
                    quantity("$$entry.q"),
                    0,
                  ],
                },
              },
            },
          },
        },
      },
      { $set: { sizeTotal: { $sum: "$sizes.q" } } },
      { $match: { $expr: { $ne: ["$sizeTotal", "$storedTotal"] } } },
      { $sort: { code: 1 } },
    ]);
  } catch (error) {
    console.error("Shop stock discrepancy report failed:", error);
  }

  return (
    <section className={`container page ${styles.report}`}>
      <Link href={`/shop/${shop}/product`}>← До товарів</Link>
      <h1>Залишки не сходяться · Магазин {shop}</h1>
      {!rows ? (
        <p role="alert">Не вдалося завантажити звіт. Оновіть сторінку.</p>
      ) : rows.length === 0 ? (
        <p>Залишки за розмірами збігаються зі збереженими підсумками.</p>
      ) : (
        <>
          <p>Товарів із розбіжностями: {number.format(rows.length)}</p>
          <ul className={styles.cards}>
            {rows.map((row) => (
              <li className={styles.card} key={String(row._id)}>
                <div className={styles.photo}>
                  {row.image ? (
                    <ImageWrapper src={row.image} alt={`Фото товару ${row.code}`} fill sizes="96px" />
                  ) : <span>Без фото</span>}
                </div>
                <div>
                  <h2>{row.code}</h2>
                  <dl className={styles.totals}>
                    <div><dt>За розмірами</dt><dd>{number.format(row.sizeTotal)}</dd></div>
                    <div><dt>Збережений залишок</dt><dd>{number.format(row.storedTotal)}</dd></div>
                  </dl>
                </div>
                {row.sizes.length ? (
                  <table className={styles.sizes}>
                    <thead><tr><th scope="col">Розмір</th><th scope="col">Пар</th></tr></thead>
                    <tbody>
                      {row.sizes.map(({ size, q }, index) => (
                        <tr key={index}><th scope="row">{size ?? "—"}</th><td>{number.format(q)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                ) : <p className={styles.sizes}>Немає залишків за розмірами</p>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
