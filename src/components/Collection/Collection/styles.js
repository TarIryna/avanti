import styled from "@emotion/styled";

export const Message = styled.div`
  display: block;
  text-align: center;
  font-weight: 700;
  font-size: 20px;
`;

export const CollectionHeader = styled.header`
  padding-block: clamp(10px, 2vw, 24px);
  color: #252a33;

  h1 {
    margin: 0;
    font-size: clamp(25px, 3.4vw, 42px);
    line-height: 1.15;
    font-weight: 750;
  }
`;

export const PaginationWrapper = styled.div`
  display: flex;
  justify-content: center;
  padding-block: 12px 20px;
`;
