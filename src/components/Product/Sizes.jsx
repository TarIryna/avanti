"use client";
import { useCartStore } from "../GeneralProvider/context/CartProvider";
import * as S from "./styles";
import { useEffect, useState } from "react";
import { trackAddToCart } from "@/helpers/pixelTracker";
import Size from "./SizeOne";
import { defectHighlight } from "../Shop/defectHighlight";
import { Button } from "@/components/ui";

const Sizes = ({ sizes: stock = [], item, isShop, onSelect, info, color='black', shop, isText, wrapSizes }) => {
  const sizes = info || isShop ? stock : stock.filter(row => Number(row.q) > 0);
  const [selection, setSize] = useState(null);
  const size = sizes.find(row => row.size === selection?.size);
  const [isNotification, setIsNotification] = useState(false);

  const itemId = item?._id ?? item?.id;
  const { addItem } = useCartStore();

  const isSelectedSize = () => {
    if (sizes.length === 1){
      setSize(sizes[0])
      return sizes[0]
    }
    if (!size) {
      setIsNotification(true);
      return false;
    }
    return size;
  };

  const onButtonClick = async () => {
    if (info) return
    const selectedSize = isSelectedSize();
    if (!selectedSize) return;

    if (isShop && typeof onSelect === 'function'){
      onSelect(selectedSize)
      return
    }

    const newItem = {
      product: itemId,
      price2: item.price2 ?? item.price,
      price: item.price,
      image: item.small_image || item.images?.[0],
      code: item.code,
      size: selectedSize,
      quantity: 1,
    };

    await addItem(newItem);
    trackAddToCart({
      id: newItem.code,
      name: item?.name ?? "",
      price: newItem.price,
    })
  };

  useEffect(() => {
    if (isNotification) setIsNotification(false);
  }, [size]);


  if (!info && !isShop && !sizes.length) {
    return <S.ProductSizes size="lg">Немає в наявності</S.ProductSizes>;
  }

  return (
    <S.SizesWrapper $wrapSizes={wrapSizes}>
    {!!(item.type === 3 ? item.color : sizes?.length) &&  isText && (
        <S.ProductSizes size={info ? 'sm': 'lg'}>
            {item.type === 3
              ? "Колір в наявності"
              : "Розміри в наявності:"}
          </S.ProductSizes>
        )}

      {isNotification && (
        <S.Notification>Необхідно додати розмір</S.Notification>
      )}

      <S.SizesContainer
        $wrapSizes={wrapSizes}
        isNotification={isNotification}
        $reserveInfoSpace={!info && item.type !== 3 && Boolean(sizes?.length)}
      >
       {!!sizes?.length && isShop && <S.SizesBlock color={color}> A{shop} </S.SizesBlock>} 
       {sizes?.map((el) => (
         <Size key={el.size} isInfo={info} sizes={sizes} product={item} item={el}
           size={size} sizesAll={item.sizes_all} setSize={setSize} color={color}
           warning={isShop && info ? defectHighlight(el.isDefect) : undefined} />
       ))}
      </S.SizesContainer>

      {!info && <Button size="lg" fullWidth onClick={onButtonClick} disabled={!size && sizes.length > 1}>
        Додати в кошик
      </Button>}
    </S.SizesWrapper>
  );
};

export default Sizes
