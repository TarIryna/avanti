"use client";

import { useId, useRef, useState } from "react";
import styles from "./styles.module.css";

const number = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });
const formatPrice = (price) => price === null ? "Без ціни" : `${number.format(price)} грн`;

export default function StockTable({ rows, total, shop }) {
  const [selected, setSelected] = useState(null);
  const dialog = useRef(null);
  const titleId = useId();

  function openPrice(row) {
    setSelected(row);
    dialog.current.showModal();
  }

  return (
    <>
      <table className={styles.table}>
        <caption className={styles.caption}>Залишки магазину {shop}</caption>
        <thead><tr><th scope="col">Ціна</th><th scope="col">Кількість пар</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row._id ?? "no-price"}>
              <td>
                <button type="button" className={styles.priceButton} aria-haspopup="dialog" onClick={() => openPrice(row)}>
                  {formatPrice(row._id)}
                </button>
              </td>
              <td>{number.format(row.quantity)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><th scope="row">Всього</th><td>{number.format(total)}</td></tr></tfoot>
      </table>

      <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId}>
        <div className={styles.dialogHeader}>
          <h2 id={titleId}>{selected && formatPrice(selected._id)}</h2>
          <form method="dialog">
            <button type="submit">Закрити</button>
          </form>
        </div>
        {selected && (
          <table className={styles.table}>
            <thead><tr><th scope="col">Код товару</th><th scope="col">Кількість пар</th></tr></thead>
            <tbody>
              {selected.products.map(({ code, quantity }) => (
                <tr key={code}><td>{code}</td><td>{number.format(quantity)}</td></tr>
              ))}
            </tbody>
            <tfoot><tr><th scope="row">Всього</th><td>{number.format(selected.quantity)}</td></tr></tfoot>
          </table>
        )}
      </dialog>
    </>
  );
}
