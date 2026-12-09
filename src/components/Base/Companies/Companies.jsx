"use client";
import Link from 'next/link';
import { useMemo } from 'react';
import * as S from './styles';
import { companies } from '@/data/companies';
import { Button, Select } from '../../ui';
import { Controller, FormProvider, useForm, useWatch } from 'react-hook-form';
import { Title } from '../styles';
import { MODALS } from '@/constants/constants';
import { registerDynamicModal } from '@/helpers/useDynamicModal';
import { useModal } from '@ebay/nice-modal-react';
import Invoices from './Invoices';
import Payments from './Payments';
import Results from './Results';
import { useQuery } from '@tanstack/react-query';
import { operationUsdCents, sumKnownAmounts } from "@/helpers/companyBalance";

// Регистрация модалок остается на месте
registerDynamicModal(MODALS.PAYMENT, import("@/components/modals/PaymentModal/PaymentModal"));
registerDynamicModal(MODALS.INVOICE, import("@/components/modals/InvoiceModal/InvoiceModal"));
registerDynamicModal(MODALS.CURRENCY, import("@/components/modals/CurrencyModal/CurrencyModal"));
registerDynamicModal(MODALS.PREORDER_MODAL, import("@/components/modals/PreorderModal/PreorderModal"));
registerDynamicModal(MODALS.COMPANY_DEBTS, import("../../modals/CompanyDebtsModal/CompanyDebtsModal.jsx"));

// 1. Выносим чистую функцию запроса ЗА ПРЕДЕЛЫ компонента
// Теперь она не пересоздается при ререндерах и не образует лишних замыканий
const fetchCompanyData = async (id) => {
  if (!id) return null;
  const res = await fetch(`/api/company/${id}`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' }
  });
  if (!res.ok) {
    throw new Error('Ошибка при загрузке данных компании');
  }
  return res.json();
};

const CompaniesPage = () => {
  const { show: showPaymentModal } = useModal(MODALS.PAYMENT);
  const { show: showInvoiceModal } = useModal(MODALS.INVOICE);
  const { show: showCurrency } = useModal(MODALS.CURRENCY);
  const { show: showPreorder } = useModal(MODALS.PREORDER_MODAL);
  const { show: showDebts } = useModal(MODALS.COMPANY_DEBTS);

  const methods = useForm({
    defaultValues: { company: null },
  });

  const { control } = methods;

  // 2. Используем useWatch вместо watch. 
  // Передаем control, чтобы изолировать подписку на изменение конкретного поля 'company'
  const currentCompany = useWatch({
    control,
    name: 'company',
  });

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['company', currentCompany],
    queryFn: () => fetchCompanyData(currentCompany),
    enabled: !!currentCompany,
  });

  // Пересчет данных через useMemo (остается без изменений, так как зависит только от data)
  const results = useMemo(() => {
    if (!data || !Array.isArray(data.payments) || !Array.isArray(data.invoices)) {
      return { company: {}, payments: [], invoices: [] };
    }

    const paymentsResults = data.payments.reduce((acc, item) => {
      const { season, currency, amount, amountUSD, rate } = item;
      if (!acc[season]) acc[season] = {};
      if (!acc[season][currency]) {
        acc[season][currency] = { amount: 0, usdCents: 0 };
      }
      acc[season][currency].amount += amount || 0;
      acc[season][currency].usdCents = sumKnownAmounts([
        acc[season][currency].usdCents, operationUsdCents(amount, currency, amountUSD, rate),
      ]);
      return acc;
    }, {});

    const invoicesResults = data.invoices.reduce((acc, item) => {
      const { season, currency, total, totalUSD, rate } = item;
      if (!acc[season]) acc[season] = {};
      if (!acc[season][currency]) {
        acc[season][currency] = { total: 0, usdCents: 0 };
      }
      acc[season][currency].total += total || 0;
      acc[season][currency].usdCents = sumKnownAmounts([
        acc[season][currency].usdCents, operationUsdCents(total, currency, totalUSD, rate),
      ]);
      return acc;
    }, {});

    return { payments: paymentsResults, invoices: invoicesResults };
  }, [data]);

   return (
      <section className="container page">
        <Title>{ data?.company?.name ? data.company.name : 'ПОСТАВЩИКИ'}</Title>
          <FormProvider {...methods}>
            <S.Form onSubmit={(e) => {
                  e.preventDefault(); // Блокируем стандартную отправку браузера при Enter
                  handleSubmit(onSubmit)(e);
                }}>
               <Controller
                      control={control}
                      name="company"
                      render={({ field }) => (
                        <Select 
                          options={companies} 
                          label="Поставщики"
                          placeholder="Поставщик..."
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange} 
                          tabIndex={1}
                        />
                      )}
                    />
                <S.CompanyActions>
                  <Button
                    as={Link}
                    href={currentCompany ? { pathname: "/shop/new", query: { company: currentCompany } } : "/shop/new"}
                    fullWidth
                  >
                    Новый товар
                  </Button>
                  <Button type="button" fullWidth onClick={() => showPaymentModal({company: currentCompany})}>Новый платеж</Button>
                  <Button type="button" fullWidth onClick={() => showInvoiceModal({company: currentCompany})}>Новая накладная</Button>
                  <Button type="button" fullWidth onClick={() => showPreorder({company: currentCompany})}>Новый заказ</Button>
                  <Button type="button" fullWidth onClick={() => showCurrency()}>Внести новий курс</Button>
                  <Button type="button" fullWidth onClick={() => showDebts()}>Долги</Button>
                </S.CompanyActions>
            </S.Form>
      </FormProvider>
      {data && 
        <>
        {results && <Results results={results}/>}
        <S.Grid>
          {!!data.payments?.length && !isLoading && !isError && <Payments payments={data.payments} />}
          {!!data.invoices?.length && !isLoading &&  !isError && <Invoices invoices={data.invoices} />}
        </S.Grid>
        </>}
      </section>
    )
};

export default CompaniesPage;



