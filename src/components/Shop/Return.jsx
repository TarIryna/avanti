"use client";
import useShopProductSearch from "@/hooks/useShopProductSearch";
import * as S from './styles'
import { Input } from '../ui';
import { useEffect, useRef, useState } from 'react';
import { FormProvider, useForm } from "react-hook-form";
import Description from './Description';
import Check from './Check';
import { toast } from "react-hot-toast";
import { useParams } from "next/navigation";
import SaleCard from './ShopCard/SaleCard';
import HeadButtons from './HeadButtons';
import { OPERATION_TYPE } from '@/constants/constants';
import { giftBarcodeRequired, isGiftBarcode, isGiftProduct } from "@/lib/gifts";

const ReturnPage = () => {
  const params = useParams();
  const shop = params.shop;
  const searchProduct = useShopProductSearch();
  const [check, setCheck] = useState({client: null, items: []})
  const [product, setProduct] = useState(null)
  const scanRequest = useRef(null);
  useEffect(() => () => scanRequest.current?.abort(), []);
  
  const methods = useForm({
  defaultValues: {
    code: "",
  },
});


const salePrice = (product, client) => {
  const isSale = !!product?.price2 
  if (!product) {
    return null
  }
  return isSale ? product.price : client?.discount ? Math.ceil(product.price * (100 - client.discount) / 100) : product.price
}

useEffect(() => {
  if (!check || !check?.client){
    return
  }
  if (check.client){
    check.items.forEach(item => {
      if (!item.giftBarcode) item.salePrice = salePrice(item, check.client);
    });
  }
}, [check?.client])

 const {
  handleSubmit,
  register,
  control,
  setValue,
  watch,
} = methods;


const onSubmit = async(data) => {
console.log(data)
}

const onReset = () => {
  setProduct(null)
  setCheck({client: null, items: []})
  methods.reset()
}

const removeFromCheck = (index) => {
  setCheck(prev => ({
    ...prev,
    items: prev.items.filter((_, itemIndex) => itemIndex !== index),
  }));
};

const addToCheck =  (size) => {
  const quantity = size.reduce((sum, item) => {
      return sum + (Number(item.q) || 0);
    }, 0);
  setCheck((prev) => {
    return {
      ...prev,
      items: [
        ...prev.items,
        {
          code: product.code,
          images: product.images,
          name: product.name,
          vendor: product.vendor,
          model: product.model,
          size: size,
          price: product.price,
          price2: product.price2,
          salePrice: salePrice(product, check?.client),
          quantity,
        },
      ],
    };
  });
  setProduct(null);
  setValue('code', "");
};


const onChangeCode = async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const barcode = String(watch("code") ?? "").trim();
    scanRequest.current?.abort();
    const controller = new AbortController();
    scanRequest.current = controller;
    setProduct(null);
    if (isGiftProduct(barcode)) {
      toast.error(giftBarcodeRequired);
      return;
    }
    try {
      if (isGiftBarcode(barcode)) {
        const response = await fetch("/api/shop/gifts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ barcode }),
          signal: controller.signal,
        });
        if (response.ok) {
          const { code, images, amount } = await response.json();
          if (controller.signal.aborted) return;
          if (check.items.some((item) => item.giftBarcode === barcode)) {
            toast.error("Цей сертифікат уже в чеку.");
            return;
          }
          setCheck((previous) => ({
            ...previous,
            items: [...previous.items, {
              code, images, giftBarcode: barcode, quantity: 1,
              price: amount, salePrice: amount, size: [],
            }],
          }));
          setValue("code", "");
          return;
        }
        if (response.status === 409) throw new Error((await response.json()).error);
        if (response.status !== 404) throw new Error("Не вдалося перевірити штрихкод.");
      }
      await searchProduct({
        value: barcode,
        onClear: () => {},
        onResult: (result) => {
          if (controller.signal.aborted) return;
          if (isGiftProduct(result.code)) toast.error(giftBarcodeRequired);
          else setProduct(result);
        },
      });
    } catch (error) {
      if (!controller.signal.aborted) toast.error(error.message);
    }
  };

const onChangeClient = async (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const number = watch("client");
if (!number) {
  setCheck(prev => ({
    ...prev,
    client: null,
    items: prev.items.map(item => ({
      ...item,
      salePrice: item.price
    }))
  }));
  return
}
  try {
    const res = await fetch(`/api/client/${number}`);
    const client = await res.json();

 setCheck(prev => ({
  ...prev,
  client,
  items: prev.items.map(item => ({
    ...item,
  salePrice: item.giftBarcode ? item.price : Math.ceil(
  item.price2 
    ? item.price 
    : item.price * (100 - client.discount) / 100
)

  }))
}));

  } catch (e) {
    console.error(e);
  }
};


    return (
      <S.OperationPage className="container page">
        <S.Title>ПОВЕРНЕННЯ</S.Title>
        <HeadButtons/>
        <FormProvider {...methods}>
          <S.Form onSubmit={handleSubmit(onSubmit)} autoComplete="off">
           <S.ProductConatiner>
             <S.InfoContainer>
              <Input
                type="text"
                placeholder="Введіть код або відскануйте штрихкод"
                tabIndex={1}
                onKeyDown={onChangeCode}
                enterKeyHint="next"
                label='Код товару'
                on
                isBorder
              {...register("code", { required: true })}
              />
             {<Input
                type="text"
                placeholder="Номер телефона клієнта"
                tabIndex={1}
                onKeyDown={onChangeClient}
                enterKeyHint="next"
                label='Телефон'
                on
                isBorder
              {...register("client", { required: true })}
              />}
             {check?.client && <Description label="Клієнт" text={`${check?.client.name} ${check?.client.discount}% знижки`}/>}
            </S.InfoContainer>
              {product &&  <SaleCard client={check?.client} product={product} addToCheck={addToCheck} shop={shop} type={OPERATION_TYPE.RETURN}/>}
            {check?.items.length > 0 && <Check check={check} onRemove={removeFromCheck} type={OPERATION_TYPE.RETURN} resetCheck={onReset}/>}
            </S.ProductConatiner>
       
   
          </S.Form>
        </FormProvider>
    
      </S.OperationPage>
    )
}

export default ReturnPage
