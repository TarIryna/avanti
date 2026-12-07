"use client";

import { useState } from "react";
import { create, useModal } from "@ebay/nice-modal-react";
import { useQuery } from "@tanstack/react-query";
import { SelectControl } from "@/components/ui";
import { currencies } from "@/data/currencies";
import { years } from "@/data/years";
import Head from "../components/Head/Head";
import ReactModal from "../ReactModal";
import { Wrapper } from "../styles";
import * as S from "./styles";

const seasons = [...years].sort((a, b) => b.value - a.value);
const amountFormat = new Intl.NumberFormat("uk-UA", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});

const CompanyDebtsModal = create(({ id }) => {
  const { remove, visible } = useModal(id);
  const [season, setSeason] = useState(seasons[0].value);
  const { data, error, isPending, isFetching } = useQuery({
    queryKey: ["company-debts", "verified-operation-usd", season],
    enabled: visible,
    queryFn: async ({ signal }) => {
      const response = await fetch(`/api/company/debts?season=${season}`, { signal });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Не вдалося завантажити звіт про борги.");
      }
      const report = await response.json();
      if (!Array.isArray(report?.rows) || !report.totals || !Object.hasOwn(report, "totalUSD") ||
          report.rows.some((row) => !row?.balances || !Object.hasOwn(row, "totalUSD"))) {
        throw new Error("Сервер повернув застарілий формат звіту. Спробуйте відкрити звіт ще раз.");
      }
      return report;
    },
  });

  return (
    <ReactModal id={id} closeOnClickOutside={false}>
      <Wrapper>
        <S.Container>
          <Head close={remove} title="Борги постачальникам" />
          <S.Content aria-busy={isFetching}>
            <S.SeasonFilter>
              Сезон
              <SelectControl value={season} onChange={(event) => setSeason(Number(event.target.value))}>
                {seasons.map(({ value, name }) => <option key={value} value={value}>{name}</option>)}
              </SelectControl>
            </S.SeasonFilter>

            {isPending && <p role="status">Завантажуємо звіт…</p>}
            {error && <p role="alert">{error.message}</p>}
            {data?.rows.length === 0 && <p>За цей сезон немає платежів або накладних.</p>}
            {data?.totalUSD === null && <p>Для підсумку в USD уточніть курс або суму в USD в окремих операціях.</p>}
            {Boolean(data?.rows.length) && (
              <S.TableWrapper>
                <S.Table aria-label="Баланси постачальників за валютами">
                  <caption>Підсумок у USD за еквівалентами окремих операцій</caption>
                  <thead>
                    <tr>
                      <th scope="col">Постачальник</th>
                      {currencies.map(({ id, name }) => <th key={id} scope="col">{name}</th>)}
                      <th scope="col">Разом, USD</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.map(({ company, name, balances, totalUSD }) => (
                      <tr key={company}>
                        <th scope="row">{name}</th>
                        {currencies.map(({ id }) => (
                          <td key={id}>{balances[id] != null ? amountFormat.format(balances[id] / 100) : "—"}</td>
                        ))}
                        <td>{totalUSD == null ? "—" : amountFormat.format(totalUSD / 100)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">Разом</th>
                      {currencies.map(({ id }) => <td key={id}>{amountFormat.format((data.totals[id] ?? 0) / 100)}</td>)}
                      <td>{data.totalUSD == null ? "—" : amountFormat.format(data.totalUSD / 100)}</td>
                    </tr>
                  </tfoot>
                </S.Table>
              </S.TableWrapper>
            )}
          </S.Content>
        </S.Container>
      </Wrapper>
    </ReactModal>
  );
});

export default CompanyDebtsModal;
