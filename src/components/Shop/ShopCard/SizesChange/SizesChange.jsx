"use client";
import { useEffect, useState } from "react";
import { getSizesList } from "@/data/sizes";
import * as S from './styles'
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { Button, Input } from "@/components/ui";
import { toast } from "react-hot-toast";
import { OPERATION_TYPE } from "@/constants/constants";
import { arrivalPlatformNames, planArrivalSize } from "@/lib/arrivalStock";

const isPairQuantity = (value) => /^\d*$/.test(value) && Number.isSafeInteger(Number(value));

const getOperationSizes = (quantities) => Object.entries(quantities)
  .filter(([, value]) => Number(value) > 0)
  .map(([size, value]) => ({ size, q: Number(value) }));

const SizesChange = ({ item, setProduct, onSuccess, addToCheck, shop, type, comment, destination, staff, isOrder, addBarcodes }) => {
  const methods = useForm({ mode: "onSubmit", shouldUnregister: true });
  const { handleSubmit, control, reset, formState: { isSubmitting } } = methods;
  const quantities = useWatch({ control });
  const [arrivalSources, setArrivalSources] = useState({});
  const isStockArrival = type === OPERATION_TYPE.ARRIVAL && !isOrder;
  const arrivalPlans = isStockArrival ? getOperationSizes(quantities).map((entry) => {
    const stock = item.sizes_all ?? {};
    const shopKey = String(shop);
    const initialPlan = planArrivalSize(stock, shopKey, entry);
    const arrivalSource = initialPlan.candidates.includes(arrivalSources[entry.size])
      ? arrivalSources[entry.size]
      : undefined;
    return {
      ...entry,
      arrivalSource,
      ...planArrivalSize(stock, shopKey, { ...entry, arrivalSource }),
    };
  }) : [];
  const totalPairs = Object.values(quantities).reduce((total, value) => total + Number(value || 0), 0);
  useEffect(() => {
    reset();
    setArrivalSources({});
  }, [item, shop, type, reset]);
  const buttonText = type === OPERATION_TYPE.ARRIVAL ? "Оформити прихід" : type === OPERATION_TYPE.RETURN ? "Оформити повернення" : type === OPERATION_TYPE.SALE ? "Оформити продаж" : "Оформити списання"
  const isAddFunction = type === OPERATION_TYPE.RETURN || type === OPERATION_TYPE.ARRIVAL 
  const isOne = item.sizesGroup === 20

 const onSubmit = async (data) => {
  try {
    const existingSizes = (isOrder ? item.sizes : item.sizes_all?.[shop?.toString()] || []).map(size => ({ ...size }));

    const operationSizes = getOperationSizes(data);
    if (isStockArrival) {
      for (const entry of operationSizes) {
        const plan = arrivalPlans.find(({ size }) => size === entry.size);
        if (plan?.error) {
          toast.error(`Розмір ${entry.size}: ${plan.error}`);
          return;
        }
        if (plan?.source) entry.arrivalSource = plan.source;
      }
    }

  if (!operationSizes.length) {
      return;
    }

    if (type === OPERATION_TYPE.DECREASE && !destination) {
      toast.error("Оберіть, куди списується товар");
      return;
    }

    for (const { size, q } of operationSizes) {
      const existing = existingSizes.find((s) => s.size === size);

      if (isAddFunction) {
        if (existing) {
          existing.q += q;
        } else {
          existingSizes.push({
            size,
            q,
          });
        }
      } else if (!isAddFunction){
        // списание

        if (!existing) {
           toast.error(`Розмір ${size} відсутній на складі`);
           reset()
          return;
        }

        if (existing.q < q ) {
          toast.error(
            `Недостатньо залишку для розміру ${size}. Є ${existing.q}, потрібно ${q}`
          );
          return;
        }

        existing.q -= q;
      }
    }

    // const updatedSizes = existingSizes
    //   // .filter((s) => s.q > 0)
    //   .sort((a, b) => Number(a.size) - Number(b.size));

  if ((type === OPERATION_TYPE.RETURN || type === OPERATION_TYPE.SALE) && typeof addToCheck === 'function'){
      addToCheck(operationSizes)
      return
      }

    const newItem = {
      ...item,
        size: operationSizes,
        comment: comment ? comment : "",
        destination: destination ? Number(destination) : undefined,
        staff: staff ? Number(staff) : null,
        quantity: operationSizes.reduce((sum, el) => sum + (el.q || 0), 0)
      }

    const items = [newItem]

    if (isOrder) {
       const response = await fetch("/api/shop/change-sizes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        item: newItem,
        type
   }),
    });
      const result = await response.json();
    if (result.success) {
          setProduct(null);
          reset();
          onSuccess?.();
        }

    }
    else {
      const response = await fetch("/api/shop/operation/new", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        items,
        shop,
        type,
        addBarcodes
      }),
    });
      const result = await response.json().catch(() => ({}));
    if (result.success) {
          setProduct(null);
          reset();
          onSuccess?.();
        } else {
          toast.error(result.error || "Не вдалося оформити операцію");
        }
    }

  } catch (error) {
    console.error(error);
  }
};

  const sizes = getSizesList(item);

  return (
    <FormProvider {...methods}>
      <S.SizesWrapper>
        <S.SizesForm onSubmit={handleSubmit(onSubmit)}>
          <S.List>
            {shop && <div>A{shop}</div>}
            {sizes?.map((el) => {
              if (!el) return null;

              return (
                <S.BlockContainer key={`${item.code}${el?.size}`} isOne={isOne}>
                  <S.SizesBlock isOne={sizes?.length === 1}>
                    {el?.size}
                  </S.SizesBlock>

                  <Controller
                    name={el.size}
                    control={control}
                    defaultValue=""
                    rules={{ validate: (value) => isPairQuantity(value) || "Введіть цілу кількість пар" }}
                    render={({ field }) => (
                      <Input
                        {...field}
                        type="number"
                        min={0}
                        step={1}
                        inputMode="numeric"
                        aria-label={`Кількість пар, розмір ${el.size}`}
                        onChange={(event) => {
                          const { validity, value } = event.target;
                          if (!validity.badInput && isPairQuantity(value)) field.onChange(value);
                        }}
                        isBorder
                      />
                    )}
                  />
                </S.BlockContainer>
              );
            })}
          </S.List>

          <S.ProductSizes role="status">Усього пар: {totalPairs}</S.ProductSizes>

          {arrivalPlans.filter(({ candidates, online, shortage }) => candidates.length > 1 || online || shortage)
          .map(({ size, candidates, arrivalSource, source, online, shortage }) => (
            <div key={size}>
              {candidates.length > 1 && (
                <label>
                  Розмір {size} · Джерело онлайн-транзиту{" "}
                  <select
                    value={arrivalSource ?? ""}
                    onChange={(event) => {
                      const { value } = event.target;
                      setArrivalSources((previous) => ({ ...previous, [size]: value }));
                    }}
                  >
                    <option value="">Оберіть баланс</option>
                    {candidates.map((id) => <option key={id} value={id}>{arrivalPlatformNames[id]}</option>)}
                  </select>
                </label>
              )}
              {online > 0 && <p>Розмір {size} · {arrivalPlatformNames[source]} · {online} пар</p>}
              {shortage > 0 && <p>Розмір {size} · Склад 3: −{shortage} пар у недостачу</p>}
            </div>
          ))}

          <Button fullWidth disabled={isSubmitting} onClick={handleSubmit(onSubmit)}>
            {buttonText}
          </Button>
        </S.SizesForm>
      </S.SizesWrapper>
    </FormProvider>
  );
};

export default SizesChange
