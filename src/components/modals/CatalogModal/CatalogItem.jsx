"use client";

import ImageWrapper from "@/components/Product/ImageWrapper";
import WinterIcon from "@/components/Base/CatalogCard/WinterIcon";
import * as S from "./styles";
import SizesInfo from "@/components/Base/SizesInfo";
import Image from "next/image";

const CatalogItem = ({ item }) => {
  if (!item){
    return
  }

  const name = item.name?.slice(0, 1).toUpperCase() + item.name?.slice(1);
  const image = item.images?.[0]
  const isSale = item.price > 0 && item.price2 > 0;
  

  return (
    <>
      {image && (
          <S.CardWrapper>
            <Image className="catalog-logo" src="/avanti2.png" width={200} height={200} alt="avanti" loading="eager" unoptimized />
          <S.ImageWrapper>
          <ImageWrapper
              src={image}
              alt={item.code}
              fill
              priority
            />
            </S.ImageWrapper>
            <S.Code>{`код: ${item.code}`}</S.Code>
            <SizesInfo item={item} isTextHidden />
        
            <S.InfoContainer>
              {isSale ? (
                <S.PriceWrapper>
                  <S.Price><S.LastPrice>{item.price2}</S.LastPrice><S.Currency>грн.</S.Currency></S.Price>
                  <S.SalePrice>{item.price}<S.Currency>грн.</S.Currency></S.SalePrice>
                </S.PriceWrapper>
              ) : (
                <S.PriceContainer>
                  <S.Price>{item.price ?? 0}<S.Currency>грн.</S.Currency></S.Price>
                </S.PriceContainer>
              )}
              <S.ProductFeatures>
                {item.material === 1 && (
                  <S.LabelWrapper>
                    <p>Матеріал верху - натуральна шкіра</p>
                    <div>
                      <Image src="/leather2.png" width={isSale ? 80 : 50} height={isSale ? 100 : 50} alt="leather" loading="eager" unoptimized />
                    </div>
                  </S.LabelWrapper>
                )}
                <WinterIcon className="catalog-winter-icon" season={item.season} />
              </S.ProductFeatures>
            </S.InfoContainer>
        </S.CardWrapper>
      )}
    </>
  );
};

export default CatalogItem;
