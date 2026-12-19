"use client";

import ImageWrapper from "@/components/Product/ImageWrapper";
import Link from "next/link";
import { Button } from "@/components/ui";
import Sizes from "../../Product/Sizes";
import SizesChange from "./SizesChange/SizesChange";
import { defectHighlight } from "../defectHighlight";
import * as S from "./styles";
import { OPERATION_TYPE } from "@/constants/constants";
import { getColorNameById, getGenderName, getVendor } from "@/data/getData";

const ShopCard = ({ item, setProduct, onSuccess, isList, info, shop, type, comment, destination, staff, isOrder, hideImage, addBarcodes, wide }) => {
  if (!item){
    return
  }

  const sizes = item.sizes_all
  const name = item.name?.slice(0, 1).toUpperCase() + item.name?.slice(1);
  const image = item.images?.[0]
  const isSale = item.price > 0 && item.price2 > 0;
  const isArrival = type === OPERATION_TYPE.ARRIVAL;
  const CardWrapper = isList ? S.ListCardWrapper : wide ? S.WideCardWrapper : S.CardWrapper;
  const text = isArrival ? "Додаємо розміри" : type === OPERATION_TYPE.DECREASE ?  "Списуємо розміри" : "Повернення розміру:"

  const onClick = () => {
    if (isList){
      setProduct(item)
      return
    }
   
  }

  const onSetProduct = (data) => {
    if (setProduct && typeof setProduct === 'function'){
          setProduct(data)
        }
  }

  return (
      <CardWrapper onClick={onClick}>
          <S.Flex className="shop-card-details">
          {!!image && !hideImage && <S.ImageWrapper>
          <ImageWrapper
              src={image}
              alt={item.code}
              fill
            />
            </S.ImageWrapper>}
          {!isOrder &&
          <div>
             <S.Text>
              <S.Title >{item.code}</S.Title>
              <div>{getGenderName(item.gender)}</div>
              <div>{getVendor(Number(item.vendor)) || "не вказано"}</div>
              <div>{item.model?.trim() || "не вказано"}</div>
              <div>{getColorNameById(Number(item.color), "ukr") || "не вказано"}</div>
              {isList && <S.StockSummary>{["1", "2"].map((shopId) => {
                const shopSizes = sizes?.[shopId];
                const pairs = Array.isArray(shopSizes)
                  ? shopSizes.reduce((sum, size) => sum + (Number(size?.q) || 0), 0)
                  : 0;
                const defects = Array.isArray(shopSizes)
                  ? shopSizes.filter(row => Number(row.isDefect) > 0)
                  : [];
                return <span key={shopId}>
                  {shopId === "2" && ", "}A{shopId}: {pairs}
                  {defects.map(row => (
                    <span key={row.size} {...defectHighlight(row.isDefect)}> · {row.size} (брак: {row.isDefect})</span>
                  ))}
                </span>;
              })}</S.StockSummary>}
            </S.Text>

            {!isList && <div>
            {sizes?.["1"] && <Sizes sizes={sizes["1"]} item={item} info isShop color="grey" shop="1" isText/>}
            {sizes?.["2"] &&<Sizes sizes={sizes["2"]} item={item} info isShop color="grey" shop="2"/>}
            {sizes?.["3"] && <Sizes sizes={sizes["3"]} item={item} info isShop color="grey" shop="3"/>}
             </div>}
           </div>
             }
           {!isList && isOrder && <div> 
            <Sizes sizes={item.sizes} item={item} info color="grey" isText/>
             </div>}
            </S.Flex>
            {!isList && !info &&
            <div className="shop-card-editor"><S.Text>{text}</S.Text>
            <SizesChange item={item} setProduct={onSetProduct} onSuccess={onSuccess} type={type} shop={shop} comment={comment} destination={destination} staff={staff} isOrder={isOrder} addBarcodes={addBarcodes}/>
             </div>
         }
          {isSale ? (
            <S.PriceWrapper className="shop-card-price">
              <S.LastPrice>{item.price2} грн.</S.LastPrice>
              <S.SalePrice>{item.price} грн.</S.SalePrice>
            </S.PriceWrapper>
          ) : (
            <S.PriceContainer className="shop-card-price">
              <span className="current-price">{item.price ?? 0} грн.</span>
            </S.PriceContainer>
          )}
          {isList && isArrival && (
            <Button
              as={Link}
              href={{ pathname: `/shop/${shop}/inside-redirect`, query: { from: item.code } }}
              onClick={(event) => event.stopPropagation()}
            >
              Об’єднати коди
            </Button>
          )}
        </CardWrapper>
  );
};

export default ShopCard;
