"use client";
import FopSelect from "@/components/Shop/FopSelect";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import styled from "@emotion/styled";
import toast from "react-hot-toast";
import { OPERATION_TYPE } from "@/constants/constants";
import useShopProductSearch from "@/hooks/useShopProductSearch";
import { giftBarcodeRequired, isGiftBarcode, isGiftProduct } from "@/lib/gifts";
import { saleCheckTotal, priceExchangeItem } from "@/utils/saleCheck";
import { Button } from "../ui";
import CheckProductInfo from "./CheckProductInfo";
import HeadButtons from "./HeadButtons";
import SaleCard from "./ShopCard/SaleCard";
import * as S from "./styles";

const { SALE, RETURN } = OPERATION_TYPE;
const money = (value) =>
  value.toLocaleString("uk-UA", { maximumFractionDigits: 2 });

const ExchangeInputRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  row-gap: 8px;
  margin-bottom: 8px;

  > input {
    width: 170px;
    margin-inline: 10px;
  }

  > button + button {
    margin-inline-start: 8px;
  }
`;

function ExchangeItems({ shop, type, client, items, onChange, checking = false, setChecking }) {
  const searchProduct = useShopProductSearch();
  const [code, setCode] = useState("");
  const [product, setProduct] = useState(null);
  const nextKey = useRef(0);
  const isReturn = type === RETURN;

  const search = async () => {
    if (checking) return;
    const barcode = code.trim();
    if (isReturn && isGiftProduct(barcode)) return toast.error(giftBarcodeRequired);
    if (isReturn && isGiftBarcode(barcode)) {
      setProduct(null);
      if (items.some(item => item.giftBarcode === barcode)) return toast.error("Цей сертифікат уже в чеку.");
      setChecking(true);
      try {
        const response = await fetch("/api/shop/gifts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ barcode }),
        });
        if (response.ok) {
          const { code, images, amount } = await response.json();
          const gift = { code, images, price: amount, giftBarcode: barcode, quantity: 1,
            size: [], type, key: nextKey.current++ };
          onChange(previous => previous.some(item => item.giftBarcode === barcode) ? previous : [...previous, gift]);
          setCode("");
          return;
        }
        if (response.status === 409) return toast.error((await response.json()).error);
        if (response.status !== 404) throw new Error();
      } catch {
        return toast.error("Не вдалося перевірити штрихкод.");
      } finally {
        setChecking(false);
      }
    }
    return searchProduct({
      value: barcode,
      onClear: () => setProduct(null),
      onResult: (result) => {
        if (isGiftProduct(result.code)) {
          toast.error(isReturn ? giftBarcodeRequired : "Додайте сертифікат зі сторони повернення.");
        } else {
          setProduct(result);
        }
      },
    });
  };

  const addItem = (size) => {
    const quantity = size.reduce((total, entry) => total + entry.q, 0);
    if (size.some(({ q }) => !Number.isSafeInteger(q) || q < 1)) {
      toast.error("Введіть цілу кількість товарів.");
      return;
    }
    if (
      product.price == null ||
      !Number.isFinite(Number(product.price)) ||
      Number(product.price) < 0
    ) {
      toast.error("Перевірте ціну товару.");
      return;
    }
    const { code, images, vendor, model, price, price2 } = product;
    const key = nextKey.current++;
    onChange((previous) => [
      ...previous,
      { code, images, vendor, model, price, price2, size, quantity, type, key },
    ]);
    setProduct(null);
    setCode("");
  };

  const updateItem = (index, update) =>
    onChange((previous) =>
      previous.map((item, position) =>
        position === index ? update(item) : item,
      ),
    );

  return (
    <S.InfoContainer>
      <S.CheckTitle as="h2">
        {isReturn ? "Повернення або оплата сертифікатом" : "Товари, які видають"}
      </S.CheckTitle>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <S.InfoContainer>
          <S.Input
            aria-label={
              isReturn ? "Код товару або штрихкод сертифіката" : "Код нового товару"
            }
            readOnly={checking}
            placeholder={isReturn ? "Товар або штрихкод сертифіката" : "Код або штрихкод товару"}
            value={code}
            onChange={(event) => setCode(event.target.value)}
          />
          <Button type="submit" disabled={checking}>{checking ? "Перевірка…" : isReturn ? "Знайти" : "Знайти товар"}</Button>
        </S.InfoContainer>
      </form>
      {product && (
        <SaleCard
          client={client}
          product={product}
          addToCheck={addItem}
          actionLabel="Додати в чек обміну"
          shop={shop}
          type={type}
        />
      )}
      <S.CheckList>
        {items.map((item, index) => (
          <div key={item.key}>
            <CheckProductInfo
              data={item}
              index={index}
              onRemove={() =>
                onChange((previous) =>
                  previous.filter(({ key }) => key !== item.key),
                )
              }
              setDiscount={
                isReturn
                  ? undefined
                  : (manualDiscount) =>
                      updateItem(index, (entry) => ({
                        ...entry,
                        manualDiscount,
                      }))
              }
              setComment={
                isReturn
                  ? undefined
                  : (comment) =>
                      updateItem(index, (entry) => ({ ...entry, comment }))
              }
            />
            {isReturn && !item.giftBarcode && (
              <ExchangeInputRow>
                <label htmlFor={`exchange-return-price-${item.key}`}>
                  Ціна за одиницю в первинному чеку (за потреби)
                </label>
                <S.Input
                  id={`exchange-return-price-${item.key}`}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder={String(item.salePrice)}
                  value={item.returnPrice ?? ""}
                  onChange={(event) => {
                    const returnPrice = event.target.value;
                    updateItem(index, (entry) => ({ ...entry, returnPrice }));
                  }}
                />
              </ExchangeInputRow>
            )}
          </div>
        ))}
      </S.CheckList>
    </S.InfoContainer>
  );
}

export default function Exchange() {
  const { shop } = useParams();
  const [fopId, setFopId] = useState(null);
  const [returns, setReturns] = useState([]);
  const [checkingGift, setCheckingGift] = useState(false);
  const [sales, setSales] = useState([]);
  const [phone, setPhone] = useState("");
  const [client, setClient] = useState(null);
  const [clientLoading, setClientLoading] = useState(false);
  const [terminalValue, setTerminalValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [completed, setCompleted] = useState(0);
  const pending = useRef(null);
  const submitting = useRef(false);
  const clientRequest = useRef(null);
  useEffect(() => () => clientRequest.current?.abort(), []);
  const pricedReturns = returns.map((item) => priceExchangeItem(item, client));
  const pricedSales = sales.map((item) => priceExchangeItem(item, client));
  const saleTotal = saleCheckTotal(pricedSales);
  const returnTotal = saleCheckTotal(pricedReturns);
  const difference = Math.round((saleTotal - returnTotal) * 100) / 100;
  const amount = Math.abs(difference);
  const terminal = amount === 0 ? 0 : Number(terminalValue);
  const invalidTerminal =
    !Number.isFinite(terminal) ||
    terminal < 0 ||
    terminal > amount ||
    terminal !== Math.round(terminal * 100) / 100;
  const invalidReturnPrice = pricedReturns.some(
    ({ salePrice }) =>
      !Number.isFinite(salePrice) ||
      salePrice < 0 ||
      salePrice !== Math.round(salePrice * 100) / 100,
  );
  const ready =
    returns.length > 0 &&
    sales.length > 0 &&
    !invalidReturnPrice &&
    !checkingGift &&
    !clientLoading &&
    phone.trim() === (client?.phone ?? "");

  const findClient = async (event) => {
    event.preventDefault();
    const number = phone.trim();
    if (!number || clientRequest.current || submitting.current) return;
    const controller = new AbortController();
    clientRequest.current = controller;
    setClientLoading(true);
    try {
      const response = await fetch(
        `/api/client/${encodeURIComponent(number)}`,
        {
          cache: "no-store",
          signal: controller.signal,
        },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(result?.error || "Не вдалося знайти клієнта.");
      if (!result?.phone) throw new Error("Клієнта не знайдено.");
      setClient(result);
      setPhone(result.phone);
    } catch (error) {
      if (!controller.signal.aborted) toast.error(error.message);
    } finally {
      clientRequest.current = null;
      if (!controller.signal.aborted) setClientLoading(false);
    }
  };

  const save = async () => {
    if (!ready || invalidTerminal || submitting.current) return;
    submitting.current = true;
    setSaving(true);
    const body = {
      fopId,
      shop,
      client: client ? { phone: client.phone } : null,
      items: [...pricedReturns, ...pricedSales],
      terminal,
    };
    const snapshot = JSON.stringify(body);
    if (pending.current?.snapshot !== snapshot) {
      const id = Array.from(
        crypto.getRandomValues(new Uint8Array(12)),
        (byte) => byte.toString(16).padStart(2, "0"),
      ).join("");
      pending.current = { snapshot, id };
    }
    try {
      const response = await fetch("/api/shop/operation/new", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, exchangeId: pending.current.id }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success)
        throw new Error(result?.error || "Не вдалося провести обмін.");
      setReturns([]);
      setSales([]);
      setClient(null);
      setPhone("");
      setTerminalValue("");
      setCompleted((count) => count + 1);
      pending.current = null;
      toast.success("Обмін проведено.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  };

  return (
    <S.OperationPage className="container page">
      <S.Title>Обмін</S.Title>
      <HeadButtons shop={shop} />
      <fieldset
        disabled={saving}
        style={{ border: 0, padding: 0, minWidth: 0 }}
      >
        <form onSubmit={findClient}>
          <S.InfoContainer>
            <ExchangeInputRow>
              <label htmlFor="exchange-client-phone">Телефон клієнта</label>
              <S.Input
                id="exchange-client-phone"
                type="tel"
                value={phone}
                disabled={clientLoading}
                onChange={(event) => {
                  setPhone(event.target.value);
                  if (!event.target.value.trim()) setClient(null);
                }}
              />
              <Button type="submit" disabled={!phone.trim() || clientLoading}>
                {clientLoading ? "Пошук…" : "Застосувати знижку клієнта"}
              </Button>
              {phone && (
                <Button
                  type="button"
                  disabled={clientLoading}
                  onClick={() => {
                    setPhone("");
                    setClient(null);
                  }}
                >
                  Прибрати клієнта
                </Button>
              )}
            </ExchangeInputRow>
            {client && (
              <S.CheckText>
                {client.name} {client.surname} · Знижка {client.discount || 0}%
              </S.CheckText>
            )}
            {!clientLoading && phone.trim() !== (client?.phone ?? "") && (
              <S.CheckText>
                Застосуйте введений телефон, щоб перерахувати обмін.
              </S.CheckText>
            )}
          </S.InfoContainer>
        </form>
        <S.ProductConatiner key={completed}>
          <ExchangeItems
            shop={shop}
            type={RETURN}
            client={client}
            items={pricedReturns}
            onChange={setReturns}
            checking={checkingGift}
            setChecking={setCheckingGift}
          />
          <ExchangeItems
            shop={shop}
            type={SALE}
            client={client}
            items={pricedSales}
            onChange={setSales}
          />
        </S.ProductConatiner>
        <S.InfoContainer>
          <div aria-live="polite">
            <S.CheckText>Продаж +{money(saleTotal)} грн</S.CheckText>
            <S.CheckText>Повернення −{money(returnTotal)} грн</S.CheckText>
            {ready && (
              <S.CheckTotal>
                {difference > 0
                  ? `Доплата клієнта — ${money(amount)} грн`
                  : difference < 0
                    ? `Повернути клієнту — ${money(amount)} грн`
                    : "Обмін без доплати"}
              </S.CheckTotal>
            )}
          </div>
          <FopSelect value={fopId} onChange={setFopId} disabled={saving} />
          {ready && amount > 0 && (
            <div>
              <ExchangeInputRow>
                <label htmlFor="exchange-terminal-amount">
                  Сума терміналом
                </label>
                <S.Input
                  id="exchange-terminal-amount"
                  type="number"
                  min="0"
                  max={amount}
                  step="0.01"
                  value={terminalValue}
                  onChange={(event) => setTerminalValue(event.target.value)}
                />
                <Button
                  type="button"
                  onClick={() => setTerminalValue(String(amount))}
                >
                  Уся сума терміналом
                </Button>
              </ExchangeInputRow>
              {invalidTerminal ? (
                <S.CheckText>
                  Введіть суму від 0 до {money(amount)} грн.
                </S.CheckText>
              ) : (
                <S.CheckText>
                  Готівкою —{" "}
                  {money(Math.round((amount - terminal) * 100) / 100)} грн
                </S.CheckText>
              )}
            </div>
          )}
          <S.CheckButton
            type="button"
            onClick={save}
            disabled={!ready || invalidTerminal || saving}
          >
            {saving ? "Збереження…" : "Провести обмін"}
          </S.CheckButton>
        </S.InfoContainer>
      </fieldset>
    </S.OperationPage>
  );
}
