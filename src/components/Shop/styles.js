import { InputControl } from '@/components/ui/Input/Input';
import Button from "@/components/ui/Button/Button";
import { media } from "@/styles/mediaBrakepoints";
import styled from "@emotion/styled";
import Image from "next/image";
import { buttonColors } from "@/styles/buttonTokens";

export const OperationPage = styled.section`
    --avanti-primary-text: ${buttonColors.graphite};
    --avanti-primary-bg: ${buttonColors.neutral};
    --avanti-primary-hover: ${buttonColors.neutralHover};
    --avanti-primary-active: ${buttonColors.neutralHover};
    --shop-operation-field-height: 34px;
    --shop-operation-action-height: 42px;
    --shop-operation-gap: 5px;
    --shop-operation-form-padding: 8px;
`;

export const NewProductColumns = styled.div`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 400px));
    justify-content: center;
    align-items: start;
    gap: 16px;

    > * { width: 100%; min-width: 0; }

    ${media.mobile} {
        grid-template-columns: minmax(0, 1fr);
    }
`;

export const NewProductPhotoColumn = styled.div`
    display: grid;
    gap: 12px;

    label { display: grid; gap: 6px; min-width: 0; }
    input { width: 100%; min-width: 0; }
`;

export const NewProductMatches = styled.aside`
    padding: 10px;
    border: 1px solid #dce0e5;
    border-radius: 8px;
    font-size: 14px;

    ul {
        max-height: 240px;
        overflow-y: auto;
        margin-top: 6px;
    }

    li {
        display: grid;
        grid-template-columns: max-content minmax(0, 1fr) minmax(0, 1fr);
        gap: 8px;
        padding-block: 4px;
        overflow-wrap: anywhere;
    }
`;

export const NewProductPhotos = styled.ul`
    display: flex;
    flex-wrap: wrap;
    gap: 8px;

    li {
        display: grid;
        gap: 4px;
        justify-items: center;
    }

    img {
        width: 84px;
        height: 84px;
        object-fit: contain;
    }
`;

export const Title = styled.h4`
    text-align: center;
    font-size: 20px;
    font-weight: 700;
    margin-bottom: var(--shop-operation-gap, 10px);
`

export const MenuList = styled.div`
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    margin: 20px auto 10px;
    gap: 16px;
    padding: 0 60px;
    ${media.mobile}{
        padding: 0 16px;
    }

  @media screen and (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr); padding: 0; gap: 10px;
  }
`
export const MenuButton = styled.div`
    height: 36px;
    border-radius: 14px;
    cursor: pointer;
    font-size: 20px;
    border: 1px solid grey;
    padding: 0 16px;
     ${media.mobile}{
        font-size: 16px;
    }
`

export const MenuShopButton = styled.div`
    height: 150px;
    width: 100%;
    border-radius: 14px;
    cursor: pointer;
    font-size: 40px;
    font-weight: 600;
    border: 1px solid grey;
    width: 100%;
    padding: 0 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;

  @media screen and (max-width: 767px) {
    height: auto; min-height: 70px; font-size: 24px; padding: 12px;
  }
`

export const Form = styled.form`
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--shop-operation-gap, 10px);
    padding: var(--shop-operation-form-padding, 20px) 0;
    // width: 600px;
`

export const InfoContainer = styled.div`
   display: flex;
    flex-direction: column;
    gap: var(--shop-operation-gap, 10px);
`

export const Text = styled.div`
    font-size: 16px;
    height: var(--shop-operation-field-height, 40px);
    width: 100%;
    border: 1px solid grey;
    border-radius: 16px;
    position: relative;
    padding: 7px 10px 0;
`

export const Label = styled.div`
    position: absolute;
    top: 0;
    left: 18px;
    font-size: 8px;
`

export const PriceContainer = styled.div`
    display: flex;
    justify-content: center;
    align-items: center;
    gap: 20px;
`

export const Price  =styled.div`
    font-size: 30px;
    font-weight: 600;
    ${({red}) => ( red && 'color: red; text-decoration: line-through;')}
`

export const SalePrice = styled.div`
    font-size: 24px;
    font-weight: 600;
    text-align: center;
    color: red;
`

export const ProductConatiner = styled.div`
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: var(--shop-operation-form-padding, 20px);

  @media screen and (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr); > * { min-width: 0; }
  }
`
export const ImageWrapper = styled.div`
        width: 100%;
        position: relative;
        img {
            object-position: top center;
            object-fit: contain;
        }
`

export const CheckInfoContainer = styled.div`
    display: flex;
    flex-direction: column;
    gap: 4px;
    width: 200px;
    font-size: ${({ isSmall }) => (isSmall ? '10px' : '14px')};
    margin-bottom: 10px;

  @media print {
    .pos-receipt-print & {
      max-width: 100%;
      overflow-wrap: anywhere;
    }
  }

  @media screen and (max-width: 767px) {
    max-width: 100%; width: auto; overflow-wrap: anywhere;
  }
`

export const CheckText = styled.div`
    ${({bold}) => (bold && 'font-weight: 600;')}

    @media print {
      .pos-receipt-print & {
        color: #000;
        font-weight: 700;
      }
    }
`

