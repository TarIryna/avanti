import styled from "@emotion/styled";

export const Container = styled.div``;

export const SummarySection = styled.section`
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid #ddd;
  border-radius: 8px;
  font-size: 14px;
  h3 {
    margin-bottom: 4px;
    font-weight: 600;
  }
`;

export const SummaryList = styled.ul`
  display: grid;
  gap: 4px;
  li {
    display: flex;
    justify-content: space-between;
    align-items: start;
    gap: 12px;
  }
  li > :last-child {
    flex-shrink: 0;
  }
`;

export const ExpenseDetail = styled.div`
  margin-top: 1px;
  font-size: 12px;
  color: #555;
  overflow-wrap: anywhere;
`;

export const Text = styled.div`
  font-size: 10px;
`;

export const TitleText = styled.div`
  // font-size: 16px;
  // font-weight: 600;
`;

export const RightBlock = styled.div`
  display: grid;
  grid-template-rows: repeat(3, 1fr);
  gap: 6px;
  font-size: 20px;
  font-weight: 600;

  @media screen and (max-width: 767px) {
    font-size: 16px;
    gap: 4px;
  }
`;

export const ModalContainer = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: white;
`;

export const TitleBlock = styled.div`
  text-align: center;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;

  @media screen and (max-width: 767px) {
    padding: 12px 0;
    flex-wrap: wrap;
    gap: 12px;
    align-items: flex-start;
  }
`;

export const Date = styled.div`
  display: flex;
  align-items: center;
  font-size: 30px;
  font-weight: 600;
  margin-left: 50px;

  @media screen and (max-width: 767px) {
    margin-left: 0;
    font-size: 20px;
  }
`;
export const Operations = styled.div`
  &.photo-report {
    min-width: 0;
    max-width: 100%;
    overflow-x: auto;
    table { min-width: 1000px; }
  }

  @media screen and (max-width: 767px) {
    min-width: 0;
    max-width: 100%;
    overflow-x: auto;
  }
`;

export const Table = styled.table`
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  font-size: 10px;

  th,
  td {
    border: 0;
    padding: 0 1px;
    text-align: center;
  }

  th:not(.day-report-sizes),
  td:not(.day-report-sizes) {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .day-report-sizes {
    font-size: 12px;
  }

  @media screen and (max-width: 767px) {
    min-width: 680px;
  }
`;
export const OperationPhoto = styled.div`
  position: relative;
  width: 150px;
  height: 150px;
  margin: 4px auto;

  img {
    object-fit: contain;
  }
`;

export const Title = styled.div`
  text-align: center;
  font-size: 14px;
  font-weight: 600;
`;

export const PaymentButton = styled.button`
  background: transparent;
  color: #07596d;
  border: 0;
  padding: 5px;
  cursor: pointer;
  white-space: nowrap;
  font: inherit;
  &:hover {
    text-decoration: underline;
  }
`;

export const PaymentForm = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 12px;
  background: #edf6f5;
  input,
  button {
    padding: 8px;
    border: 1px solid #899;
    border-radius: 6px;
  }
  input {
    width: 110px;
    margin-left: 8px;
  }
  button {
    cursor: pointer;
  }
  button[type="submit"] {
    background: #145653;
    color: white;
  }
  button:disabled {
    opacity: 0.5;
  }
  [role="alert"] {
    color: #922;
  }
`;
