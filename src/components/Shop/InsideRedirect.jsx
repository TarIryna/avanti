"use client";
import FopSelect from "@/components/Shop/FopSelect";
import useShopProductSearch from "@/hooks/useShopProductSearch";
import { useEffect, useState } from 'react';
import * as S from './styles'
import { useParams } from 'next/navigation';
import { useForm, FormProvider } from 'react-hook-form';
import { Button, Input } from '../ui';
import ShopCard from './ShopCard/ShopCard';
import toast from 'react-hot-toast';
import HeadButtons from './HeadButtons';
import { OPERATION_TYPE } from '@/constants/constants';

const InsideRedirectPage = ({ initialCodeFrom = "" }) => {
    const searchProduct = useShopProductSearch();
    const [fopId, setFopId] = useState(null);
    const [productFrom, setProductFrom] = useState(null)
    const [productTo, setProductTo] = useState(null)
    const params = useParams();
    const shop = params.shop;
    
        const methods = useForm({
              defaultValues: {
                codeFrom: initialCodeFrom,
                codeTo: ""
              },
            });
    
         const {
            handleSubmit,
            register,
            watch,
            reset
          } = methods;
  useEffect(() => {
    if (!initialCodeFrom) return;
    searchProduct({
      value: initialCodeFrom,
      channel: "codeFrom",
      onClear: () => setProductFrom(null),
      onResult: setProductFrom,
    });
  }, [initialCodeFrom, searchProduct]);

  const onChangeCode = async (name, e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const select = name === "codeFrom" ? setProductFrom : setProductTo;
    await searchProduct({ value: watch(name), channel: name,
      onClear: () => select(null), onResult: select });
  };

const onSubmit = async() => {
  if (!productFrom || !productTo){
    toast.error("Треба заповнити обивда коди");
    return
  } else if (productFrom.code === productTo.code){
    toast.error("Код вже об'єднаний");
    return
  } else {
    try {
     const response = await fetch("/api/shop/inside-redirect", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fopId,
        itemFrom: productFrom.code,
        itemTo: productTo.code
   }),
    });
      const result = await response.json();
      if (result?.success){
        toast.success("Товар успішно перенесено");
        setProductFrom(null)
        setProductTo(null)
        reset({ codeFrom: "", codeTo: "" })
      }
    }catch (e) {
      console.error(e)
    }
  }
}

    return (
         <S.OperationPage className="container page">
        <S.Title>ПЕРЕКИДУВАННЯ МІЖ КОДАМИ</S.Title>
        <HeadButtons shop={shop}/>
          <FormProvider {...methods}>
             <S.Form onSubmit={handleSubmit(onSubmit)} autoComplete="off">
                <S.ProductConatiner>
                   <S.InfoContainer>
                     <Input
                          type="text"
                          placeholder="Код товару, з якого списуються залишки"
                          tabIndex={1}
                          onKeyDown={(e) => onChangeCode('codeFrom', e)}
                          enterKeyHint="next"
                          label='Код товару'
                          isBorder
                          onBlurHandler={(e) => onChangeCode('codeFrom', e)}
                        {...register("codeFrom", { required: true })}
                        />

                    <Input
                          type="text"
                          placeholder="Код товару, куди переміщаються залишки"
                          tabIndex={2}
                          onKeyDown={(e) => onChangeCode('codeTo', e)}
                          enterKeyHint="next"
                          label='Код товару'
                          onBlurHandler={(e) => onChangeCode('codeFrom', e)}
                          isBorder
                        {...register("codeTo", { required: true })}
                        />
                    <S.Flex>
                          {!!productFrom && <ShopCard item={productFrom} isSelected type={OPERATION_TYPE.REDIRECT} shop={shop}/>}
                          {!!productTo && <ShopCard item={productTo} isSelected type={OPERATION_TYPE.REDIRECT} shop={shop}/>}
                    </S.Flex>
                    <FopSelect value={fopId} onChange={setFopId} />
                    <Button type="submit">Об'єднати</Button>
                   </S.InfoContainer>
                </S.ProductConatiner>
             </S.Form>
          </FormProvider>
      </S.OperationPage>
    )
}

export default InsideRedirectPage
