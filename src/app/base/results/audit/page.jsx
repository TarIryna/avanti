"use client";

import { useState } from "react";
import Link from "next/link";
import styles from "./audit.module.css";

export default function ResultsAudit() {
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [newOnly, setNewOnly] = useState(false);
  const [limit, setLimit] = useState(100);
  async function run() {
    setBusy(true);
    setError("");
    setReport(null);
    setLimit(100);
    try {
      const response = await fetch("/api/products/results/audit", { method: "POST" });
      if (!response.ok) throw new Error(response.status === 403 ? "Нет доступа" : "Не удалось выполнить сверку");
      setReport(await response.json());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  const rows = (report?.rows ?? []).filter(row => String(row.code).includes(filter.trim()) &&
    (!newOnly || row.status !== "На 01.01"));
  return <main className={styles.audit}>
    <Link href="/base/results">← Результаты</Link>
    <h1>Сверка по товарам</h1>
    <p>С 01.01.2027 по Киеву. При первом запуске снимок создаётся, если его ещё нет.
      Сверка не изменяет товары. Для размеров магазина и общего количества эталон — остатки total.</p>
    <button disabled={busy} onClick={run}>{busy ? "Сверяем…" : "Проверить все товары"}</button>
    {error && <p role="alert">{error}</p>}
    {report?.pending && <p role="status">Сверка станет доступна 1 января 2027 года.</p>}
    {report?.rows && <>
      <p role="status">Проверено товаров — {report.checked}. Расхождений — {report.rows.length}.</p>
      <input aria-label="Код товара" placeholder="Код товара" value={filter} onChange={e => setFilter(e.target.value)} />
      <label><input type="checkbox" checked={newOnly} onChange={e => setNewOnly(e.target.checked)} /> Скрыть неизменившиеся с 01.01</label>
      <div className={styles.scroll}><table>
        <thead><tr>{["Код","Показатель","В товаре","Эталон","Разница","Разница на 01.01","Статус"].map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.slice(0, limit).map(row => <tr key={row.code + ":" + row.field}>
          {[row.code,row.field,row.actual,row.expected,row.delta,row.initial,row.status].map((v,i) => <td key={i}>{v ?? "—"}</td>)}
        </tr>)}</tbody>
      </table></div>
      {rows.length > limit && <button onClick={() => setLimit(limit + 100)}>Показать ещё</button>}
    </>}
  </main>;
}
