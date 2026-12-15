import styled from "@emotion/styled";

export const Grid = styled.div`
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 4px;
    font-size: 12px;
    border: 1px solid grey;
    border-radius: 12px;
    padding: 10px;
    overflow-wrap: anywhere;

  @media screen and (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr); overflow-wrap: anywhere;
  }
`

export const Stock = styled.div`
  display: grid;
  gap: 8px;
  margin-top: 8px;
  padding: 10px;
  border: 1px solid grey;
  border-radius: 12px;
  font-size: 12px;
`;

export const SizeList = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 4px 0 0;
  padding: 0;
  list-style: none;
`;
