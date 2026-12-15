import { getColorById, getCountry, getCurrencyName, getGenderName, getHeels, getMaterial, getMaterialInside, getMaterialTop, getSeasonById, getSizesName, getSizesTypeName, getStyle, getVendor, types, years } from '@/data'
import * as S from './styles'
import { getCompanyName } from '@/data/companies'
import { getDestinationName } from '@/data/destination'

const sizeTotal = (sizes) => sizes.reduce((sum, { q }) => sum + (Number(q) || 0), 0)

const SizeStock = ({ sizes }) => sizes.length ? (
    <S.SizeList>
        {sizes.map(({ size, q, isDefect }, index) => (
            <li key={`${size}-${index}`}>{size} · {q ?? 0}{Number(isDefect) > 0 ? ` (брак: ${isDefect})` : ""}</li>
        ))}
    </S.SizeList>
) : <div>—</div>

const ProductInfo = ({product}) => {
    const onlineSizes = product.sizes ?? []
    const totals = new Map((product.total ?? []).map(({ shop, q }) => [String(shop), q]))
    const shops = [...new Set(["1", "2", "3", ...Object.keys(product.sizes_all ?? {}), ...totals.keys()])]

    return (
      <div>
        <S.Grid>
            <div>Код:</div><div>{product.code}</div>
            <div>Назва:</div><div>{product.name || "—"}</div>
            <div>Марка:</div><div>{getVendor(product.vendor)}</div>
            <div>Пол:</div><div>{getGenderName(product.gender)}</div>
            <div>Модель:</div><div>{product.model}</div>
            <div>Тип товару:</div><div>{types.find(({ id }) => id === Number(product.type))?.ukr ?? (product.type || "—")}</div>
            <div>Вид товару:</div><div>{product.view || "—"}</div>
            <div>Сезон:</div><div>{getSeasonById(product.season) || product.season || "—"}</div>
            <div>Рік-сезон:</div><div>{years.find(({ value }) => Number(value) === Number(product.year))?.name ?? (product.year || "—")}</div>
            <div>Цвет:</div><div>{getColorById(product.color)}</div>
            <div>Поставщик:</div><div>{getCompanyName(product.company)}</div>
            <div>Страна:</div><div>{getCountry(product.country)}</div>
            <div>Материал общий:</div><div>{getMaterial(product.material)}</div>
            <div>Материал верха:</div><div>{getMaterialTop(product.material_top)}</div>
            <div>Материал внутри:</div><div>{getMaterialInside(product.material_inside)}</div> 
            <div>Стиль:</div><div>{getStyle(product.style, "ukr") || "—"}</div>
            <div>Каблук:</div><div>{getHeels(product.heel) || "—"}</div>
            <div>Ціна:</div><div>{product.price2 > 0 && <><s>{product.price2} грн</s>{" · "}</>}{product.price == null ? "—" : `${product.price} грн`}</div>
            {product.priceOrder?.price != null && <><div>Закупівельна ціна:</div><div>{product.priceOrder.price} {getCurrencyName(product.priceOrder.currency)}</div></>}
            <div>Загальний залишок:</div><div>{product.totalCount ?? "—"}</div>
            <div>Отримано:</div><div>{product.totalGot ?? "—"}</div>
            <div>Продано:</div> <div>{` ${product.pop ?? 0}`}</div>
            <div>Размерная сетка:</div>  <div>{getSizesName(product.sizesGroup)}</div>
            <div>Полномерность:</div> <div>{getSizesTypeName(product.size_type)}</div>
            <div>Штрихкоди:</div><div>{product.barcodes?.join(", ") || "—"}</div>
            <div>Опис:</div><div>{product.description || "—"}</div>
        </S.Grid>
        <S.Stock>
            <h3>Розміри за магазинами</h3>
            {shops.map((shop) => {
                const stock = product.sizes_all?.[shop]
                const sizes = Array.isArray(stock) ? stock : []
                return (
                    <section key={shop}>
                        <strong>{getDestinationName(shop) || `Магазин ${shop}`} · {totals.get(shop) ?? sizeTotal(sizes)} пар</strong>
                        <SizeStock sizes={sizes} />
                    </section>
                )
            })}
            <section>
                <h3>Розміри онлайн · {sizeTotal(onlineSizes)} пар</h3>
                <SizeStock sizes={onlineSizes} />
            </section>
        </S.Stock>
      </div>
    )
}

export default ProductInfo
