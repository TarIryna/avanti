"use client";
import { Input, Select } from '../ui';
import { InputControl } from "@/components/ui/Input/Input";
import * as S from './styles';
import { useForm, FormProvider, Controller } from 'react-hook-form';
import { colors, years, seasonData, getCodePart, getYearById, types, genders, vendors, views, sizesLengths, getVendorCountry, countries, materialInside, materialsTop, getMaterialId, materialData, styles, heels, sizesGroup, facebookCategories, getNameTotal, categories, getVendorCompany, getCategoryFacebookId } from '@/data';
import { useEffect, useMemo, useState } from 'react';
import { accessoires } from '@/data/accesoires';
import toast from 'react-hot-toast';
import { companies } from '@/data/companies';
import { getVendor } from '@/data/getData';

const yearOptions = [...years].sort((a, b) => b.name.localeCompare(a.name, "uk", { numeric: true }));

const NewProductPage = ({ initialCompanyId } = {}) => {
  const initialCompany = companies.find(({ id }) => id === Number(initialCompanyId));
  const [photos, setPhotos] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [duplicateResult, setDuplicateResult] = useState(null);
  const methods = useForm({
    defaultValues: {
      code: "",
      year: yearOptions[0]?.value ?? "",
      season: "", // Добавили дефолтное значение для контролируемого инпута
      type: 1,
      gender: 1,
      vendor: initialCompany?.defaultVendor ?? null,
      company: initialCompany?.id ?? null,
      color: null,
      material_top: null,
      material_inside: null,
      rozetka_id: null,
      style: null,
      sizesGroup: 1,
      size_type: null,
      heel: null,
      view: null
    },
  });
     
  const {
    handleSubmit,
    register,
    control,
    watch,
    reset,
    formState: { isSubmitting },
    setValue // Нужен для динамической записи кода в инпут
  } = methods;

  const season = watch('season');
  const year = watch('year');
  const vendor = watch('vendor');
  const company = watch('company');
  const model = watch('model')?.trim() ?? "";
  const materialTop = watch('material_top');
  const type = watch('type');
  const category = watch('rozetka_id'); 

  const isVisibleAccessoires = useMemo(() => type === 9, [type])
  const duplicateQuery = company && year && model.length >= 4
    ? new URLSearchParams({ field: "model", scope: "duplicates", company, year, query: model }).toString()
    : "";
  const duplicateMatches = duplicateResult?.query === duplicateQuery ? duplicateResult.products : [];

  useEffect(() => {
    if (!duplicateQuery) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/shop/products/search?${duplicateQuery}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Duplicate check failed");
        const { products } = await response.json();
        if (!controller.signal.aborted) setDuplicateResult({ query: duplicateQuery, products });
      } catch {
        if (!controller.signal.aborted) {
          setDuplicateResult({ query: duplicateQuery, products: [], failed: true });
        }
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [duplicateQuery]);

  useEffect(() => {
    const urls = photos.map((photo) => URL.createObjectURL(photo));
    setPreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [photos]);

  useEffect(() => {
    const yearLabel = year && getYearById(year);
    const seasonPart = Number(type) === 3 ? "9" : getCodePart(Number(season));
    if (!yearLabel || !seasonPart) return;

    const prefix = `${yearLabel.slice(2, 4)}${seasonPart}`;
    const controller = new AbortController();

    async function generateCode() {
      try {
        const response = await fetch(`/api/products/code?query=${prefix}`, { signal: controller.signal });
        if (!response.ok) throw new Error("Product code lookup failed");

        const { maxCode } = await response.json();
        const code = maxCode == null ? Number(`${prefix}001`) : Number(maxCode) + 1;
        if (!controller.signal.aborted) {
          setValue("code", code, { shouldValidate: true });
        }
      } catch {
        if (!controller.signal.aborted) toast.error("Не вдалося згенерувати код товару.");
      }
    }

    generateCode();
    return () => controller.abort();
  }, [season, year, type, setValue]);

   useEffect(() => {
    if (vendor) {
      const conuntryId = getVendorCountry(vendor);
      if (conuntryId){
        setValue('country', conuntryId, { shouldValidate: true })
      }
    }
  }, [vendor]); 

  useEffect(() => {
    if (type === 3){
     setValue('season', 13, { shouldValidate: true })
     setValue('rozetka_id', 20769, { shouldValidate: true })
     setValue('sizesGroup', 20, { shouldValidate: true })
     setValue('view', "bags-crossbody", {shouldValidate: true})
    }
  }, [type])

  useEffect(() => {
    if (materialTop) {
      const material = getMaterialId(materialTop);
      if (material){
        setValue('material', material, { shouldValidate: true })
      }
    }
  }, [materialTop]); 

  useEffect(() => {
    if (category){
      const facebookId = getCategoryFacebookId(category)
      if (facebookId){
        setValue('facebook', facebookId)
      }
    }
  }, [category])

  const handleKeyDown = (e) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();

    const field = e.currentTarget;
    const form = field.form;
    if (!form) return;

    const fields = Array.from(form.querySelectorAll("[tabindex]"))
      .filter((element) => element.tabIndex > 0 && !element.matches(":disabled") && element.getClientRects().length > 0)
      .sort((a, b) => a.tabIndex - b.tabIndex);
    const index = fields.indexOf(field);
    if (index >= 0) fields[index + 1]?.focus();
  };


  const onSubmit = async(data) => {
    const name = getNameTotal(data)
    const code = Number(data.code)
    const product = {...data, name, code, barcodes: [code.toString()]}

    Object.keys(product).forEach(key => {
      if (product[key] === undefined) {
        product[key] = null;
      }
    });

    try{
      let body = JSON.stringify({ product });
      if (photos.length) {
        body = new FormData();
        body.append("product", JSON.stringify(product));
        photos.forEach((photo) => body.append("photos", photo));
      }
      const response = await fetch("/api/product/new", {
        method: "POST",
        headers: photos.length ? undefined : { "Content-Type": "application/json" },
        body,
      });
        const result = await response.json().catch(() => null);
        if (!response.ok || result !== "success") {
          throw new Error(result?.error || "Не вдалося зберегти новий товар.");
        }
        toast.success("Успішно додано товар");
        reset();
        setPhotos([]);
    }catch(e){
         toast.error(e.message || "Не вдалося зберегти новий товар.");
      }
  }

  return (
    <section className="container page">
      <S.Title>НОВИЙ ТОВАР</S.Title>
      <FormProvider {...methods}>
        <S.Form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
          <S.NewProductColumns>
            <S.Row>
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
                onKeyDown={handleKeyDown}
                lang="ru"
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
                isInput={true}
                value={field.value} 
                onChange={field.onChange} 
                tabIndex={2}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

          <Controller
            control={control}
            name="year"
            render={({ field }) => (
              <Select 
                options={yearOptions}
                label="Рік-сезон"
                placeholder="Пошук періоду..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={3}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

          <Input
            type="number"
            placeholder="Введіть код товару"
            tabIndex={4}
            label='Код товару'
            isBorder
            name="code"
            onKeyDown={handleKeyDown}
          />

  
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
                onKeyDown={handleKeyDown}
                lang="ru"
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
                onChange={(value) => {
                  field.onChange(value);
                  if (initialCompany) return;
                  const companyId = getVendorCompany(value);
                  if (companyId) setValue("company", companyId, { shouldValidate: true });
                }}
                tabIndex={6}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

       <Controller
            control={control}
            name="company"
            render={({ field }) => (
              <Select 
                options={companies} 
                label="Поставщик"
                placeholder="Поиск поставщика..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange} 
                tabIndex={7}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

          <Input
            type="text"
            placeholder="Введіть номер моделі"
            tabIndex={8}
            label='Модель'
            isBorder
            name="model"
            onKeyDown={handleKeyDown}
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
                tabIndex={9}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

          <Controller
            control={control}
            name="country"
            render={({ field }) => (
              <Select 
                options={countries} 
                label="Країна виробник"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={10}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />
          </S.Row>
          <S.Row>       
        {isVisibleAccessoires && <Controller
            control={control}
            name="accessoires"
            render={({ field }) => (
              <Select 
                options={accessoires} 
                label="Тип аксесуару"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={11}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />}

        <Controller
            control={control}
            name="material_top"
            render={({ field }) => (
              <Select 
                options={materialsTop} 
                label="Матеріал верху"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={12}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

          <Controller
            control={control}
            name="material_inside"
            render={({ field }) => (
              <Select 
                options={materialInside} 
                label="Матеріал всередині"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={13}
                onKeyDown={handleKeyDown}
                lang="ru"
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
                onKeyDown={handleKeyDown}
                lang="ru"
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
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

          <Controller
            control={control}
            name="rozetka_id"
            render={({ field }) => (
              <Select 
                options={categories} 
                label="Категорія для розетки"
                placeholder="Пошук періоду..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={16}
                onKeyDown={handleKeyDown}
              />
            )}
          />

          <Controller
            control={control}
            name="style"
            render={({ field }) => (
              <Select 
                options={styles} 
                label="Стиль взуття"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={17}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

        <Controller
            control={control}
            name="heel"
            render={({ field }) => (
              <Select 
                options={heels} 
                label="Висота каблука"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={18}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

          <Controller
            control={control}
            name="size_type"
            render={({ field }) => (
              <Select 
                options={sizesLengths} 
                label="Розміровка"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={19}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

        <Controller
            control={control}
            name="sizesGroup"
            render={({ field }) => (
              <Select 
                options={sizesGroup} 
                label="Розмірна сітка"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={20}
                onKeyDown={handleKeyDown}
                lang="ru"
              />
            )}
          />

        <Controller
            control={control}
            name="facebook"
            render={({ field }) => (
              <Select 
                options={facebookCategories} 
                label="Категорія для facebook"
                placeholder="Пошук із списку..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={21}
                onKeyDown={handleKeyDown}
              />
            )}
          />
    
    
</S.Row>
        <S.NewProductPhotoColumn>
          {duplicateMatches.length > 0 && (
            <S.NewProductMatches aria-label="Можливі дублікати" aria-live="polite">
              <strong>Можливі дублікати · {duplicateMatches.length}</strong>
              <ul>
                {duplicateMatches.map((product) => (
                  <li key={product._id ?? product.code}>
                    <strong>{product.code}</strong>
                    <span>{getVendor(Number(product.vendor)) || "—"}</span>
                    <span>{product.model}</span>
                  </li>
                ))}
              </ul>
            </S.NewProductMatches>
          )}
          {duplicateResult?.query === duplicateQuery && duplicateResult.failed && (
            <p role="status">Не вдалося перевірити дублікати.</p>
          )}
          <label>
            Фото товару
            <InputControl
              type="file"
              accept="image/*"
              multiple
              disabled={isSubmitting}
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files);
                event.currentTarget.value = "";
                setPhotos((previous) => [...previous, ...files]);
              }}
            />
          </label>
          {photos.length > 0 && (
            <S.NewProductPhotos>
              {photos.map((photo, index) => (
                <li key={`${photo.name}-${photo.lastModified}-${index}`}>
                  {previews[index] && <img src={previews[index]} alt={photo.name} />}
                  <button
                    type="button"
                    disabled={isSubmitting}
                    aria-label={`Прибрати фото ${photo.name}`}
                    onClick={() => setPhotos((previous) => previous.filter((_, position) => position !== index))}
                  >
                    Прибрати
                  </button>
                </li>
              ))}
            </S.NewProductPhotos>
          )}
        </S.NewProductPhotoColumn>
      </S.NewProductColumns>
          <button type="submit" tabIndex={22} disabled={isSubmitting}>
            {isSubmitting ? "Збереження…" : "Создать товар"}
          </button>

        </S.Form>
      </FormProvider>
    </section>
  );
};

export default NewProductPage;
