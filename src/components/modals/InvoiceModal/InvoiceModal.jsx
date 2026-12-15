import { sumInvoicePairs } from "@/helpers/invoiceQuantity";
import { create, useModal } from "@ebay/nice-modal-react";
import React, { useEffect, useRef, useState } from "react";
import ReactModal from "../ReactModal";
import Head from "../components/Head/Head";
import { useForm, FormProvider, Controller } from "react-hook-form";
import { Input, Select, Button } from "@/components/ui";
import { Wrapper } from "../styles";
import * as S from "./styles";
import { getRate, lastSeasonValue, years } from "@/data";
import { companies } from "@/data/companies";
import { currencies, getCurrencyName } from "@/data/currencies";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { getVendor, getColorSimple } from "@/data";
import { getDateLocal } from "@/helpers/getDate";
import { hasInvalidHryvniaRate } from "@/helpers/companyBalance";
import InvoiceProduct from "./Product";
import InvoiceList from "./InvoiceList";
import { MODALS } from "@/constants/constants";
import { registerDynamicModal } from "@/helpers/useDynamicModal";

registerDynamicModal(MODALS.CURRENCY, import("@/components/modals/CurrencyModal/CurrencyModal"));

const InvoiceModal = create(({ id, company }) => {
  const { remove } = useModal(id);
  const [items, setItems] = useState([])
  const submitting = useRef(false);
  const submissionId = useRef(null);
  const [product, setProductState] = useState(null);
  const [list, setList] = useState([])
  const productSearchRef = useRef(null);
  const [selectedProductId, setSelectedProductId] = useState(""); 
  const {show: showRate} = useModal(MODALS.CURRENCY)
    const queryClient = useQueryClient();

  const { data: rate } = useQuery({ 
    queryKey: ["rate"],
    staleTime: Infinity // Запрещает повторные сетевые запросы
  });

  const methods = useForm({
    mode: "onSubmit" ,
  defaultValues: {
    season: lastSeasonValue,
    currency: null,
    comment: "",
    company,
    date: new Date().toLocaleDateString('ru-RU')
  },
});
 const {
  handleSubmit,
  register,
  formState: { errors },
  control,
  setValue,
  watch,
  reset
} = methods;

const currency = watch('currency');
const invoiceTotal = items.reduce((sum, item) => sum + Number(item.total), 0);
const year = watch("season");
const companyData = watch("company");

const currencyValue = Number(typeof currency === "object" ? currency?.value ?? currency?.id : currency);
const foundRate = getRate(rate, currencyValue);
const rateValue = Number(typeof foundRate === "object" ? foundRate?.rate : foundRate);
const hasRate = Number.isFinite(rateValue) && rateValue > 0 && !hasInvalidHryvniaRate(currencyValue, rateValue);

useEffect(() => {
  if (companyData){
    getList()
  }
}, [companyData, year])


const handleUpdateProduct = (updatedProduct) => {
  // 1. Обновляем текущий активный продукт на экране
  setProductState(updatedProduct);

  // 2. Обновляем этот же продукт внутри общего списка list, 
  // чтобы при повторном поиске/выборе сетка оставалась новой
  setList(prevList => 
    prevList.map(item => item._id === updatedProduct._id ? updatedProduct : item)
  );
};

const addInvoiceMutation = useMutation({
  mutationFn: async (invoiceData) => {
    const res = await fetch('/api/company/invoice/new', { 
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(invoiceData) 
    });

    if (!res.ok) {
      const result = await res.json().catch(() => null);
      throw new Error(result?.message || "Не вдалося зберегти накладну.");
    }

    return res.json();
  },
  onSuccess: (result) => {
    if (result.status === "success") {
      if (result.priceChanges?.length) toast(result.priceChanges.join("\n"), { duration: 10000 });
      toast.success(`Успешно добавлена накладная!`);
      setItems([])
      setList([])  
      setSelectedProductId("")
      setProductState(null)
      
      // 🔥 Сбрасываем кэш компании, чтобы React Query сам перезапросил свежие данные
      // Замените 'id', на реальную переменную айдишника этой компании
      queryClient.invalidateQueries({ queryKey: ['company', companyData] }); 
      remove()
    }
  },
  onError: (error) => {
    console.error(error);
    toast.error(error.message || "Не вдалося зберегти накладну.");
  }
});


const onSubmit = async (data) => {
  if (submitting.current) return;
  if (!hasRate || !currencies.some(({ id }) => id === currencyValue)){
    toast.error("Необхідно проставити курс валюти!")
    return
  }
  if (!items?.length){
    toast.error("Необхідно додати хоч один товар!")
    return
  }
  if (!data.date){
    toast.error("Необхідно додати дату!")
    return
  }

   
     let dateToParse = data.date;
   
     // Если дата пришла строкой и содержит точки (формат 30.09.2026)
     if (typeof data.date === 'string' && data.date.includes('.')) {
       const [day, month, year] = data.date.split('.');
       dateToParse = `${year}-${month}-${day}`; // Конвертируем в "2026-09-30"
     }
   
    const date = getDateLocal(dateToParse);
   data.rate = rateValue;
   data.currency = currencyValue;
   data.items = items;
   data.total = invoiceTotal;
   data.totalUSD = Number((data.total / rateValue).toFixed(2));
   data.date = date
   data.totalQuantity = sumInvoicePairs(items);
   
    submitting.current = true;
    try {
      const timestamp = Math.floor(Date.now() / 1000).toString(16).padStart(8, "0");
      submissionId.current ??= timestamp + Array.from(globalThis.crypto.getRandomValues(new Uint8Array(8)),
        (byte) => byte.toString(16).padStart(2, "0")).join("");
      await addInvoiceMutation.mutateAsync({ ...data, submissionId: submissionId.current });
    } catch (e){
      console.log(e)
    } finally {
      submitting.current = false;
    }

};

const getList = async () => {
  const data = {company: companyData, year};
    try {
     const res = await fetch("/api/products/company", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify(data),
                  })
    const list = await res.json();
    if (!list){
      toast.error("Товар не знайдено!")
      return;
    }
    if (list.products){
    const newArray = list.products.map(item => {
        const newItem = { ...item }; // Создаем копию объекта
        
        newItem.name = [item.model, item.code, getColorSimple(Number(item.color), "ukr"), getVendor(item.vendor)].filter(Boolean).join(" ");
        newItem.value = item._id
        // delete newItem.model;        // Удаляем старое поле model
        
        return newItem;
      });
      setList(newArray);
    }
  } catch (e) {
    console.error(e);
  }
}

const setProductToItems = (id) => {
  const selectedProduct = list.find((entry) => entry._id === id);
  if (selectedProduct && items.some((entry) => String(entry.productCode) === String(selectedProduct.code))) {
    toast.error(`Товар ${selectedProduct.code} вже є в накладній. Змініть кількість у наявному рядку.`);
    setSelectedProductId("");
    setProductState(null);
    return;
  }
  setSelectedProductId(id);
  setProductState(selectedProduct ?? null);
}

const addItemToInvoice = ({quantity, sizes, price, id}) => {
  const itemData = list.find(item => item._id === id)
  if (!itemData) return;
  const item = {quantity, sizes, price, total: price * quantity, product: itemData, productCode: itemData.code}
  setItems(prevItems => prevItems.some((entry) => String(entry.productCode) === String(item.productCode))
    ? prevItems
    : [...prevItems, item]);
  setProductState(null)
  setSelectedProductId("");
  requestAnimationFrame(() => productSearchRef.current?.focus());
}

  return (
    <ReactModal id={id} closeOnClickOutside={false}>
      <Wrapper>
        <S.ContainerModal>
          <Head close={() => { if (!submitting.current) remove(); }} title="Нова накладна" />
          <S.Content>
            {Boolean(currencyValue) && <S.Rate>{hasRate ? `Курс: ${rateValue}` : "Курс не задано"}
              <Button type="button" onClick={() => showRate({
                initialCurrency: currencyValue,
                onSaved: ({ currency }) => setValue("currency", Number(currency), { shouldDirty: true }),
              })}>Змінити курс</Button>
           </S.Rate>}
            <FormProvider {...methods}>
              <S.Form onSubmit={handleSubmit(onSubmit)} autoComplete="on">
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
                <Controller
                      control={control}
                      name="season"
                      render={({ field }) => (
                        <Select 
                          options={years} 
                          label="Год сезон"
                          placeholder="Год сезон"
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange} 
                          tabIndex={2}
                        />
                      )}
                    />
                <Controller
                      control={control}
                      name="currency"
                      render={({ field }) => (
                        <Select
                          options={currencies} 
                          label="Валюта"
                          placeholder="Валюта"
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange} 
                          tabIndex={3}
                        />
                      )}
                    />

              <Input
                  name="date"
                  type="date"
                  placeholder="31.08.2026"
                  tabIndex={4}
                  enterKeyHint="next"
                  isBorder
                  label='Дата оплаты'
                />

              <Input
                  name="comment"
                  type="text"
                  placeholder="Комментарий..."
                  tabIndex={4}
                  enterKeyHint="next"
                  isBorder
                  label='Комментарий'
                />

                <Select
                  options={list} 
                  searchRef={productSearchRef}
                  keyboardNavigation
                  matchSubstring
                  label="Товари"
                  placeholder="Оберіть товар"
                  isInput={true}
                  onChange={(e) => setProductToItems(e)} 
                  tabIndex={3}
                  value={selectedProductId} 
               />
        
                <Button type="submit" disabled={addInvoiceMutation.isPending}>
                  {addInvoiceMutation.isPending ? "Збереження…" : "Провести"}
                </Button>
                <S.InvoiceTotal aria-live="polite">
                  Разом: {invoiceTotal.toFixed(2)} {getCurrencyName(currencyValue)}
                </S.InvoiceTotal>
              </S.Form>
            </FormProvider>
            {product && <InvoiceProduct key={product.code} product={product} addToInvoice={addItemToInvoice} setProduct={handleUpdateProduct}/>}
            {!!items?.length && <InvoiceList items={items} setItems={setItems}/>}
          </S.Content>
        </S.ContainerModal>
      </Wrapper>
    </ReactModal>
  );
});

export default InvoiceModal;
