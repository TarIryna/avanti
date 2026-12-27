"use client";
import IconDelete from "@/assets/icons/delete.svg";
import Image from "next/image";
import * as S from "./styles";
import { useCartStore } from "@/components/GeneralProvider/context/CartProvider";
import { useState } from "react";
import { toast } from "react-hot-toast";
import { Button } from "@/components/ui";

const CartItem = ({ data, status, quote }) => {
  const itemId = data?._id ?? data?.id ?? data?.product;
  const { removeItem, changeItemQuantity } = useCartStore();
  const [quantity, setQuantity] = useState(data?.quantity ?? 0);

  const deleteItem = () => {
    removeItem({ productId: itemId, size: data?.size?.size ?? "" });
  };

  const increment = () => {
    const newQuantity = quantity + 1;
    if (!!data?.size?.q && data?.size?.q >= newQuantity) {
      setQuantity(newQuantity);
      changeItemQuantity({ ...data, quantity: newQuantity });
    } else {
      toast.error("Максимальна кількість досягнута");
    }
  };

  const decrement = () => {
    if (quantity <= 1) return; // минимальное количество
    const newQuantity = quantity - 1;
    setQuantity(newQuantity);
    changeItemQuantity({ ...data, quantity: newQuantity });
  };

  return (
    <>
      {data && (
        <S.Wrapper>
          <S.ImageWrapper>
            {data?.image && data.image !== "no image" ? (
              <Image src={data.image} fill />
            ) : (
              <Image src="/default.webp" fill />
            )}
          </S.ImageWrapper>
          <S.Content>
            <S.ProductLink
              href={"/product/" + data.code}
              target="_blank"
              rel="noopener noreferrer"
            >
              <S.Text>Код товару: {data?.code ?? ""}</S.Text>
            </S.ProductLink>
            <S.Text>Розмір: {data?.size?.size ?? data?.size ?? ""}</S.Text>
            <S.Text>
              Кількість:
              <S.QuantityButton onClick={decrement}>-</S.QuantityButton>
              {quantity}
              <S.QuantityButton onClick={increment}>+</S.QuantityButton>
            </S.Text>
            {quote?.discount > 0 ? (
              <>
                <S.Text>
                  Початкова ціна:&nbsp;<del>{quote.originalPrice} грн</del>
                </S.Text>
                <S.Text>Знижка: {quote.discount} грн</S.Text>
                <S.Text style={{ color: "#c41224", fontWeight: 700 }}>
                  Ваша ціна: {quote.price} грн
                </S.Text>
              </>
            ) : (
              <S.Text>Ціна продажу: {quote?.price ?? data.price} грн</S.Text>
            )}

            {(status === "new" || status === "progress") && (
              <Button
                variant="danger"
                size="sm"
                iconOnly
                aria-label="Видалити товар"
                onClick={deleteItem}
              >
                <Image
                  src={IconDelete.src}
                  width={18}
                  height={18}
                  alt=""
                  style={{ filter: "brightness(0) invert(1)" }}
                />
              </Button>
            )}
          </S.Content>
        </S.Wrapper>
      )}
    </>
  );
};

export default CartItem;
