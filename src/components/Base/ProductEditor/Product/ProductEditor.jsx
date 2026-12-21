"use client";
import { Input, Select, Button } from '../../../ui';
import * as S from './styles';
import { Title, Row, Flex } from '../../styles';
import { useForm, FormProvider, Controller } from 'react-hook-form';
import { colors, years, seasonData, getDefaultYear, getCodePart, getYearById, types, genders, vendors, views, sizesLengths, countries, materialInside, materialsTop, materialData, styles, heels, sizesGroup, facebookCategories, categories } from '@/data';
import { useMemo, useState } from 'react';
import { accessoires } from '@/data/accesoires';
import toast from 'react-hot-toast';
import ShopCard from '../../../Shop/ShopCard/ShopCard';
import ProductPhotos from './ProductPhotos';
import { companies } from '@/data/companies';
import SizesEditor from '../Sizes/SizesEditor';

const ProductEditorPage = () => {
  const [list, setList ] = useState([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [product, setProduct] = useState(null);
  const [deletingProduct, setDeletingProduct] = useState(false);

  const defaultYear = getDefaultYear();

  const methods = useForm();
    const {
    handleSubmit,
    register,
    control,
    watch,
    reset,
  } = methods;

  const deleteProduct = async () => {
    const code = product?.code;
    if (!code || deletingProduct || !window.confirm(`Видалити товар ${code} та його фото з Cloudinary? Цю дію не можна скасувати.`)) return;

    setDeletingProduct(true);
    try {
      const response = await fetch(`/api/product/${encodeURIComponent(code)}/delete`, { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Не вдалося видалити товар.");

      setProduct(null);
      setList((previous) => previous.filter((item) => String(item.code) !== String(code)));
      setForm({});
      toast.success(result.sharedPhotos ? "Товар видалено. Спільні фото збережено." : "Товар видалено.");
    } catch (error) {
      toast.error(error.message);
    } finally {
      setDeletingProduct(false);
    }
  };

  const setForm = (product) => {
   reset({
      code: product.code || "",
      year: product.year || defaultYear?.value || "",
      season: product.season || "", 
      type: product.type ?? 1,
      gender: product.gender || "",
      vendor: product.vendor || "",
      model: product.model || "",
      color: product.color || "",
      country: product.country || "",
      company: product.company || null,
      accessoires: product.accessoires || "",
      material_top: product.material_top || "",
      material_inside: product.material_inside || "",
      material: product.material || "",
      view: product.view || "",
      style: product.style || "",
      rozetka_id: product.rozetka_id || "",
      heel: product.heel || "",
      size_type: product.size_type || "",
      sizesGroup: product.sizesGroup || "",
      facebook: product.facebook || ""
    });
  }

const onChangeCode = async (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  
  // Берем текущее значение кода прямо из хука формы
  const code = watch("code");

  try {
    const res = await fetch(`/api/product/${code}?scope=base`);
    
    // Если бэкенд возвращает 404 или null
    if (!res.ok) {
      toast.error("Товар не знайдено!");
      return;
    }

    const foundProduct = await res.json();
    
    if (!foundProduct) {
      toast.error("Товар не знайдено!");
      return;
    }

    setForm(foundProduct)
    setProduct(foundProduct)

    toast.success("Товар успішно завантажено!");
  } catch (e) {
    console.error(e);
    toast.error("Помилка при завантаженні товару");
  }
};


const onChangeModel = async (e) => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const model = watch("modelQuery")?.trim();
  setList([]);
  if (!model) return;

  try {
    const params = new URLSearchParams({ field: "model", scope: "base", query: model });
    const res = await fetch(`/api/shop/products/search?${params}`);
    const result = await res.json();
    if (!res.ok) {
      toast.error("Не вдалося знайти товари за моделлю.");
      return;
    }
    if (!result.products?.length) {
      toast.error("Товар не знайдено!");
      return;
    }
    setList(result.products);
  } catch (e) {
    console.error(e);
  }
};
     
const type = watch('type');

const isVisibleAccessoires = useMemo(() => type === 9, [type])

const onSetProductFromList = (product) => {
   setProduct(product)
   setForm(product)
   setList([])
}

  const onSubmit = async(data) => {
    if (photoBusy) return;
    const product = {...data}

    Object.keys(product).forEach(key => {
      if (product[key] === undefined) {
        product[key] = null;
      }
    });

    try{
      const response = await fetch(`/api/product/${product.code}`, {
          method: "PUT",
          headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      product,
                }),
                  });
        await response.json();
        toast.success("Успешно изменен товар")
        setForm({});
        setProduct(null)
    }catch(e){
         console.error(e)
      }
  }

  const onCopyMedia = async () => {
    const targetCode = watch("copyMediaCode")?.trim();

    if (!product) {
      toast.error("Сначала загрузите товар, ссылки которого нужно скопировать");
      return;
    }
    if (!targetCode) {
      toast.error("Введите код товара, куда копировать ссылки");
      return;
    }
    if (targetCode === product.code) {
      toast.error("Код назначения совпадает с текущим товаром");
      return;
    }

    try {
      const response = await fetch("/api/product/update", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: targetCode,
          images: product.images ?? [],
          video: product.video ?? "",
        }),
      });

      if (!response.ok) {
        toast.error(response.status === 404 ? "Товар с таким кодом не найден" : "Не удалось скопировать ссылки");
        return;
      }

      toast.success("Ссылки фото и видео скопированы");
    } catch (error) {
      console.error(error);
      toast.error("Ошибка при копировании ссылок");
    }
  };

  const onCreateSeasonCopy = async () => {
    if (!product) {
      toast.error("Сначала загрузите товар");
      return;
    }
    if (!defaultYear?.value) {
      toast.error("Не удалось определить текущий год-сезон");
      return;
    }

    const yearName = getYearById(defaultYear.value);
    const seasonPart = product.type === 3 ? "9" : getCodePart(product.season);
    if (!yearName || !seasonPart) {
      toast.error("Не хватает года или сезона для нового кода");
      return;
    }

    try {
      const codePrefix = `${yearName.slice(2, 4)}${seasonPart}`;
      const codeResponse = await fetch(`/api/products/code?query=${codePrefix}`);
      if (!codeResponse.ok) throw new Error("Failed to generate product code");

      const { maxCode } = await codeResponse.json();
      const newCode = maxCode ? Number(maxCode) + 1 : Number(`${codePrefix}001`);
      const productData = { ...product };
      delete productData._id;
      delete productData.__v;
      delete productData.createdAt;
      delete productData.updatedAt;
      const newProduct = {
        ...productData,
        code: String(newCode),
        barcodes: [String(newCode)],
        year: defaultYear.value,
      };

      const response = await fetch("/api/product/new", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product: newProduct }),
      });

      if (!response.ok) {
        toast.error("Не удалось создать копию товара");
        return;
      }

      toast.success(`Создан новый товар: ${newCode}`);
    } catch (error) {
      console.error(error);
      toast.error("Ошибка при создании копии товара");
    }
  };

  return (
    <section className="container page">
      <Title>РЕДАКТИРОВАНИЕ ТОВАРА</Title>
      {!!list?.length && 
        <S.List>
         {list.map(item => <ShopCard item={item} id={item.code} setProduct={onSetProductFromList} isList/>)}
        </S.List>}
      <Flex>
      <FormProvider {...methods}>
        <S.Form autoComplete="off" onSubmit={handleSubmit(onSubmit)}>
          <S.Flex>
                <Input
                          type="text"
                          placeholder="Поиск по коду товара"
                          tabIndex={2}
                          onKeyDown={onChangeCode}
                          enterKeyHint="next"
                          label='Поиск по коду'
                          on
                          isBorder
                        {...register("code", { required: true })}
                        />
                         <Input
                          type="text"
                          placeholder="Поиск по модели"
                          tabIndex={3}
                          onKeyDown={onChangeModel}
                          enterKeyHint="next"
                          label='поиск по модели'
                          on
                          isBorder
                        {...register("modelQuery")}
                        />
                        </S.Flex>
          <Flex>
            <Row>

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
                      tabIndex={1}
                    />
                  )}
              />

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
                isInput={true}
                value={field.value} 
                onChange={field.onChange} 
                tabIndex={2}
              />
            )}
          />

          <Controller
            control={control}
            name="year"
            render={({ field }) => (
              <Select 
                options={years} 
                label="Рік-сезон"
                placeholder="Пошук періоду..."
                isInput={true}
                value={field.value} 
                onChange={field.onChange}
                tabIndex={3}
              />
            )}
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
              />
            )}
          />

          <Input
            name="model"
            type="text"
            placeholder="Введіть номер моделі"
            tabIndex={7}
            label='Модель'
            isBorder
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
              />
            )}
          />

          </Row>
          <Row>       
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
              />
            )}
          />
    
    
