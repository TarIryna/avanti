import { getCurrencyName, getCurrencySymbol } from "@/data/currencies";
import { getYearById } from "@/data";
import { sumKnownAmounts, toMinorUnits } from "@/helpers/companyBalance";
import * as S from "./styles";

const amountFormat = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });
const balanceFormat = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

function formatAmount(amount, symbol, signed = false) {
  return amount === null ? "Потрібна звірка" : `${(signed ? balanceFormat : amountFormat).format(amount / 100)} ${symbol}`;
}

function Balance({ amount, symbol }) {
  const color = amount === null || amount === 0 ? undefined : amount > 0 ? "#2e7d32" : "#c62828";
  return <span style={{ color }}>{formatAmount(amount, symbol, true)}</span>;
}

export default function Results({ results }) {
  if (!results) return null;

  const seasons = [...new Set([...Object.keys(results.payments), ...Object.keys(results.invoices)])]
    .sort((a, b) => Number(b) - Number(a));

  return (
    <S.Wrapper>
      <S.Table>
        <caption>Підсумок у USD за еквівалентами окремих операцій</caption>
        <thead>
          <tr>
            <th>Сезон</th>
            <th>Валюта</th>
            <th>Платежи</th>
            <th>Накладные</th>
            <th>Итог</th>
          </tr>
        </thead>
        {seasons.map((season) => {
          const payments = results.payments[season] ?? {};
          const invoices = results.invoices[season] ?? {};
          const currencies = [...new Set([...Object.keys(payments), ...Object.keys(invoices)])].sort();
          const entries = currencies.map((currency) => {
            const paid = payments[currency]?.amount ?? 0;
            const invoiced = invoices[currency]?.total ?? 0;
            const balance = toMinorUnits(paid - invoiced);
            const paidUSD = payments[currency] ? payments[currency].usdCents : 0;
            const invoicedUSD = invoices[currency] ? invoices[currency].usdCents : 0;
            return {
              currency, paid, invoiced, balance,
              paidUSD,
              invoicedUSD,
              balanceUSD: paidUSD === null || invoicedUSD === null ? null : paidUSD - invoicedUSD,
            };
          });
          const seasonName = getYearById(Number(season));

          return (
            <tbody key={season} style={{ borderBottom: "2px solid #333" }}>
              {entries.map(({ currency, paid, invoiced, balance, paidUSD, invoicedUSD, balanceUSD }) => {
                const symbol = getCurrencySymbol(currency);
                return (
                  <tr key={currency}>
                    <td>{seasonName}</td>
                    <td>{getCurrencyName(currency)}</td>
                    <td>
                      <div>{formatAmount(toMinorUnits(paid), symbol)}</div>
                      {currency !== "1" && <small>{formatAmount(paidUSD, "$")}</small>}
                    </td>
                    <td>
                      <div>{formatAmount(toMinorUnits(invoiced), symbol)}</div>
                      {currency !== "1" && <small>{formatAmount(invoicedUSD, "$")}</small>}
                    </td>
                    <td style={{ fontWeight: "bold" }}>
                      <div><Balance amount={balance} symbol={symbol} /></div>
                      {currency !== "1" && <small><Balance amount={balanceUSD} symbol="$" /></small>}
                    </td>
                  </tr>
                );
              })}
              {entries.length > 1 && (
                <tr style={{ backgroundColor: "#f5f5f5", fontWeight: "bold" }}>
                  <td>{seasonName}</td>
                  <td>Всего USD</td>
                  <td>{formatAmount(sumKnownAmounts(entries.map(({ paidUSD }) => paidUSD)), "$")}</td>
                  <td>{formatAmount(sumKnownAmounts(entries.map(({ invoicedUSD }) => invoicedUSD)), "$")}</td>
                  <td><Balance amount={sumKnownAmounts(entries.map(({ balanceUSD }) => balanceUSD))} symbol="$" /></td>
                </tr>
              )}
            </tbody>
          );
        })}
      </S.Table>
    </S.Wrapper>
  );
}
