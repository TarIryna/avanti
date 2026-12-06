"use client";

import { useEffect, useRef, useState } from "react";
import { InputControl } from "@/components/ui";
import { giftDesigns, electronicGiftNominals } from "@/lib/gifts";
import { displayGiftDate, downloadGift, giftArtPath, giftBarcodeBars, giftLogoPath } from "./giftImage";
import styles from "./styles.module.css";

const nominals = Object.entries(electronicGiftNominals).sort((a, b) => a[1] - b[1]);

function Certificate({ amount, design, barcode, validThrough, sandbox }) {
  const encoded = barcode ? giftBarcodeBars(barcode) : null;
  return <article className={styles.certificate} aria-label="Подарунковий сертифікат">
    <div className={styles.art} style={{ backgroundImage: `url(${giftArtPath(design)})` }}>
      <p>{giftDesigns[design]}</p>
      <h2>Подарунковий сертифікат</h2>
    </div>
    <div className={styles.details}>
      <strong className={styles.amount}>{amount} грн</strong>
      {encoded ? <>
        <svg className={styles.barcode} viewBox={`0 0 ${encoded.width} 42`} role="img"
          aria-label={`Штрихкод ${barcode}`} shapeRendering="crispEdges">
          {encoded.bars.map(({ x, width }) => <rect key={x} x={x} width={width} height="42" />)}
        </svg>
        <p className={styles.digits}>{barcode}</p>
        <p>Дійсний до {displayGiftDate(validThrough)} включно</p>
      </> : <p>Дійсний протягом року від дати покупки</p>}
      {sandbox && <p className={styles.testLabel}>ТЕСТОВИЙ</p>}
      <img className={styles.logo} src={giftLogoPath} alt="AVANTI" width="125" height="84" />
    </div>
  </article>;
}

export default function GiftsCheckout({ purchase }) {
  const [code, setCode] = useState(nominals[0][0]);
  const [design, setDesign] = useState("birthday");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const submitting = useRef(false);

  useEffect(() => {
    if (!purchase) return;
    const controller = new AbortController();
    let timer;
    let attempts = 0;
    async function checkPayment() {
      try {
        const response = await fetch(`/api/gifts?purchase=${encodeURIComponent(purchase)}`, {
          cache: "no-store", signal: controller.signal,
        });
        if (response.status === 404) throw new Error("Сертифікат за цим посиланням не знайдено.");
        if (!response.ok) throw new Error("Не вдалося перевірити оплату. Спробуйте ще раз.");
        const payment = await response.json();
        if (controller.signal.aborted) return;
        setResult(payment);
        if (payment.status === "pending" && ++attempts < 20) {
          timer = setTimeout(checkPayment, 3000);
        }
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message);
      }
    }
    setResult(null);
    setError("");
    checkPayment();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [purchase, refresh]);

  async function checkout(event) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/gifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, design }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Не вдалося відкрити оплату.");

      const form = document.createElement("form");
      form.method = "POST";
      form.action = "https://www.liqpay.ua/api/3/checkout";
      for (const name of ["data", "signature"]) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = payload.checkout[name];
        form.append(input);
      }
      document.body.append(form);
      form.submit();
    } catch (failure) {
      setError(failure.message);
      setLoading(false);
      submitting.current = false;
    }
  }

  async function saveCertificate() {
    setError("");
    try {
      await downloadGift(result);
    } catch {
      setError("Не вдалося завантажити зображення. Спробуйте ще раз.");
    }
  }

  return <section className={`container page ${styles.page}`}>
    <h1>Подарункові сертифікати</h1>
    {purchase ? <div className={styles.result}>
      {result?.status === "paid" && <>
        <Certificate {...result} />
        <button className={styles.primary} type="button" onClick={saveCertificate}>Завантажити сертифікат</button>
      </>}
      {!error && (!result || result.status === "pending") && <p role="status">Очікуємо підтвердження оплати від LiqPay.</p>}
      {result?.status === "failed" && <p role="status">Оплату не підтверджено.</p>}
      {result?.status === "redeemed" && <p role="status">Цей сертифікат уже використано.</p>}
      {result?.status === "reversed" && <p role="status">Оплату повернено. Сертифікат недійсний.</p>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      {result?.status !== "paid" && (error || result?.status === "pending" || result?.status === "failed") && (
        <button className={styles.secondary} type="button" onClick={() => setRefresh((count) => count + 1)}>Перевірити оплату</button>
      )}
      <a className={styles.back} href="/info/gifts">Обрати інший сертифікат</a>
    </div> : <>
      <div className={styles.builder}>
        <Certificate amount={electronicGiftNominals[code]} design={design} />
        <form className={styles.form} onSubmit={checkout}>
          <fieldset>
            <legend>Номінал</legend>
            <div className={styles.nominals}>
              {nominals.map(([id, amount]) => <label key={id} className={styles.option}>
                <InputControl type="radio" name="nominal" value={id} checked={code === id} onChange={() => setCode(id)} />
                <span>{amount} грн</span>
              </label>)}
            </div>
          </fieldset>
          <fieldset>
            <legend>Оформлення</legend>
            <div className={styles.designs}>
              {Object.entries(giftDesigns).map(([id, label]) => <label key={id} className={styles.option}>
                <InputControl type="radio" name="design" value={id} checked={design === id} onChange={() => setDesign(id)} />
                <span><img src={giftArtPath(id)} alt="" />{label}</span>
              </label>)}
            </div>
          </fieldset>
          <button className={styles.primary} type="submit" disabled={loading}>
            {loading ? "Відкриваємо оплату…" : `Оплатити ${electronicGiftNominals[code]} грн`}
          </button>
          {error && <p className={styles.error} role="alert">{error}</p>}
        </form>
      </div>
      <p className={styles.note}>Після оплати завантажте сертифікат та покажіть його штрихкод у магазині AVANTI. Під час покупки із сертифікатом можна скористатися карткою на знижку.</p>
    </>}
  </section>;
}
