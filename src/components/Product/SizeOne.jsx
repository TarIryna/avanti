import { useEffect, useState } from 'react'
import * as S from './styles'
import { getColorById } from '@/data'
import { getShopAdress } from '../Shop/data'
import Info from "@/assets/icons/info-icon.svg";
import Image from "next/image";

const Size = ({sizes, item, size, sizesAll, isInfo, setSize, color, product, warning}) => {
  const [isOpenInfo, setIsOpenInfo ] = useState(false)
  const [isOpenInfoIcon, setIsOpenInfoIcon ] = useState(false)
  const isBag = product.type === 3

  const onIconClick = () => {
    setIsOpenInfo(true)
  }

  useEffect(() => {
    setTimeout(() => {
      setIsOpenInfo(false)
    }, 5000);
  }, [isOpenInfo])

  const onSizeClick = (el) => {
    setSize(el)
    setTimeout(() => {
      setIsOpenInfoIcon(true)
    }, 1000);
  }

  
    const isDisabled = item?.q === 0;
    const isActive = item?.size === size?.size
    const addresses = Object.entries(sizesAll || {})
      .filter(([, rows]) => Array.isArray(rows) && rows.some(row =>
        String(row.size) === String(item.size) && Number(row.q) > Number(row.isDefect ?? 0)
      ))
      .map(([shop]) => getShopAdress(shop))
      .filter(Boolean);
    const text = addresses.length ? `Даний розмір можна приміряти за адресою: ${addresses.join("; ")}` : "";

          return (
              <S.SizeContainer
                  {...warning}
                  isOne={sizes?.length === 1} onClick={() => setIsOpenInfoIcon(true)}>
             {size && isActive && isOpenInfoIcon && text && !isBag && (
              <S.Icon onClick={() => onIconClick()}>
                <Image src={Info} alt="info" width={20} height={20} />
              </S.Icon>)}
            {size && isActive &&  isOpenInfo && !!text && !isBag && ( <S.Info href="/">
                {text}
              </S.Info>)}
                <S.SizesBlock
                  key={`${item.code}${item?.size}`}
                  isActive={isActive}
                  isDisabled={isDisabled}
                  onClick={() => !isDisabled && !isInfo && onSizeClick(item)}
                  color={color}
                >
                  {isBag ? getColorById(product.color, 'ukr') : item?.size}
                </S.SizesBlock>
                {isInfo && <S.SizesBlock color="grey">{item?.q}</S.SizesBlock>}
                </S.SizeContainer>
              );
}
export default Size
