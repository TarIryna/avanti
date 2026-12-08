import { media } from "@/styles/mediaBrakepoints";
import { css } from "@emotion/react";
import styled from "@emotion/styled";

export const SalePrice = styled.div`
  color: red;
  font-size: var(--shop-card-text-size, 20px);
  font-weight: 600;
  text-align: center;
`;

export const LastPrice = styled.span`
  text-decoration: line-through;
  color: black;
  font-size: var(--shop-card-text-size, 18px);
  font-weight: 600;
`;

export const CardWrapper = styled.div`
  // min-height: 300px;
  border: 1px solid grey;
  border-radius: 12px;
  display: flex;
  justify-content: center;
  align-items: center;
  flex-direction: column;
  padding: var(--shop-operation-gap, 8px) 0;
  cursor: pointer;
`;

export const Title = styled.h3`
  font-weight: 600;
  font-size: var(--shop-card-text-size, 14px);
  padding: 0 4px;
`;

export const ImageWrapper = styled.div`
  width: var(--shop-card-image-size, 220px);
  height: var(--shop-card-image-size, 220px);
  position: relative;
  img {
    max-width: 100%;
    max-height: 100%;
    object-position: center;
    object-fit: contain;
  }
  ${media.mobile}{
    width: var(--shop-card-image-size, 150px);
    height: var(--shop-card-image-size, 150px);
  }
`;
export const Flex = styled.div`
  display: flex;
  gap: var(--shop-operation-form-padding, 20px);
  align-items: center;
  margin-top: var(--shop-operation-gap, 10px);

  @media screen and (max-width: 767px) {
    flex-wrap: wrap; justify-content: center; gap: var(--shop-operation-gap, 8px);
  }
`

export const DiscountMessage = styled.div`
  border-radius: 50%;
  border: 0.8px solid red;
  color: red;
  font-size: 14px;
  padding: 5px 10px;
  position: absolute;
  right: -120%;
  top: 8%;
  width: max-content;

  @media screen and (max-width: 767px) {
    position: static; width: fit-content; max-width: 100%; margin: 4px auto; font-size: 11px;
  }
`

export const PriceWrapper = styled.div`
  margin-top: var(--shop-operation-gap, 10px);
  position: relative;
   .discount {
    top: 21%;
    right: -40%;
    font-size: 10px;
  }
`;

export const PriceContainer = styled.div`
 display: flex;
 align-items: center;
 justify-content: center;
 position: relative;
 gap: 6px;
`

export const Text = styled.div`
  text-align: center;
  font-size: var(--shop-card-text-size, 16px);
  font-weight: 400;
`

export const StockSummary = styled.div`
  font-size: 12px;
  white-space: nowrap;
`;

export const ListCardWrapper = styled(CardWrapper)`
  --shop-card-text-size: 12px;

  .current-price {
    font-size: var(--shop-card-text-size);
  }
`;

export const WideCardWrapper = styled(CardWrapper)`
  --shop-card-image-size: 140px;
  --shop-size-grid-wrap: wrap;
  --shop-size-grid-mobile-width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  grid-template-areas: "details editor" "price editor";
  gap: 5px 12px;
  width: 100%;
  padding: 8px;
  cursor: default;

  .shop-card-details {
    grid-area: details;
    flex-wrap: wrap;
    margin-top: 0;
    min-width: 0;
  }

  .shop-card-editor {
    grid-area: editor;
    justify-self: start;
    width: fit-content;
    max-width: 100%;
    min-width: 0;
    overflow-x: auto;
  }

  .shop-card-price {
    grid-area: price;
    margin-top: 0;
    text-align: center;
  }

  @media screen and (max-width: 767px) {
    --shop-card-image-size: 110px;
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: "details" "price" "editor";
  }
`;

export const SaleCardWrapper = styled.div`
  // display: flex;
`

export const Price  =styled.div`
    font-size: 24px;
    font-weight: 600;
    ${({red}) => ( red && css`
        color: red;
        text-decoration: line-through;
        `)}
`

export const Info = styled.div``
