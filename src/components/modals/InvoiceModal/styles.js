
import { media } from "@/styles/mediaBrakepoints";
import styled from "@emotion/styled";

export const ContainerModal = styled.div`
  display: grid;
  grid-template-rows: 56px calc(100vh - 86px);
  width: calc(100vw - 30px);
  height: calc(100vh - 30px);
  background: rgb(229, 229, 229);
  border-radius: 16px;
  ${media.mobile} {
    height: 100dvh;
    width: 100vw;
    min-height: auto;
    border-radius: 0;
    overflow: hidden;
    overflow-y: auto;
  }

  @media screen and (max-width: 767px) {
    height: 100dvh; grid-template-rows: auto minmax(0, 1fr);
  }
`;


export const InvoiceTotal = styled.output`
  grid-column: -2 / -1;
  justify-self: end;
  font-size: 20px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`;

export const Form = styled.form`
  width: 100%;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;

  div {
    width: 100%;
  }

  @media screen and (max-width: 767px) {
    grid-template-columns: minmax(0, 1fr); min-width: 0;
  }
`;

export const Flex = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
.invoice {
  width: 100px;
  // margin-top: 36px;
  background: white;
  border-radius: 14px;
}

  @media screen and (max-width: 767px) {
    flex-wrap: wrap; min-width: 0; .invoice { margin-top: 8px; }
  }
`


export const Container = styled.div`
  display: flex;
  flex-direction: column;
  width: calc(100vw - 600px);
  height: calc(100vh - 600px);
  background: rgb(229, 229, 229);
  border-radius: 16px;
  overflow-y: auto;
  ${media.mobile} {
    height: 100dvh;
    width: 100vw;
    min-height: auto;
    border-radius: 0;
    overflow: hidden;
    overflow-y: auto;
  }
`;

export const Wrapper = styled.div`
  font-size: 14px;
  width: 100%;
  .invoice-select {
    width: 30%;
  }


  @media screen and (max-width: 767px) {
    .invoice-select { width: 100%; }
  }
`

export const Text = styled.div`
  height: 33px;
  background: white;
  padding: 5px;
  width: max-content;
  border-radius: 14px;
  margin-bottom: 5px;
  width: 550px;
  max-width: 100%;
  height: auto;
  min-height: 33px;
  overflow-wrap: anywhere;

  @media screen and (max-width: 767px) {
    width: 100%; height: auto; min-height: 33px; overflow-wrap: anywhere;
  }
`

export const ImageCard = styled.div`
  width: 100px;
  height: 100px;
  display: flex;
  justify-content: center;
  align-items: center;
  position: relative;

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    object-position: center;
    transform: translate3d(0, 0, 0);
  }
`;

export const SizesWrapper = styled.div`
  display: flex;
  flex-direction: column;
  position: relative;
`;

export const SizesContainer = styled.div`
  display: flex;
  justify-content: center;
  // margin-top: 10px;
  gap: 6px;

  @media screen and (max-width: 767px) {
    justify-content: flex-start; overflow-x: auto; max-width: 100%; > * { flex-shrink: 0; }
  }
`;

export const SizesBlock = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  min-width: 40px;
  padding: 0 5px;
  text-align: center;
  transition: 0.1s linear;
  font-weight: 400;

`;

export const SizesButton = styled.button`
  border-radius: 8px;
  border: 0.5px grey solid;
  padding: 2px 10px;
  margin: 10px auto 0;
  width: 220px;
  background: rgb(33, 32, 32);
  color: white;
`;

export const Block = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  div {
    width: 40px;
  }

  input {
    padding: 4px;
    text-align: center;
  }
`

export const Quantity = styled.div`
  border-radius: 16px;
  border: 0.5px solid grey;
  background: white;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 16px;
  font-weight: 600;
  height: 44px;
  width: 44px;
  // margin-top: 36px;
`

export const Button = styled.button`
  border-radius: 16px;
  border: 0.5px solid grey;
  background: white;
  display: flex;
  justify-content: center;
  align-items: center;
  font-size: 16px;
  font-weight: 600;
  height: 44px;
  width: max-width;
  padding: 0 12px;
  // margin-top: 36px;
`

export const ListWrapper = styled.div`
  overflow-x: auto;
`

export const InvoiceTable = styled.table`
  width: 100%;
  min-width: 360px;
  border-collapse: collapse;
  font-size: 14px;

  th, td {
    padding: 4px 6px;
    border-bottom: 1px solid #ddd;
    text-align: left;
    vertical-align: middle;
  }
  .numeric {
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }
  .price_input {
    width: 88px;
    margin-left: auto;
  }
`

export const ItemDescription = styled.button`
  display: flex;
  align-items: center;
  gap: 8px;
  border: 0;
  padding: 0;
  background: transparent;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
  overflow-wrap: anywhere;
`;

export const ItemAction = styled(Button)`
  margin-top: 0;
  height: 32px;
  padding: 0 6px;
`;

export const ItemImageCard = styled(ImageCard)`
  width: 40px;
  height: 40px;
  flex-shrink: 0;
`

export const Rate = styled.div`
  font-size: 16px;
  font-weight: 600;
  display: flex;
  gap: 10px;
  margin-bottom: 10px;
`

export const Content = styled.div`
  max-height: 100%;
  overflow-y: auto;
  padding: 16px;

  @media screen and (max-width: 767px) {
    min-width: 0; min-height: 0; padding: 12px;
  }
`
