"use client";
import { InputControl } from '@/components/ui/Input/Input';

import useShopProductSearch from "@/hooks/useShopProductSearch";
import { useState } from 'react';
import * as S from './styles'
import { FormProvider, useForm } from 'react-hook-form';
import { Input } from '../ui';
import ShopCard from './ShopCard/ShopCard';
import { useParams } from 'next/navigation';
import HeadButtons from './HeadButtons';
import { MODALS, OPERATION_TYPE } from '@/constants/constants';
import { useModal } from '@ebay/nice-modal-react';
import { registerDynamicModal } from '@/helpers/useDynamicModal';

registerDynamicModal(MODALS.LABELS_MODAL, import('@/components/modals/LabelsModal/LabelsModal'));
registerDynamicModal(MODALS.BARCODES_MODAL, import('@/components/modals/BarcodesModal/BarcodesModal'));

const ArrivalPage = () => {
   const params = useParams();
   const shop = params.shop;
   const searchProduct = useShopProductSearch();
   const [product, setProduct] = useState(null)
   const [list, setList] = useState([])
   const [addBarcodes, setAddBarcodes] = useState(false)
   const { show: showLabels } = useModal(MODALS.LABELS_MODAL);
   const { show: showBarcodes } = useModal(MODALS.BARCODES_MODAL);

     const methods = useForm({
          defaultValues: {
            code: "",
            comment: "",
          },
        });

     const {
        handleSubmit,
        register,
        watch,
        setFocus,
        setValue,
      } = methods;

      const onSubmit = async(data) => {
        console.log(data)
        }

  const onChangeCode = async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    await searchProduct({ value: watch("code"),
      onClear: () => { setProduct(null); setList([]); }, onResult: setProduct });
  };

const onChangeModel = async (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  await searchProduct({ value: watch("model"), model: true,
    onClear: () => { setProduct(null); setList([]); }, onResult: setList });
};

const onSetProductFromList = (data) => {
  setProduct(data)
  setList([])
}

const onArrivalSuccess = () => {
  setProduct(null);
  setList([]);
  setValue("code", "");
  setValue("model", "");
  setValue("comment", "");
  setFocus("code");
}

    return (
      <S.OperationPage className="container page">
        <S.Title>ПРИХІД</S.Title>
        <HeadButtons isArrival shop={shop}/>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 'var(--shop-operation-gap) 0', cursor: 'pointer' }}>
          <InputControl
            type="checkbox"
            checked={addBarcodes}
            onChange={(event) => setAddBarcodes(event.target.checked)}
          />
          Додавати штрихкоди для товару
        </label>
          <FormProvider {...methods}>
             <S.Form onSubmit={handleSubmit(onSubmit)} autoComplete="off">
                <S.ProductConatiner>
                   <S.InfoContainer>
                       <Input
                          type="text"
                          placeholder="Введіть код товару"
                          tabIndex={1}
                          onKeyDown={onChangeCode}
                          enterKeyHint="next"
                          label='Код товару'
                          on
                          isBorder
                        {...register("code", { required: true })}
                        />
                         <Input
                          type="text"
                          placeholder="Пошук по моделі"
                          tabIndex={1}
                          onKeyDown={onChangeModel}
                          enterKeyHint="next"
                          label='Модель'
                          on
                          isBorder
                        {...register("model", { required: true })}
                        />
                        <Input
                          name="comment"
                          type="text"
                          label="Коментар"
                          placeholder="комментар"
                          isBorder
                          onKeyDown={(event) => {
                            if (event.key === "Enter") event.preventDefault();
                          }}
                        />
                          {!!list?.length &&
                          <S.List>
                            {list.map(item => <ShopCard key={item._id ?? item.code} item={item} setProduct={onSetProductFromList} isList shop={shop} type={OPERATION_TYPE.ARRIVAL} addBarcodes={addBarcodes}/>)}
                            </S.List>}
                   </S.InfoContainer>
                </S.ProductConatiner>
             </S.Form>
          </FormProvider>
          {!!product && <ShopCard item={product} setProduct={onSetProductFromList} onSuccess={onArrivalSuccess} wide shop={shop} type={OPERATION_TYPE.ARRIVAL} addBarcodes={addBarcodes} comment={watch("comment")}/>}
          <S.ButtonsConatainer>
            <S.CheckButton type="button" onClick={() => showBarcodes({ shop })}>
              Друк штрихкодів
            </S.CheckButton>
            <S.CheckButton type="button" onClick={() => showLabels({ shop, queueShop: shop })}>
              Друк цінників
            </S.CheckButton>
            <S.CheckButton type="button" onClick={() => showLabels({ queueShop: 0 })}>
              Цінники з бази
            </S.CheckButton>
          </S.ButtonsConatainer>
      </S.OperationPage>
    )
}

export default ArrivalPage
