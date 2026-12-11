import styled from "@emotion/styled";

export const Container = styled.div`
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    min-width: 0;
    border-radius: 16px;
    border: 1px solid #dcdfe4;
    background: #fff;
    box-shadow: 0 2px 8px #17233b08;

    @media screen and (max-width: 480px) {
      grid-template-columns: minmax(0, 1fr);
    }
`;

export const Details = styled.div`
  display: flex;
  gap: 10px;
  align-items: center;
  min-width: 0;
  @media screen and (max-width: 767px) {
    align-items: flex-start;
    padding: 8px;
  }
`;

export const ImageWrapper = styled.div`
  width: clamp(64px, 45%, 100px);
  height: 100px;
  flex-shrink: 0;
  position: relative;
  img {
    max-width: 100%;
    max-height: 100%;
    object-position: center;
    object-fit: contain;
  }

  @media screen and (max-width: 767px) {
    width: 70px; height: 80px; flex: 0 0 70px;
  }
`;

export const Info = styled.div`
    font-size: 10px;
    min-width: 0;
    overflow-wrap: anywhere;

  @media screen and (max-width: 767px) {
    min-width: 0; padding: 0; overflow-wrap: anywhere;
  }
`

export const Text = styled.div`
    font-weight: 400;
`

export const Price = styled.div`
    font-weight: 500;
    font-size: 14px;
`

export const NewPrice = styled(Price)`
    color: red;
`

export const Stock = styled.div`
  display: grid;
  align-content: center;
  gap: 6px;
  padding: 8px 10px;
  border-inline-start: 1px solid #e5e5e5;

  @media screen and (max-width: 480px) {
    border-inline-start: 0;
    border-top: 1px solid #e5e5e5;
  }
`;

export const ShopStock = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
`;

export const StockTitle = styled.span`
  font-size: 12px;
  font-weight: 600;
`;

export const SizeList = styled.dl`
  display: flex;
  flex-wrap: wrap;
  gap: 3px;
  margin: 0;
`;

export const SizeStock = styled.div`
  min-width: 24px;
  padding: 2px 4px;
  border: 1px solid #e5e5e5;
  background-color: #f5f6f8;
  border-radius: 4px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  line-height: 1.25;

  dd {
    margin: 0;
    font-weight: 600;
  }
`;
