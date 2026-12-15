import { InputControl } from '@/components/ui/Input/Input';
import { styles } from "@/data";
import { media } from "@/styles/mediaBrakepoints";
import { css } from "@emotion/react";
import styled from "@emotion/styled";
import { buttonColors } from "@/styles/buttonTokens";

export const SelectContainer = styled.div`
  font-weight: 400;
  font-size: 16px;
  padding: 0px 16px;
  height: var(--shop-operation-field-height, 40px);
  position: relative;
  left: -2px;
  &:focus {
  outline: none;
  box-shadow: none; /* иногда тень добавляется для контура */
  border-color: initial; /* если нужно убрать изменение цвета рамки */
}

  @media screen and (max-width: 767px) {
    min-width: 0; max-width: 100%;
  }
`
export const Input = styled(InputControl)`
  width: 100%;
  display: block;
  height: calc(100% - 2px);
  padding: 0 16px;
  position: absolute;
  top: 50%;
  left: 2px;
  transform: translate3d(0, -50%, 0);
  z-index: 1;
  ${({isOpenList}) => ( isOpenList ? 'border-radius: 16px 16px 0 0;' : 'border-radius: 16px;')}
  border: 1px solid grey;
  /* visibility: ${({ isVisible }) => (isVisible ? "visible" : "hidden")}; */
  &:focus {
    outline: none;
    border-color: ${buttonColors.focus};
    box-shadow: 0 0 0 2px ${buttonColors.focus}26;
  }
    ${media.mobile}{
      ${({isOpenList}) => ( isOpenList ? 'border-radius: 12px 12px 0 0;' : 'border-radius: 12px;')}
    }
`;

export const Label = styled.div`
    position: absolute;
    top: 0;
    left: 18px;
    font-size: 8px;
    z-index: 2;

    ${media.mobile}{
      font-size: 7px;
      left: 14px;
    }
`

export const Select = styled.div`
  position: absolute;
  z-index: 1;
`

export const OptionsList = styled.div`
 position: absolute;
 z-index: 3;
 top: calc(-100% + 77px);
 left: 2px;
 background: white;
 border-radius: 0 0 16px 16px;
 width: 100%;
 border: 0.5px solid grey;
 padding: 10px 0;
 max-height: 250px;
 overflow-y: auto;
 box-shadow: 0 8px 20px #17233b14;

 @media (prefers-reduced-motion: no-preference) {
   animation: options-appear 140ms ease-out;
 }

 @keyframes options-appear {
   from { opacity: 0; }
   to { opacity: 1; }
 }
`

export const Option = styled.div`
  &[data-active] {
    background-color: #dbeafe;
    color: #172554;
    box-shadow: inset 3px 0 #2563eb;
  }
  padding: 0 20px;
  cursor: pointer;
  display: flex;
  gap: 5px;

  @media (hover: hover) {
    &:hover { background-color: ${buttonColors.softHover}; }
  }

  @media (prefers-reduced-motion: no-preference) {
    transition: background-color 140ms ease;
  }
`

export const NoOptions = styled.div`
padding: 0 20px;`

export const SelectButton = styled.button`
  position: absolute;
  z-index: 2;
  display: flex;
  width: 100%;
  height: calc(100% - 2px);
   padding: 4px 16px 0;
  top: 50%;
  left: 2px;
  transform: translate3d(0, -50%, 0);
  z-index: 1;
   ${({isOpenList}) => ( isOpenList ? 'border-radius: 16px 16px 0 0;' : 'border-radius: 16px;')}
  border: 1px solid ${buttonColors.neutralHover};
  color: ${buttonColors.graphite};
  background-color: ${buttonColors.neutral};

  &:focus-visible {
    outline: 2px solid ${buttonColors.focus};
    outline-offset: 1px;
  }

  ${media.mobile}{
    padding: 7px;
      > div {
    font-size: 12px;
    line-height: 0.8;
    height: 100%;
    margin: auto;
    display: flex;
    align-items: center;
  }
}

  @media screen and (max-width: 767px) {
    > div { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  }
`

export const CheckIcon = styled.div``

export const SelectWrapper = styled.div``

export const TagsContainer = styled.div`
   position: absolute;
   top: 50%;
   left: 2px;
   transform: translate3d(0, -50%, 0);
   z-index: 2;
   display: flex;
   gap: 5px;
   padding: 0 16px;
`

export const Tag = styled.div`
  display: flex;
  gap: 5px;
`

export const RemoveTagBtn = styled.div`
  cursor: pointer;
`

export const Selected = styled.div`
  font-size: 12px;
  padding: 0 2px;
`

export const Reset = styled.div`
  position: absolute;
  right: 5px;
  top: 50%;
  transform: translate3d(0, -50%, 0);
  background: white;
  border-radius: 50%;
  cursor: pointer;
  z-index: 2;
  width: 20px !important;
  img {
    cursor: pointer;
  }
`;
