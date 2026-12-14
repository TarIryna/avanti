import { getVendor } from '@/data'
import * as S from './styles'
import ImageWrapper from '@/components/Product/ImageWrapper'
import { getRoundPrice } from '@/helpers/getRoundPrice'
import { getDestinationName } from '@/data/destination'

const shopIds = [1, 2, 3]

const RevalueCard = ({ item, percent, price, correctedFirstPrice }) => {
    const image = item.small_image ?? item.images?.[0]
    const hasFirstPrice = item.price2 > 0
    const firstPrice = hasFirstPrice ? item.price2 : item.price
    const newPrice = correctedFirstPrice || (percent ? getRoundPrice(firstPrice, percent) : price)
    const showNewPrice = correctedFirstPrice
        ? Number(newPrice) > 0 && (Number(newPrice) !== item.price || item.price2 != null)
        : newPrice && Number(newPrice) < item.price

    return (
        <S.Container>
          <S.Details>
          <S.ImageWrapper>
             {image && <ImageWrapper
                src={image}
                alt={item.code}
                fill
                />}
            </S.ImageWrapper>
            <S.Info>
                <S.Text>{item.code}</S.Text>
                <S.Text>{getVendor(item.vendor)}</S.Text>
                <S.Text>{item.model}</S.Text>
                {hasFirstPrice && <S.Price>{firstPrice} грн</S.Price>}
                <S.Price>{item.price} грн</S.Price>
                {showNewPrice && <S.NewPrice>{newPrice} грн</S.NewPrice>}
            </S.Info>
          </S.Details>
          <S.Stock>
            {shopIds.map((shop) => {
                const stock = item.sizes_all?.[shop]
                const hasSizes = Array.isArray(stock)
                const sizes = hasSizes ? stock : []
                const total = hasSizes
                    ? sizes.reduce((sum, { q }) => sum + (Number(q) || 0), 0)
                    : Number(item.total?.find((entry) => Number(entry.shop) === shop)?.q) || 0

                return (
                    <S.ShopStock key={shop}>
                        <S.StockTitle>{getDestinationName(shop)} · {total} пар</S.StockTitle>
                        {sizes.length > 0 && (
                            <S.SizeList>
                                {sizes.map(({ size, q }) => (
                                    <S.SizeStock key={size}>
                                        <dt>{size}</dt>
                                        <dd>{q ?? 0}</dd>
                                    </S.SizeStock>
                                ))}
                            </S.SizeList>
                        )}
                    </S.ShopStock>
                )
            })}
          </S.Stock>
        </S.Container>
    )
}

export default RevalueCard