</Row>
</Flex>
  <S.ButtonsWrapper>
          <Button type="submit" width="200" disabled={deletingProduct || photoBusy}>Изменить товар</Button>
          {product && (
            <Button type="button" variant="danger" disabled={photoBusy} loading={deletingProduct} onClick={deleteProduct}>
              Видалити товар
            </Button>
          )}

          <S.MediaCopy>
            <Input
              type="text"
              label="Код товара назначения"
              placeholder="Введите код товара"
              isBorder
              {...register("copyMediaCode")}
            />
            <Button type="button" disabled={photoBusy} onClick={onCopyMedia}>
              {"Скопировать ссылки фото и видео"}
            </Button>
          </S.MediaCopy>

          <Button type="button" disabled={photoBusy} onClick={onCreateSeasonCopy}>
            {"Создать копию на новый сезон"}
          </Button>
        </S.ButtonsWrapper>

        </S.Form>
      </FormProvider>
      {product && (
        <ProductPhotos
          key={product.code}
          product={product}
          busy={photoBusy || deletingProduct}
          setBusy={setPhotoBusy}
          onChange={media => setProduct(current => current?.code === product.code ? { ...current, ...media } : current)}
        />
      )}
      </Flex>
      {product && <SizesEditor product={product} key={product.code} />}
    </section>
  );
};

export default ProductEditorPage;
