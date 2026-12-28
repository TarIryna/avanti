import { useMemo, useState } from "react";
import { Button } from "@/components/ui";
import { fops, fopLabel } from "@/data/fops";
import { parseAmount, reconcile } from "@/helpers/terminalReport";
import * as S from "./styles";

const label = id => id == null ? "Без ФОП" : fopLabel(id);

function AmountRow({ cash = false, shop, date, fopId, expected = 0, actual, onSaved, money }) {
  const initial = actual == null ? "" : (actual / 100).toFixed(2);
  const [text, setText] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const cents = parseAmount(text);
  const dirty = text !== initial;
  async function save(event) {
    event.preventDefault();
    if (!dirty || saving || (text && cents == null)) return;
    if (!text && !window.confirm("Видалити збережену суму за цей день?")) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/base/terminal", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cash ? { kind: "cash", shop, date, cents } : { shop, date, fopId, cents }),
      });
      if (!response.ok) throw new Error();
      onSaved(await response.json());
      setText(cents == null ? "" : (cents / 100).toFixed(2));
    } catch {
      setError("Не вдалося зберегти суму.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <tr>
      <td>{date}</td>{!cash && <><td>{label(fopId)}</td><td>{money(expected)}</td></>}
      <td>
        {!cash && fopId == null ? "ФОП не вказано в операції" : (
          <form onSubmit={save}>
            <input aria-label={date + " · " + (cash ? "Різниця в касі" : label(fopId))} inputMode={cash ? "text" : "decimal"} placeholder="Не введено"
              value={text} disabled={saving} onChange={event => { setText(event.target.value); setError(""); }} />
            <Button type="submit" disabled={saving || !dirty || Boolean(text && cents == null)}>
              {saving ? "Збереження…" : !text && dirty ? "Видалити" : "Зберегти"}
            </Button>
            {text && cents == null && <S.Error>Введіть суму до двох знаків після коми.</S.Error>}
            {error && <S.Error role="alert">{error}</S.Error>}
          </form>
        )}
      </td>
      <td>{dirty ? "Не збережено" : actual == null ? "—" : cash
        ? (actual > 0 ? "Надлишок" : actual < 0 ? "Нестача" : "Збігається")
        : money(actual - expected)}</td>
    </tr>
  );
}

export default function TerminalReport({ data, formatMoney }) {
  const { shop, from, to, payments } = data;
  const [entries, setEntries] = useState(data.entries);
  const [cashByDate, setCashByDate] = useState(() => new Map(data.cashDifferences.map(row => [row.date, row.cents])));
  function saveCash({ date, cents }) {
    setCashByDate(previous => {
      const next = new Map(previous);
      if (cents == null) next.delete(date);
      else next.set(date, cents);
      return next;
    });
  }
  const [start, setStart] = useState(to);
  const { totals, daily } = useMemo(() => reconcile(payments, entries), [payments, entries]);
  const money = cents => formatMoney(cents / 100);
  const total = totals.reduce((sum, row) => ({
    days: sum.days + row.days, expected: sum.expected + row.expected, actual: sum.actual + row.actual,
    missing: sum.missing + row.missing, differences: sum.differences + row.differences,
  }), { days: 0, expected: 0, actual: 0, missing: 0, differences: 0 });
  const shift = days => new Date(Date.parse(start) + days * 86400000).toISOString().slice(0, 10);
  const dates = Array.from({ length: 7 }, (_, i) => shift(-i)).filter(day => day >= from && day <= start);
  function onSaved(entry) {
    setEntries(previous => {
      const rest = previous.filter(row => row.date !== entry.date || row.fopId !== entry.fopId);
      return entry.cents == null ? rest : [...rest, entry];
    });
  }
  return (
    <S.Report>
      <S.ReportTitle>Звірка термінала і каси · Магазин {shop} · {from} — {to}</S.ReportTitle>
      <p>Різниця = сума з термінала мінус сума операцій. Повернення зменшують підсумок.</p>
      <S.TableScroll>
        <S.Table>
          <thead><tr><th>ФОП</th><th>За операціями</th><th>Введено</th><th>Різниця</th><th>Стан</th></tr></thead>
          <tbody>
            {[...totals, { ...total, all: true }].map(row => (
              <tr key={row.all ? "all" : String(row.fopId)}>
                <td>{row.all ? <strong>Усього</strong> : label(row.fopId)}</td>
                <td>{money(row.expected)}</td><td>{row.days === row.missing ? "—" : money(row.actual)}</td>
                <td>{!row.days || row.missing ? "—" : money(row.actual - row.expected)}</td>
                <td>{!row.days ? "Немає даних" : row.missing || row.differences
                  ? <S.Error>Без даних: {row.missing} · Розбіжностей: {row.differences}</S.Error>
                  : "Збігається"}</td>
              </tr>
            ))}
          </tbody>
        </S.Table>
      </S.TableScroll>
      <S.SectionTitle>Звірка за днями</S.SectionTitle>
      {from !== to && <S.TerminalNav>
        <Button type="button" disabled={dates.includes(from)} onClick={() => setStart(shift(-7))}>Раніше</Button>
        <input type="date" aria-label="Останній день на сторінці" min={from} max={to} value={start}
          onChange={event => { const day = event.target.value; if (day >= from && day <= to) setStart(day); }} />
        <Button type="button" disabled={start === to} onClick={() => setStart(shift(7) > to ? to : shift(7))}>Пізніше</Button>
      </S.TerminalNav>}
      <S.SectionTitle>Розбіжності в касі</S.SectionTitle>
      <p>Введіть різницю за весь магазин за день. Наприклад, +50 — надлишок, -20 — нестача, 0 — каса збігається.</p>
      <S.TableScroll>
        <S.TerminalTable>
          <thead><tr><th>Дата</th><th>Різниця в касі, грн</th><th>Стан</th></tr></thead>
          <tbody>{dates.map(date => <AmountRow cash key={date} date={date} shop={shop}
            actual={cashByDate.get(date)} onSaved={saveCash} />)}</tbody>
        </S.TerminalTable>
      </S.TableScroll>
      <S.SectionTitle>Денні суми термінала, грн</S.SectionTitle>
      <p>Введіть суму за день для кожного ФОП і збережіть рядок. Якщо сума нульова, введіть 0.</p>
      <S.TableScroll>
        <S.TerminalTable>
          <thead><tr><th>Дата</th><th>ФОП</th><th>За операціями</th><th>За терміналом, грн</th><th>Різниця</th></tr></thead>
          <tbody>
            {dates.map(date => [...fops.map(fop => fop.id), null].map(fopId => {
              const key = date + ":" + fopId;
              const row = daily.get(key);
              if (fopId == null && !row) return null;
              return <AmountRow key={key} date={date} fopId={fopId} shop={shop} {...row} onSaved={onSaved} money={money} />;
            }))}
          </tbody>
        </S.TerminalTable>
      </S.TableScroll>
    </S.Report>
  );
}
