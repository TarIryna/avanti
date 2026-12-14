"use client";
import { useState } from 'react';
import * as S from '../Shop/styles'
import { FormProvider, useForm, Controller } from 'react-hook-form';
import { Input, Select } from '../ui';
import { colors, years, seasonData, types, genders, vendors, views, sizesLengths, materialData } from '@/data';
import RevalueCard from './RevalueCard/RevalueCard';
import toast from 'react-hot-toast';
import { registerDynamicModal } from '@/helpers/useDynamicModal';
import { MODALS } from '@/constants/constants';
import { useModal } from '@ebay/nice-modal-react';
import IconDelete from "@/assets/icons/delete.svg";
import Image from 'next/image';
import styles from "./revalue.module.css";
import { getKyivDateKey } from "@/helpers/redirectReport";

registerDynamicModal(
  MODALS.LABELS_MODAL,
  import("@/components/modals/LabelsModal/LabelsModal")
);

registerDynamicModal(
  MODALS.CATALOG_MODAL,
  import("@/components/modals/CatalogModal/CatalogModal")
);

const yearRangeFields = [
  { name: "yearPlus", label: "Рік-сезон від" },
  { name: "yearMinus", label: "Рік-сезон до" },
];

const RevaluePage = () => {
   const [list, setList] = useState([])
   const [pricing, setPricing] = useState({})
   const { percent = "", price = "", correctedFirstPrice = "" } = pricing;
   const [filter, setFilter] = useState(null)
   const [exportDate, setExportDate] = useState(getKyivDateKey)
   const [exporting, setExporting] = useState(false)
   const [loadingCatalog, setLoadingCatalog] = useState(false)
   const {show} = useModal(MODALS.LABELS_MODAL)
   const { show: showCatalog } = useModal(MODALS.CATALOG_MODAL)

     const methods = useForm({
      defaultValues: {
         type: 1,
         season: [],      // для isMulti
         year: "",
         yearPlus: "",
         yearMinus: "",
         gender: [],      // для isMulti
         vendor: [],      // для isMulti
         color: [],       // для isMulti
         country: [],     // для isMulti
         material: "",
         view: "",
         totalCount: "",
         pop: "",
         productCode: "",
      },
   });

   const {
    handleSubmit,
    register,
    control,
    watch,
    reset,
    setValue // Нужен для динамической записи кода в инпут
  } = methods;

  const onSubmit = async(data) => {
   try {
    const productCode = data.productCode.trim();
    const searchFilter = productCode ? { productCode } : data;
      const res = await fetch('/api/products/list', { 
        method: 'POST', // Переключаем на POST
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(searchFilter)
      });

     const result = await res.json();
     if (!res.ok) {
      toast.error(result.error || "Не вдалося знайти товари");
      return;
     }
     if (result.products){
      setList(result.products);
      setFilter(searchFilter);
      if (productCode && result.products.length === 0) toast.error("Товар за цим кодом не знайдено");
     }
    }catch (e) {
      console.log(e)
    }
  }

 const onRevaluate = async() => {
  if (!filter || (!percent && !price && !correctedFirstPrice)){
    return
  }
  const productCode = watch("productCode").trim();
  const yearChanged = !productCode && ["year", "yearPlus", "yearMinus"].some(
    (name) => filter[name] !== watch(name)
  );
  if ((filter.productCode ?? "").trim() !== productCode || yearChanged) {
    toast.error("Спочатку оновіть результати пошуку");
    return;
  }
  try {
    const res = await fetch('/api/products/list-revaluation', { 
        method: 'POST', // Переключаем на POST
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({filter, percent, price, correctedFirstPrice})
      });
     const result = await res.json();
     if (result.success){
      if (correctedFirstPrice) {
        setPricing({});
        await onSubmit(filter);
      }
      toast.success(`Успішно переоцінено ${result.processedCount ? `${result.processedCount} пар` : ""}!`)
     } else if (!res.ok) {
      toast.error(result.error || "Не вдалося переоцінити товар");
     }
  } catch (e) {
    console.log(e)
  }
 }

 const exportRevaluations = async (event) => {
    event.preventDefault();
    setExporting(true);
    try {
      const params = new URLSearchParams({ date: exportDate });
      const response = await fetch(`/api/base/export/revaluations?${params}`);
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(result?.error || "Не вдалося експортувати переоцінку.");
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `revaluations-${exportDate}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(error.message || "Не вдалося завантажити CSV.");
    } finally {
      setExporting(false);
    }
 }

 const openRevaluationCatalog = async () => {
    setLoadingCatalog(true);
    try {
      const params = new URLSearchParams({ date: exportDate });
      const response = await fetch(`/api/base/revalue/catalog?${params}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Не вдалося відкрити каталог.");
      if (!result.products.length) {
        toast.error("За вибрану дату немає переоцінених товарів.");
        return;
      }
      showCatalog({ items: result.products, manualPrint: true });
    } catch (error) {
      toast.error(error.message || "Не вдалося відкрити каталог.");
    } finally {
      setLoadingCatalog(false);
    }
 }

 const deleteLabels = async () => {
    try {
    const res = await fetch('/api/shop/labels?shop=0', {
        method: 'DELETE',
      });
     const result = await res.json();
     if (result.success){
      toast.success(`Успішно видалені цінники!`)
     }
  } catch (e) {
    console.log(e)
  }
 }

    return (
      <section className="container page">
        <S.Title>ПЕРЕОЦІНКА</S.Title>
          <FormProvider {...methods}>
             <S.Form onSubmit={(e) => {
                  e.preventDefault(); // Блокируем стандартную отправку браузера при Enter
                  handleSubmit(onSubmit)(e);
                }}>
              <div className={styles.selectGrid}>
            <Controller
                      control={control}
                      name="type"
                      render={({ field }) => (
                        <Select 
                          options={types} 
                          label="Тип товару"
                          placeholder="Пошук типу..."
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
                          options={seasonData} 
                          label="Сезон"
                          placeholder="Пошук сезону..."
                          value={field.value} 
                          isInput={true}
                          onChange={field.onChange} 
                          tabIndex={2}
                          isMulti
                        />
                      )}
                    />

                    <Controller
                      control={control}
                      name="year"
                      render={({ field }) => (
                        <Select 
                          options={years} 
                          sortDescending
                          label="Рік-сезон"
                          className={styles.year}
                          placeholder="Пошук періоду..."
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange}
                          tabIndex={3}
                        />
                      )}
                    />



                    {yearRangeFields.map(({ name, label }) => (
                      <Controller
                        key={name}
                        control={control}
                        name={name}
                        render={({ field }) => (
                          <Select
                            options={years}
                            sortDescending
                            label={label}
                            className={styles[name]}
                            placeholder="Пошук періоду..."
                            isInput={true}
                            value={field.value}
                            onChange={field.onChange}
                            tabIndex={4}
                          />
                        )}
                      />
                    ))}

                        <Controller
                      control={control}
                      name="gender"
                      render={({ field }) => (
                        <Select 
                          options={genders} 
                          label="Стать"
                          placeholder="Пошук варіантів..."
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange}
                          tabIndex={5}
                          isMulti
                        />
                      )}
                    />

                      <Controller
                        control={control}
                        name="vendor"
                        render={({ field }) => (
                          <Select 
                            options={vendors} 
                            label="Марка"
                            placeholder="Пошук із списку марок..."
                            isInput={true}
                            value={field.value} 
                            onChange={field.onChange}
                            tabIndex={6}
                            isMulti
                          />
                        )}
                      />

                  <Controller
                      control={control}
                      name="color"
                      render={({ field }) => (
                        <Select 
                          options={colors} 
                          label="Колір"
                          placeholder="Пошук із списку кольорів..."
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange}
                          tabIndex={8}
                          isMulti
                        />
                      )}
                    />



                       <Controller
                      control={control}
                      name="country"
                      render={({ field }) => (
                        <Select 
                          options={vendors} 
                          label="Виробник"
                          placeholder="Пошук із списку..."
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange}
                          tabIndex={9}
                          isMulti
                        />
                      )}
                    />


                  <Controller
                      control={control}
                      name="material"
                      render={({ field }) => (
                        <Select 
                          options={materialData} 
                          label="Матеріал для фільтру"
                          placeholder="Пошук із списку..."
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange}
                          tabIndex={14}
                        />
                      )}
                    />

            <Controller
                      control={control}
                      name="view"
                      render={({ field }) => (
                        <Select 
                          options={views} 
                          label="Вигляд товару"
                          placeholder="Пошук із списку..."
                          isInput={true}
                          value={field.value} 
                          onChange={field.onChange}
                          tabIndex={15}
                        />
                      )}
                    />
                <Input
                  type="number"
                  label="Усього пар у залишку"
                  isBorder
                  placeholder="Наприклад, 1"
                  min={0}
                  step={1}
                  tabIndex={16}
                  {...register("totalCount", {
                    pattern: { value: /^\d+$/, message: "Вкажіть цілу кількість пар" },
                  })}
                />
                <Input
                  type="number"
                  label="Продано пар"
                  isBorder
                  placeholder="Наприклад, 0"
                  min={0}
                  step={1}
                  tabIndex={17}
                  {...register("pop", {
                    pattern: { value: /^\d+$/, message: "Вкажіть цілу кількість пар" },
                  })}
                />
                <Input
                  type="text"
                  label="Код товару або штрихкод"
                  isBorder
                  info="Якщо вказано код, пошук виконується лише за ним."
                  tabIndex={18}
                  {...register("productCode")}
                />
              </div>
                 <S.CheckButton type="submit">
                  Подивитись результат
                </S.CheckButton>
             </S.Form>
          </FormProvider>
          <form className={styles.exportForm} onSubmit={exportRevaluations}>
            <Input
              type="date"
              label="Дата переоцінки"
              value={exportDate}
              onChange={(event) => setExportDate(event.target.value)}
              max={getKyivDateKey()}
              isBorder
              required
            />
            <S.CheckButton type="submit" disabled={!exportDate || exporting}>
              {exporting ? "Завантаження…" : "Експорт переоцінки CSV"}
            </S.CheckButton>
            <S.CheckButton type="button" disabled={!exportDate || loadingCatalog} onClick={openRevaluationCatalog}>
              {loadingCatalog ? "Завантаження…" : "Каталог переоцінки"}
            </S.CheckButton>
          </form>
          <S.ListRevalue>
              {list && list.map(item => <RevalueCard key={item._id ?? item.code} item={item} percent={percent} price={price} correctedFirstPrice={correctedFirstPrice}/>)}
          </S.ListRevalue>
          <div className={styles.revalueActions}>
            <Input
              type="number"
              label="% знижки"
              isBorder
              tabIndex={20}
              value={percent ?? ""}
              onChange={(e) => setPricing({ percent: e.target.value })}
              />
            <Input
              type="number"
              label="Нова ціна"
              isBorder
              tabIndex={21}
              value={price ?? ""}
              onChange={(e) => setPricing({ price: e.target.value })}
            />
            <Input
              type="number"
              label="Нова перша ціна"
              isBorder
              min="0.01"
              step="0.01"
              value={correctedFirstPrice}
              onChange={(e) => setPricing({ correctedFirstPrice: e.target.value })}
            />
            <S.CheckButton variant="primary" onClick={onRevaluate}>Провести переоцінку</S.CheckButton>
            <S.CheckButton onClick={() => show({ queueShop: 0 })}>Відкрити цінники</S.CheckButton>
            <S.CheckButton
              onClick={deleteLabels}
              startIcon={<Image src={IconDelete.src} width={24} height={24} alt="" />}
            >
              Видалити цінники
            </S.CheckButton>
          </div>
      </section>
    )
}

export default RevaluePage
