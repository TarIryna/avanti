import { SelectControl } from '@/components/ui/Select/Select';
import { InputControl } from '@/components/ui/Input/Input';
import { media } from "@/styles/mediaBrakepoints";
import styled from "@emotion/styled";

export const SearchInput = styled(InputControl)`
  display: block;
  border-radius: 10px;
  border-width: 1px;
  border-color: rgb(229 231 235);
  background-color: rgb(255 255 255);
  padding: 5px 33px 5px 10px;
  font-family: Satoshi, sans-serif;
  font-size: 16px;
  font-weight: 500;
  margin-left: auto;
  width: 300px;
  @media screen and (max-width: 1024px) {
    height: 40px;
  }
  ${media.tabletMd} {
    height: 30px;
    padding: 5px 20px 5px 10px;
    width: calc(100vw - 250px);
    text-overflow: ellipsis;
  }

  @media screen and (max-width: 767px) {
    width: 100%; min-width: 0;
  }
`;

export const TabsWrapper = styled.div`
  display: flex;
  justify-content: center;

  @media screen and (max-width: 767px) {
    max-width: 100%; overflow-x: auto; justify-content: flex-start;
  }
`;

export const CollectionSearch = styled(SearchInput)`
  margin: 0 auto 20px;
`;

export const FilterWrapper = styled.div`
  width: 100%;
  padding: clamp(10px, 1.5vw, 18px);
  margin-bottom: 16px;
  border: 1px solid #dce0e5;
  border-radius: 16px;
  background: #f7f8fa;

   select {
      background: white;
    }
    select:focus-visible {
      outline: 2px solid #365d96;
      outline-offset: 2px;
    }
    select:focus:not(:focus-visible) {
      outline: none;
    }
    select.filter__select_current {
    font-weight: 700;
    }
`;


export const FilterTitle = styled.h3`
  font-size: 15px;
  font-weight: 650;
  margin-bottom: 10px;
`;

export const FilterGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px 12px;
  @media screen and (max-width: 1024px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }


  @media screen and (max-width: 767px) {
    grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 4px;
  }
`;

export const SearchButton = styled.button`
  position: absolute;
  right: 5px;
  top: 50%;
  transform: translateY(-50%);
  width: 30px;
  height: 30px;
   ${media.tabletMd} {
    width: 16px;
    height: 16px;
  }
`

export const SearchWrapper = styled.div`
  position: relative;
  margin-left: auto;
  
  @media screen and (max-width: 767px) {
    flex: 1; min-width: 0;
  }
`

  export const Select = styled(SelectControl)`
  font-weight: 400;
  ${(isCurrent) => (isCurrent && 'font-weight: 700;')}
  `
