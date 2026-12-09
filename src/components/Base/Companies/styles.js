import styled from "@emotion/styled";

export const Title = styled.div`
    font-size: 20px;
    font-weight: 700;
    text-align: center;
    text-decoration: underline;
    margin-bottom: 5px;
`

export const Form = styled.form`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: end;
  gap: 8px;

  @media screen and (max-width: 767px) {
    gap: 4px;
  }
`

export const CompanyActions = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 8px;

  > button, > a {
    min-width: 0;
    min-height: 44px;
  }

  > a {
    display: grid;
    place-items: center;
    text-align: center;
  }

  @media screen and (max-width: 767px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px;

    > button, > a {
      padding-inline: 4px;
      font-size: 12px;
    }
  }
`

export const Grid = styled.div`
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;

  @media screen and (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr); min-width: 0;
  }
`
export const Wrapper = styled.div`
    width: 100%;
    padding: 10px;
    border: 0.5px solid grey;
    border-radius: 14px;
    margin: 20px 0;

  @media screen and (max-width: 767px) {
    min-width: 0; overflow-x: auto;
  }
`
export const Table = styled.table`
    font-size: 12px;
    width: 100%;

    tr {
    cursor: pointer;
    }

    th, td {
    padding: 0 5px;
    text-align: center;
    }
    .cursor {
    cursor: pointer;
    }
`
