import { sumInvoicePairs } from "@/helpers/invoiceQuantity";
import { create, useModal } from "@ebay/nice-modal-react";
import React, { useEffect, useRef, useState } from "react";
import { Wrapper } from "../styles";
import ReactModal from "../ReactModal";
import Head from "../components/Head/Head";
import { getCompanyName } from "@/data/companies";
import * as S from './styles';
import { getColorSimple, getCurrencyName, getVendor } from "@/data";
import { Button, Input, Select } from "@/components/ui"; // Предполагаю, что у вас есть компонент Button
import toast from "react-hot-toast";
import InvoiceProduct from "../InvoiceModal/Product";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import InvoiceList from "../InvoiceModal/InvoiceList";
import { hasInvalidHryvniaRate } from "@/helpers/companyBalance";
import InvoicePricesModal from "./InvoicePricesModal";

const InvoiceModal = create(({ item, id }) => {
  const { remove } = useModal(id);
  const queryClient = useQueryClient();
  // 1. Создаем локальный стейт для редактируемых товаров накладной
  const [invoiceItems, setInvoiceItems] = useState(item.items || []);
  const isUsd = Number(item.currency) === 1;
  const [rateValue, setRateValue] = useState(
    isUsd ? 1 : hasInvalidHryvniaRate(item.currency, item.rate) ? "" : item.rate ?? ""
  );
  const [invoiceDate, setInvoiceDate] = useState(
    item.date ? new Date(item.date).toISOString().slice(0, 10) : ""
  );
  const [comment, setComment] = useState(item.comment || "");
  const requestInProgress = useRef(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [list, setList] = useState([])
  const productSearchRef = useRef(null);
  const [selectedProductId, setSelectedProductId] = useState(""); 
  const [product, setProductState] = useState(null);

  // Вычисляем общую сумму и количество на лету на основе измененных инпутов
  const currentTotalQuantity = sumInvoicePairs(invoiceItems);
  const currentTotalSum = invoiceItems.reduce((acc, current) => acc + (Number(current.price || 0) * Number(current.quantity || 0)), 0);
  const rate = isUsd ? 1 : Number(rateValue);
  const hasRate = Number.isFinite(rate) && rate > 0 && !hasInvalidHryvniaRate(item.currency, rate);
  const currentTotalUSD = hasRate ? (currentTotalSum / rate).toFixed(2) : null;

 const getList = async () => {
  const data = {company: item.company, year: item.season};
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
      const newArray = list.products.map(i => {
      const newItem = { ...i }; // Создаем копию объекта
       // Безопасно получаем цвет и вендора (если функции вернут ошибку или параметров нет)
        const colorText = getColorSimple(Number(i.color), "ukr") ?? "";
        const vendorText = getVendor(i.vendor) ?? "";
        newItem.name = `${i.model || ""} ${i.code ?? ""} ${colorText} ${vendorText}`.trim();
        newItem.value = i._id;
        // delete newItem.model;
        return newItem;
      });
      setList(newArray);
    }
  } catch (e) {
    console.error(e);
  }
}


  useEffect(() => {
    getList()
  }, [])

  const setProductToItems = (id) => {
  const selectedProduct = list.find((entry) => entry._id === id);
  if (selectedProduct && invoiceItems.some((entry) => String(entry.productCode) === String(selectedProduct.code))) {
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
  setInvoiceItems(prevItems => prevItems.some((entry) => String(entry.productCode) === String(item.productCode))
    ? prevItems
    : [...prevItems, item]);
  setProductState(null)
  setSelectedProductId("");
  requestAnimationFrame(() => productSearchRef.current?.focus());
}

  // 2. Функция для сохранения изменений на бэкенд
  const handleSaveChanges = async () => {
    if (requestInProgress.current) return;
    if (!invoiceDate) {
      toast.error("Укажите дату инвойса");
      return;
    }

    if (!hasRate) {
      toast.error("Вкажіть дійсний курс валюти.");
      return;
    }

    requestInProgress.current = true;
    setPendingAction("save");
    try {
      await updateInvoiceMutation.mutateAsync({     
        invoiceId: item._id, // или item.id, в зависимости от вашей БД
          items: invoiceItems,
          total: currentTotalSum,
          totalQuantity: currentTotalQuantity,
          totalUSD: currentTotalUSD,
          rate,
          date: invoiceDate,
          comment,
        });
    } catch (e) {
      console.error(e);
    } finally {
      requestInProgress.current = false;
      setPendingAction(null);
    }
  };

  const handleDelete = async () => {
    if (requestInProgress.current || !window.confirm("Видалити цю накладну? Цю дію не можна скасувати.")) return;
    requestInProgress.current = true;
    setPendingAction("delete");
    try {
      const params = new URLSearchParams({ invoiceId: item._id });
      const response = await fetch(`/api/company/invoice/update?${params}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error("Не вдалося видалити накладну.");
      queryClient.invalidateQueries({ queryKey: ["company", item.company] });
      toast.success("Накладну видалено");
      remove();
    } catch (error) {
      console.error(error);
      toast.error("Не вдалося видалити накладну.");
    } finally {
      requestInProgress.current = false;
      setPendingAction(null);
    }
  };

  
const handleUpdateProduct = (updatedProduct) => {
  // 1. Обновляем текущий активный продукт на экране
  setProductState(updatedProduct);

  // 2. Обновляем этот же продукт внутри общего списка list, 
  // чтобы при повторном поиске/выборе сетка оставалась новой
  setList(prevList => 
    prevList.map(item => item._id === updatedProduct._id ? updatedProduct : item)
  );
};

const updateInvoiceMutation = useMutation({
  mutationFn: async (invoiceData) => {
    const res = await fetch('/api/company/invoice/update', { 
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(invoiceData) 
    });

    if (!res.ok) {
      const result = await res.json().catch(() => null);
      throw new Error(result?.message || "Не вдалося оновити накладну.");
    }

    return res.json();
  },
  onSuccess: (result) => {
    if (result.status === "success") {
      if (result.priceChanges?.length) toast(result.priceChanges.join("\n"), { duration: 10000 });
      toast.success(`Успешно изменена накладная!`);
      queryClient.invalidateQueries({ queryKey: ['company', item.company] });
      remove();
    }
  },
  onError: (error) => {
    console.error(error);
    toast.error(error?.message);
  }
});

  return (
    <ReactModal id={id} closeOnClickOutside={false}>
      <Wrapper>
        <S.Container>
          <Head close={() => { if (!requestInProgress.current) remove(); }} title="Редагування накладної" />
          <S.Content>
            <S.Controls>
              <S.Flex>
                <S.Title>Дата: </S.Title>
                <Input
                  type="date"
                  value={invoiceDate}
                  onValueChange={(event) => setInvoiceDate(event.target.value)}
                  className="rate_input"
                />
              </S.Flex>
              <S.Flex>
                <S.Title>Номер: </S.Title>
                <Input
                  type="text"
                  value={comment}
                  onValueChange={(event) => setComment(event.target.value)}
                  className="rate_input"
                />
              </S.Flex>
              <S.Flex>
                <S.Title>Компанія: </S.Title>
                <S.Text>{getCompanyName(item.company)} </S.Text>
              </S.Flex>
              <S.Flex>
                <S.Title>Сума: </S.Title>
                <S.Text>{`${currentTotalSum?.toFixed(2)} ${getCurrencyName(item.currency)}`}</S.Text>
              </S.Flex>
              <S.Flex>
                <S.Title>Пар: </S.Title>
                <S.Text>{currentTotalQuantity}</S.Text>
              </S.Flex>
              <S.Flex>
                <S.Title>Курс: </S.Title>
                <Input
                    type="number"
                    min="0.000001"
                    step="any"
                    value={rateValue}
                    disabled={isUsd}
                    onValueChange={(event) => setRateValue(event.target.value)}
                    aria-label="Курс валюты"
                    className="rate_input"
                /> 
              </S.Flex>
              
              {!isUsd && (
                <S.Flex>
                  <S.Title>Сума USD: </S.Title>
                  <S.Text>{currentTotalUSD ?? "Курс не задано"}</S.Text>
                </S.Flex>
              )}

               <Select
                  options={list} 
                  searchRef={productSearchRef}
                  keyboardNavigation
                  matchSubstring
                  onFocus={() => getList()}
                  label="Товари"
                  placeholder="Оберіть товар"
                  isInput={true}
                  onChange={(e) => setProductToItems(e)} 
                  tabIndex={3}
                  value={selectedProductId} 
               />
               {product && <InvoiceProduct key={product.code} product={product} addToInvoice={addItemToInvoice} setProduct={handleUpdateProduct}/>}

              <S.ButtonsWrapper>
                <Button type="button" variant="secondary" onClick={() => setPricingOpen(true)} disabled={Boolean(pendingAction) || !item.items?.length}>
                  Проставити ціни
                </Button>
                <Button type="button" onClick={handleDelete} disabled={Boolean(pendingAction)}>
                  {pendingAction === "delete" ? "Видалення…" : "Видалити накладну"}
                </Button>
                <Button type="button" variant="outline" onClick={remove} disabled={Boolean(pendingAction)}>
                  Скасувати
                </Button>
                <Button type="button" onClick={handleSaveChanges} disabled={Boolean(pendingAction)}>
                  {pendingAction === "save" ? "Збереження..." : "Зберегти зміни"}
                </Button>
              </S.ButtonsWrapper>
            </S.Controls>
            {!!invoiceItems.length && (
              <S.Positions>
                <InvoiceList items={invoiceItems} setItems={setInvoiceItems} />
              </S.Positions>
            )}
          </S.Content>
        </S.Container>
      </Wrapper>
      {pricingOpen && (
        <InvoicePricesModal
          invoiceId={item._id}
          currentRate={queryClient.getQueryData(["rate"])?.find((entry) => Number(entry.currency) === 2)?.rate}
          onClose={() => setPricingOpen(false)}
          onApplied={() => queryClient.invalidateQueries({ queryKey: ["company", item.company] })}
        />
      )}
    </ReactModal>
  );
});

export default InvoiceModal;
