"use client";

import ImageWrapper from "@/components/Product/ImageWrapper";
import { changeProductIdAction } from "@/store/actions/product";
import Sizes from "../../Product/Sizes";
import * as S from "./styles";

const Card = ({ item }) => {
  const sizes = item?.type === 3 ? [{size: item.color ?? "колір", q: 1}] : item?.sizes?.length > 0 ? item.sizes?.sort((a, b) => a.size - b.size) : [{size: "один розмір", q: 1}]
  const title = item.name || item.model || String(item.code);
  const name = title.slice(0, 1).toUpperCase() + title.slice(1);
  const image = item.small_image || item.images?.[0];
  const isSale = item.price > 0 && item.price2 > 0;

  return (
    <>
      {item && image && (
        <S.CardWrapper>
          <S.ProductLink
            href={`/product/${encodeURIComponent(item.code)}`}
            prefetch={false}
            onClick={() => changeProductIdAction(item.code)}
          >
            <S.ImageWrapper>
              <ImageWrapper
                src={image}
                alt=""
                fill
                sizes="(max-width: 330px) 90vw, 300px"
              />
            </S.ImageWrapper>
            <S.Title>{name}</S.Title>
            {isSale ? (
              <S.PriceWrapper>
                <S.LastPrice>{item.price2} грн.</S.LastPrice>
                <S.SalePrice>{item.price} грн.</S.SalePrice>
              </S.PriceWrapper>
            ) : (
              <S.PriceContainer>
                <span className="current-price">{item.price ?? 0} грн.</span>
              </S.PriceContainer>
            )}
          </S.ProductLink>
          <Sizes sizes={sizes} item={item} isText wrapSizes />
        </S.CardWrapper>
      )}
    </>
  );
};

export default Card;
