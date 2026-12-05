"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { getOrderStatusActions } from "@/lib/marketplaces/orderStatusActions";
import styles from "./styles.module.css";

export default function OrderStatusActions({ source, id, status }) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const actions = getOrderStatusActions(source, status);

  async function changeStatus(action) {
    if (action.confirm && !window.confirm(action.confirm)) return;
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/shop/online-order-status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source, id, status, nextStatus: action.status }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || "Не вдалося змінити статус замовлення.");
      }
      startTransition(() => router.refresh());
    } catch (error) {
      setError(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (!actions.length) return null;

  return (
    <div className={styles.statusActions} aria-busy={saving || refreshing}>
      {actions.map((action) => (
        <button key={action.status} type="button" disabled={saving || refreshing} onClick={() => changeStatus(action)}>
          {action.label}
        </button>
      ))}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
