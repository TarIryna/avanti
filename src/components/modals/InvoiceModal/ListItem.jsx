import Sizes from "./Sizes";
import * as S from "./styles";
import Image from "next/image";
import { useState } from "react";
import IconDelete from "@/assets/icons/delete.svg";
import { Input } from "@/components/ui";
import { getColorNameById, getVendor } from "@/data";

const ListItem = ({ item, updateItems, deleteItem }) => {
  const [sizes, setSizes] = useState([]);
  const [price, setPrice] = useState(null);
  const { product, productCode } = item;
  const image = product?.small_image || product?.images?.[0];
  const isEditing = price !== null;

  const startEditing = () => {
    setSizes(item.sizes ?? []);
    setPrice(item.price ?? "");
  };

  const updateData = () => {
    updateItems(sizes, productCode, price);
    setPrice(null);
    setSizes([]);
  };

  return (
    <>
      <tr>
        <td>
          <S.ItemDescription type="button" onClick={startEditing} aria-expanded={isEditing}>
            {image && <S.ItemImageCard><Image src={image} alt="" fill sizes="40px" /></S.ItemImageCard>}
            <span>{[productCode, product?.model, getVendor(product?.vendor), getColorNameById(Number(product?.color), "ukr")].filter(Boolean).join(" ")}</span>
          </S.ItemDescription>
        </td>
        <td className="numeric">{item.quantity}</td>
        <td className="numeric">
          {isEditing ? (
            <Input className="price_input" value={price} type="number" aria-label="Ціна"
              onValueChange={(event) => setPrice(event.target.value)} />
          ) : item.price}
        </td>
        <td className="numeric">{Number(item.total).toFixed(2)}</td>
        <td>
          <S.ItemAction type="button" onClick={() => deleteItem(productCode)} aria-label="Видалити позицію">
            <Image src={IconDelete.src} width={24} height={24} alt="" />
          </S.ItemAction>
        </td>
      </tr>
      {isEditing && (
        <tr>
          <td colSpan={5}>
            {product && <Sizes sizes={sizes} item={product} setSizes={setSizes} />}
            <S.ItemAction type="button" onClick={updateData}>Обновить данные</S.ItemAction>
          </td>
        </tr>
      )}
    </>
  );
};

export default ListItem;
