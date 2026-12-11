import styled from "@emotion/styled";
import Link from "next/link";

export const SalePrice = styled.span`
  color: red;
  font-size: 25px;
  font-weight: 600;
  margin-left: 10px;

  @media screen and (max-width: 767px) {
    font-size: 20px;
  }
`;

export const LastPrice = styled.span`
  text-decoration: line-through;
  color: black;
  font-size: 25px;
  font-weight: 600;

  @media screen and (max-width: 767px) {
    font-size: 20px;
  }
`;

export const CardWrapper = styled.div`
  min-height: 450px;
  border: 1px solid #dcdfe4;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 2px 8px #17233b08;
  display: flex;
  justify-content: flex-start;
  align-items: center;
  flex-direction: column;
  padding: 12px 8px;

  @media (hover: hover) {
    &:hover {
      border-color: #b9c2cf;
      box-shadow: 0 6px 18px #17233b14;
    }
  }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    transition: border-color 180ms ease, box-shadow 180ms ease;

  }

  @media screen and (max-width: 767px) {
    min-width: 0; min-height: 0; padding-bottom: 16px;
  }
`;

export const ProductLink = styled(Link)`
  display: grid;
  justify-items: center;
  width: 100%;
  color: inherit;
  text-align: center;
  border-radius: 10px;

  &:focus-visible {
    outline: 2px solid #365d96;
    outline-offset: 2px;
  }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    img { transition: transform 180ms ease; }
    &:hover img { transform: scale(1.025); }
  }
`;

export const Title = styled.h3`
  font-weight: 600;
  font-size: 18px;
  padding: 0 6px;

  @media screen and (max-width: 767px) {
    font-size: 16px; overflow-wrap: anywhere;
  }
`;

export const ImageWrapper = styled.div`
  width: min(100%, 300px);
  aspect-ratio: 1;
  position: relative;
  img {
    max-width: 100%;
    max-height: 100%;
    object-position: center;
    object-fit: contain;
  }

  @media screen and (max-width: 767px) {
    width: 100%; max-width: 300px; height: auto; aspect-ratio: 1;
  }
`;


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
    position: static; width: fit-content; max-width: 100%; margin: 4px auto;
  }
`

export const PriceWrapper = styled.div`
  margin-top: 10px;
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
`