export const Uplined = styled.span`
    text-decoration: line-through red 1px;

    @media print {
      .pos-receipt-print & {
        text-decoration-color: currentColor;
      }
    }
`

export const CheckImageContainer = styled.div`
    width: 150px;
    height: 150px;
    position: relative;
`


export const CheckImage = styled(Image)`
    object-fit: contain;
`
export const CheckList = styled.div`
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;

  @media screen and (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const CheckButton = styled(Button)`
    min-height: var(--shop-operation-action-height, 50px);
    min-width: 200px;
    padding: 5px 40px;
    font-size: 24px;
    font-weight: 600;
    text-align: center;
    border-radius: 16px;
    display: flex;
    align-items: center;
    gap: 10px;

  @media screen and (max-width: 767px) {
    min-width: 0; width: 100%; padding: 8px 12px; font-size: 18px; justify-content: center;
  }
`

export const CheckContainer = styled.div`

`

export const ButtonsConatainer = styled.div`
        display: flex;
        gap: var(--shop-operation-gap, 10px);
        margin-top: var(--shop-operation-gap, 10px);

  @media screen and (max-width: 767px) {
    flex-wrap: wrap; > button { max-width: 100%; white-space: normal; }
  }
`

export const CheckTitle = styled.div`
   text-align: center;
   font-size: 24px;
   font-weight: 600;
`
export const CheckTotal = styled(CheckTitle)`
    text-align: left;
`

export const List = styled.div`
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: var(--shop-operation-gap, 10px);

    ${media.tablet}{
     grid-template-columns: repeat(3, 1fr);
    }
      ${media.mobile}{
     grid-template-columns: repeat(2, 1fr);
    }

  @media screen and (max-width: 380px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const Flex = styled.div`
    display: flex;
    gap: var(--shop-operation-form-padding, 16px);
    align-items: center;
    justify-content: center;

    button {
    width: fit-content;
    }

  @media screen and (max-width: 767px) {
    flex-wrap: wrap; gap: var(--shop-operation-gap, 8px); > * { min-width: 0; max-width: 100%; }
  }
`

export const FlexLeft = styled.div`
    display: flex;
    gap: 10px;

  @media screen and (max-width: 767px) {
    flex-wrap: wrap; > * { min-width: 0; max-width: 100%; }
  }
`

export const Row = styled.div`
    width: 400px;
    display: flex;
    flex-direction: column;
    gap: 4px;

  @media screen and (max-width: 767px) {
    width: 100%; min-width: 0;
  }
`
export const ListRevalue = styled.div`
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 6px;

  @media screen and (max-width: 1199px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media screen and (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr);
  }
`

export const InputWrapper = styled.div`
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) max-content;
    gap: 6px;

    > input {
        min-width: 0;
        width: 100%;
        box-sizing: border-box;
    }

    > button {
        white-space: nowrap;
        overflow-wrap: normal;
        font-size: 12px;
        padding-inline: 8px;
    }

  @media screen and (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr);
    > button { width: 100%; min-height: 36px; }
  }
`

export const Input = styled(InputControl)`
    border-radius: 16px;
    border: 1px solid grey;
    padding: 0 10px;
    height: var(--shop-operation-field-height, 40px);
`

export const Placeholder = styled.div`
    position: absolute;
    top: 2px;
    left: 10px;
    font-size:8px;
`

export const ImagesList = styled.div`
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    padding: 12px;
    border: 1px solid #e5e7eb;
    border-radius: 12px;
    background-color: #f9fafb;

    .imageCard {
        width: 250px;
        height: 300px;
        border: 2px solid #d1d5db;
        border-radius: 8px;
        overflow: hidden;
        cursor: grab;
        background-color: #ffffff;
        box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.1),
                    0 1px 2px -1px rgba(0, 0, 0, 0.1); /* shadow-sm */
        transition: transform 0.15s cubic-bezier(0.4, 0, 0.2, 1); /* transition-transform */
        position: relative;

            img {
                object-position: center;
                object-fit: contain;
            }

        .deleteButton {
            position: absolute;
            top: 4px;
            right: 4px;
            width: 24px;
            height: 24px;
            background-color: rgba(239, 68, 68, 0.9); /* Красный цвет */
            color: white;
            border: none;
            border-radius: 50%;
            font-size: 16px;
            line-height: 1;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10;
            transition: background-color 0.2s;
            padding-bottom: 3px;
            }
        }

        /* active:cursor-grabbing */
        .imageCard:active {
        cursor: grabbing;
        }

        /* hover:scale-105 */
        .imageCard:hover {
        transform: scale(1.05);
        }

  @media screen and (max-width: 767px) {
    grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 8px; .imageCard { width: 100%; height: 180px; } .imageCard:hover { transform: none; }
  }
`

export const VideoContainer = styled.div`
    display: flex;
    gap: 10px;

  @media screen and (max-width: 767px) {
    flex-direction: column; min-width: 0;
  }
`

export const NoPhotoList = styled.div`
    margin-top: 16px;
    padding: 16px;
    border: 1px solid #d1d5db;
    border-radius: 12px;
`;

export const NoPhotoCodes = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;

    span {
        padding: 5px 9px;
        border: 1px solid #d1d5db;
        border-radius: 8px;
        background: #f9fafb;
        font-family: monospace;
    }
`;
