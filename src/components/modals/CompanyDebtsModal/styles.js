import styled from "@emotion/styled";
import { Container as ModalContainer, Content as ModalContent } from "../styles";

export const Container = styled(ModalContainer)`
  width: min(740px, calc(100vw - 32px));
  height: auto;
  max-height: calc(100dvh - 32px);
  justify-content: flex-start;
  overflow-x: hidden;
  overflow-y: auto;

  @media screen and (max-width: 767px) {
    width: 100vw;
    max-height: 100dvh;
  }
`;

export const Content = styled(ModalContent)`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  flex-shrink: 0;
`;

export const SeasonFilter = styled.label`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  > select {
    max-width: 100%;
    min-height: 40px;
    padding: 4px 8px;
    border: 1px solid #999;
    border-radius: 8px;
    background: white;
  }
`;

export const TableWrapper = styled.div`
  overflow-x: auto;
`;

export const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  background: white;
  font-size: 14px;

  th, td {
    padding: 8px;
    border-bottom: 1px solid #ddd;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  td { white-space: nowrap; }
  th:first-child { text-align: left; }
  thead, tfoot { background: #f3f3f3; }
  tfoot { font-weight: 700; }
`;
