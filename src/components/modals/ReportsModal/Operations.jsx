import { editablePayment, lineTerminal, splitPayment } from "@/helpers/dayPayment";
import * as S from './styles'
import React from 'react';
import { getOperationName, getVendor } from '@/data';
import ImageWrapper from "@/components/Product/ImageWrapper";

function PaymentEditor({ row, shop, onPayment, close }) {
  const [amount, setAmount] = React.useState(String(lineTerminal(row)));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");
  const split = splitPayment(row, amount);
  async function save(event) {
    event.preventDefault();
    if (!split || saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/shop/day/" + encodeURIComponent(shop), {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row._id, previous: row.terminal ?? 0, amount }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Не вдалося зберегти оплату");
        return;
      }
      onPayment(row._id, result.terminal);
      close();
    } catch {
      setError("Не вдалося зберегти оплату. Перевірте звіт повторно.");
    } finally {
      setSaving(false);
    }
  }
  return <tr className="payment-editor"><td colSpan={11}>
    <S.PaymentForm onSubmit={save}>
      <label>Термінал за {Math.abs(row.quantity)} шт., грн
        <input autoFocus inputMode="decimal" value={amount} disabled={saving}
          onFocus={e => e.target.select()} onChange={e => { setAmount(e.target.value); setError(""); }} />
      </label>
      <span aria-live="polite">{split ? "Готівка " + split.cash.toFixed(2) + " грн" :
        "Введіть від 0 до " + (row.salePrice * Math.abs(row.quantity)).toFixed(2) + " грн"}</span>
      <button type="submit" disabled={!split || saving}>Зберегти</button>
      <button type="button" disabled={saving} onClick={close}>Скасувати</button>
      {error && <span role="alert">{error}</span>}
    </S.PaymentForm>
  </td></tr>;
}

const Operations = ({ operations, withPhotos = false, shop, onPayment }) => {
  const [editing, setEditing] = React.useState(null);
  if (!operations || !Array.isArray(operations) || !operations.length) {
    return <div>Нема списку операцій</div>;
  }

  // 1. Группируем операции по типу (например, item.operationType или item.productType)
  // Замените 'operationType' на точное имя поля из вашего объекта, по которому идет группировка
  const groupedOperations = operations.reduce((acc, item) => {
    const type = item.type || 'Інше'; 
    if (!acc[type]) acc[type] = [];
    acc[type].push(item);
    return acc;
  }, {});


  return (
    <div>
      <S.Title className="day-report-section day-report-operations-title">Операції</S.Title>
      <S.Table className="day-report-operations">
        <colgroup>
          {withPhotos && <col style={{ width: 80 }} />}
          <col style={{ width: "8%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "8%" }} />
          <col span={2} style={{ width: "5%" }} />
          <col style={{ width: "4%" }} />
          <col style={{ width: "26%" }} />
          <col style={{ width: "8%" }} />
          {!withPhotos && <col style={{ width: "7%" }} />}
          <col style={{ width: "11%" }} />
          <col />
        </colgroup>
        <thead>
          <tr>
            {withPhotos && <th>Фото</th>}
            <th>Код товара</th>
            <th>Марка</th>
            <th>Модель</th>
            <th>Ціна 1</th>
            <th>Ціна 2</th>
            <th aria-label="Кількість">
              <abbr title="Кількість">К-ть</abbr>
            </th>
            <th className="day-report-sizes">Розмір</th>
            <th>Ціна продажу</th>
            {!withPhotos && <th>Термінал</th>}
            <th>Телефон клієнта</th>
            <th>Коментар</th>
          </tr>
        </thead>
        
        <tbody>
          {Object.entries(groupedOperations).map(([type, items]) => {
            const reportItems = withPhotos ? items : [...items].sort((first, second) =>
              String(first.code ?? "").localeCompare(String(second.code ?? ""), "uk", { numeric: true })
            );
            // Подсчитываем общее количество пар в текущей группе
            const totalQuantity = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
            
            return (
              <React.Fragment key={type}>
                {/* Строка-заголовок для группы */}
                <tr className="day-report-group" style={{ backgroundColor: '#f5f5f5', fontWeight: 'bold' }}>
                  <td colSpan={11} style={{ textAlign: 'left' }}>
                    📦 {getOperationName(type, "ukr")}
                  </td>
                </tr>

                {/* Строки с товарами этой группы */}
                {reportItems.map((item) => (
                  <React.Fragment key={item._id}>
                  <tr>
                    {withPhotos && (
                      <td>
                        <S.OperationPhoto>
                          <ImageWrapper
                            src={item.image || item.product?.small_image || item.product?.images?.[0] || "/default.webp"}
                            alt={`Товар ${item.code}`}
                            fill
                            sizes="72px"
                          />
                        </S.OperationPhoto>
                      </td>
                    )}
                    <td>{item.code}</td>
                    <td>{getVendor(item.product?.vendor)}</td>
                    <td>{item.product?.model}</td>
                    <td>{item.product?.price2 ?? item.product?.price}</td>
                    <td>{item.product?.price2 ? item.product?.price : ""}</td>
                    <td>{item.quantity}</td>
                    <td className="day-report-sizes">
                      {item.size?.filter(({ size }) => withPhotos || !/^один\s+розмір$/iu.test(String(size).trim()))
                        .map(({ size, q }, index, sizes) => (
                        <React.Fragment key={index}>
                          {index > 0 && " "}
                          <span style={{ whiteSpace: "nowrap" }}>
                            {size}-{q}{index < sizes.length - 1 && ","}
                          </span>
                        </React.Fragment>
                      ))}
                    </td>
                    <td>{item.salePrice}</td>
                    {!withPhotos && <td>{onPayment && editablePayment(item) ?
                      <S.PaymentButton type="button" title="Змінити суму термінала за весь рядок"
                        disabled={!!editing} onClick={() => setEditing(item._id)}>
                        {lineTerminal(item).toFixed(2)}<span className="payment-pencil"> ✎</span>
                      </S.PaymentButton> : lineTerminal(item)}</td>}
                    <td style={{ whiteSpace: "nowrap" }}>{item.clientPhone || "—"}</td>
                    <td>{item.comment}</td>
                  </tr>
                  {editing === item._id && <PaymentEditor row={item} shop={shop}
                    onPayment={onPayment} close={() => setEditing(null)} />}
                  </React.Fragment>
                ))}

                {/* Строка подведения итогов по группе */}
                {!withPhotos && <tr style={{ fontWeight: 'bold' }}>
                  <td colSpan={5} style={{ textAlign: 'right' }}>Всього пар:</td>
                  <td>{totalQuantity}</td>
                  <td colSpan={5}></td> {/* Пустые ячейки для выравнивания */}
                </tr>}
              </React.Fragment>
            );
          })}
        </tbody>
      </S.Table>
    </div>
  );
};

export default Operations;
