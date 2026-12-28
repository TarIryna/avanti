"use client";
import { InputControl } from '@/components/ui/Input/Input';


import { useRef, useState } from "react";
import { Button } from "@/components/ui";
import Operations from "@/components/modals/ReportsModal/Operations";
import PrintDayReportButton from "@/components/modals/ReportsModal/PrintDayReportButton";
import ButtonArrival from "@/components/Shop/ButtonArrival";
import { spendings as spendingTypes } from "@/data/spendings";
import { getStaffName } from "@/data/staff";
import * as S from "./styles";
import TerminalReport from "./TerminalReport";
import { terminalCents } from "@/helpers/terminalReport";
import SizeCheck from "./SizeCheck";

const getTodayInKyiv = () => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Kyiv",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date()).filter(({ type }) => type !== "literal").map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};

const formatMoney = (value) => new Intl.NumberFormat("uk-UA", {
  style: "currency",
  currency: "UAH",
  maximumFractionDigits: 2,
}).format(Number(value) || 0);

const ShopReportPage = () => {
  const [date, setDate] = useState(getTodayInKyiv);
  const [to, setTo] = useState(getTodayInKyiv);
  const [terminal, setTerminal] = useState(null);
  const [shop, setShop] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(null);
  const [exportError, setExportError] = useState("");
  const reportRef = useRef(null);

  const loadReport = async (event, reconcile = false) => {
    event.preventDefault();
    if (!date || !to || date > to || !Number.isSafeInteger(Number(shop)) || Number(shop) <= 0) {
      setError("Вкажіть коректний період та коректний номер магазину.");
      return;
    }

    setLoading(true);
    setError("");
    setReport(null);
    setTerminal(null);
    try {
      const response = await fetch(reconcile
        ? `/api/base/terminal?shop=${Number(shop)}&from=${date}&to=${to}`
        : `/api/shop/day/${Number(shop)}?start=${date}&end=${to}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не вдалося отримати звіт");
      if (reconcile) setTerminal({ ...result, shop: Number(shop), from: date, to });
      else setReport({ ...result, date: date === to ? date : `${date} — ${to}` });
    } catch (requestError) {
      setError(requestError.message || "Не вдалося отримати звіт");
    } finally {
      setLoading(false);
    }
  };

  const downloadExport = async (event, kind) => {
    setExportError("");
    const isOperations = kind === "operations";
    const isStock = kind === "stock";
    const form = event.currentTarget.form;
    if (!isStock && !(isOperations ? form.reportValidity() : form.elements.namedItem("from").reportValidity() && form.elements.namedItem("to").reportValidity())) return;
    if (isStock && (!Number.isSafeInteger(Number(shop)) || Number(shop) < 1)) {
      setExportError("Для експорту залишків вкажіть коректний номер магазину.");
      form.elements.namedItem("shop").focus();
      return;
    }
    if (isOperations && shop && (!Number.isSafeInteger(Number(shop)) || Number(shop) < 1)) {
      setExportError("Вкажіть коректний номер магазину або залиште його порожнім.");
      return;
    }

    setExporting(kind);
    try {
      const params = new URLSearchParams(isStock ? {} : { from: date, to });
      if (isStock || (isOperations && shop)) params.set("shop", String(Number(shop)));
      const response = await fetch(`/api/base/export/${kind}?${params}`);
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        setExportError(result?.error || "Не вдалося виконати експорт.");
        return;
      }

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      const fileNames = {
        operations: `operations-${params.get("shop") || "all"}-from-${date}-to-${to}.csv`,
        products: `products-from-${date}-to-${to}.csv`,
        stock: `stock-shop-${params.get("shop")}.csv`,
      };
      link.download = fileNames[kind];
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportError("Не вдалося завантажити файл експорту.");
    } finally {
      setExporting(null);
    }
  };

  const operations = report?.operations || [];
  const netQuantity = operations.reduce((total, operation) => total + Number(operation.quantity || 0), 0);
  const salesTotal = operations.reduce((total, operation) => total - Number(operation.quantity || 0) * Number(operation.salePrice || 0), 0);
  const terminalTotal = operations.reduce((total, operation) => total + terminalCents(operation), 0) / 100;
  const totalSpendings = (report?.spendings || []).reduce((total, spending) => total + Number(spending.amount || 0), 0);
  const getSpendingName = (type) => spendingTypes.find((item) => item.id === Number(type))?.ukr || `Тип ${type}`;

  return (
    <section className="container page">
      <S.Title>Звіт магазину за період</S.Title>
      <S.Form onSubmit={loadReport} onChange={() => { setReport(null); setTerminal(null); setError(""); setExportError(""); }}>
        <S.Field>
          <span>Дата від</span>
          <InputControl type="date" name="from" disabled={loading} value={date} onChange={(event) => setDate(event.target.value)} required />
        </S.Field>
        <S.Field>
          <span>Дата до</span>
          <InputControl type="date" name="to" min={date} disabled={loading} value={to} onChange={event => setTo(event.target.value)} required />
        </S.Field>
        <S.Field>
          <span>Номер магазину</span>
          <InputControl type="number" name="shop" disabled={loading} min="1" step="1" value={shop} onChange={(event) => setShop(event.target.value)} placeholder="Наприклад, 1" />
        </S.Field>
        <Button type="submit" disabled={loading}>{loading ? "Завантаження…" : "Показати звіт"}</Button>
        <Button type="button" disabled={loading} onClick={event => loadReport(event, true)}>Звірити термінал і касу</Button>
        <Button type="button" onClick={(event) => downloadExport(event, "operations")} disabled={Boolean(exporting)}>
          {exporting === "operations" ? "Експорт…" : "Експорт операцій CSV"}
        </Button>
        <Button type="button" onClick={(event) => downloadExport(event, "products")} disabled={Boolean(exporting)}>
          {exporting === "products" ? "Експорт…" : "Експорт нових товарів CSV"}
        </Button>
        <Button type="button" onClick={(event) => downloadExport(event, "stock")} disabled={Boolean(exporting)}>
          {exporting === "stock" ? "Експорт…" : "Експорт залишків CSV"}
        </Button>
        <SizeCheck />
      </S.Form>
      <S.ArrivalAction>
        <span>Операції та нові товари експортуються за вибраний період включно. Залишки експортуються на поточний момент для вказаного магазину.</span>
      </S.ArrivalAction>
      {exportError && <S.Error role="alert">{exportError}</S.Error>}
      {[1, 2].includes(Number(shop)) && (
        <S.ArrivalAction>
          <ButtonArrival shop={shop} from={date} to={to} label="Прихід зі списань за період" />
          <span>Для магазину {shop} будуть запропоновані списання магазину {Number(shop) === 1 ? 2 : 1}.</span>
        </S.ArrivalAction>
      )}

      {error && <S.Error role="alert">{error}</S.Error>}

      {terminal && <TerminalReport data={terminal} formatMoney={formatMoney} />}
      {report && (
        <S.Report>
          <PrintDayReportButton reportRef={reportRef} />
          <div ref={reportRef}>
            <S.ReportTitle className="day-report-heading">Магазин {report.shop} · {report.date}</S.ReportTitle>
            <S.Metrics className="day-report-summary">
              <S.Metric><span>Поточний залишок</span><strong>{report.total ?? 0} пар</strong></S.Metric>
              <S.Metric><span>Зміна кількості за період</span><strong>{netQuantity} пар</strong></S.Metric>
              <S.Metric><span>Продажі / повернення</span><strong>{formatMoney(salesTotal)}</strong></S.Metric>
              <S.Metric><span>Оплата терміналом</span><strong>{formatMoney(terminalTotal)}</strong></S.Metric>
              <S.Metric><span>Готівка</span><strong>{formatMoney(salesTotal - terminalTotal)}</strong></S.Metric>
              <S.Metric><span>Витрати</span><strong>{formatMoney(totalSpendings)}</strong></S.Metric>
            </S.Metrics>

            <S.SectionTitle className="day-report-section">Операції ({operations.length})</S.SectionTitle>
            <S.TableScroll><Operations operations={operations} shop={report.shop} withStock /></S.TableScroll>

            <S.SectionTitle className="day-report-section">Витрати ({report.spendings?.length || 0})</S.SectionTitle>
            {report.spendings?.length ? (
              <S.TableScroll>
                <S.Table>
                  <thead><tr><th>Тип</th><th>Сума</th><th>Коментар</th><th>Дата й час</th></tr></thead>
                  <tbody>
                    {report.spendings.map((spending) => (
                      <tr key={spending._id}>
                        <td>
                          {getSpendingName(spending.type)}
                          {Number(spending.type) === 13 && (
                            <div>
                              <strong>{getStaffName(spending.staff) || "Продавця не вказано"}</strong>
                              {" · "}
                              {spending.hours > 0 ? `${spending.hours} год.` : "Години не вказано"}
                            </div>
                          )}
                        </td>
                        <td>{formatMoney(spending.amount)}</td>
                        <td>{spending.comment || "—"}</td>
                        <td>{new Date(spending.createdAt).toLocaleString("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Kyiv" })}</td>
                      </tr>
                    ))}
                  </tbody>
                </S.Table>
              </S.TableScroll>
            ) : <S.Empty>Витрат за цей період немає.</S.Empty>}
          </div>
        </S.Report>
      )}
    </section>
  );
};

export default ShopReportPage;
