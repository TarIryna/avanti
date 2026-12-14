import FieldInput, { InputControl } from '@/components/ui/Input/Input';
import UiButton from "@/components/ui/Button/Button";
import styled from "@emotion/styled";
import { statusColors } from "../Profile/Orders/components/styles";

export const Title = styled.h4`
    text-align: center;
    font-size: 20px;
    font-weight: 700;
`

export const StatusFilter = styled.label`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 12px 0;
  font-size: 14px;

  select {
    min-height: 40px;
    padding: 4px 8px;
    border: 1px solid grey;
    border-radius: 10px;
    max-width: 100%;
  }
`

export const CartWrapper = styled.div`
    margin: 20px 0;
    padding: 10px 20px;
    border-bottom: 1px solid grey;
    border-top: 1px solid grey;

  @media screen and (max-width: 767px) {
    padding: 10px 0; min-width: 0;
  }
`

export const Subtitle = styled.div`
    text-align: center;
    font-size: 14px;
    font-weight: 500;
    position: relative;
    width: fit-content;
    margin: 0 auto;
    max-width: calc(100% - 100px);

  @media screen and (max-width: 767px) {
    max-width: 100%; overflow-wrap: anywhere;
  }
`

export const BlockTitle = styled.div`
    font-size: 14px;
    font-weight: 500;
`

export const Payment = styled.div`
    font-size: 14px;
    font-weight: 500;
    border: 1px solid grey;
    padding: 10px;
    border-radius: 10px;
    margin-bottom: 10px;
    width: fit-content;
`

export const Text = styled.div`
    font-size: 14px;
    font-weight: 400;
`
export const ViberLink = styled.a`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    margin-left: 4px;
    vertical-align: middle;
    color: #7360f2;
`
export const Status = styled.div`
    padding: 2px 10px;
    ${({ status }) => status && `background: ${statusColors[status]}`};
    min-width: max-content;
    position: absolute;
    left: calc(100% + 6px);
    top: 50%;
    transform: translate3d(0, -50%, 0);
    display: flex;
    align-items: center;
    border-radius: 10px;

  @media screen and (max-width: 767px) {
    position: static; transform: none; margin-top: 6px; width: fit-content; min-width: 0;
  }
`

export const Form = styled.form`
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 200px;
    padding: 20px 0;

  @media screen and (max-width: 767px) {
    width: 100%;
  }
`

export const Button = styled(UiButton)`
    width: 100%;
    min-height: 44px;
    padding: 4px 8px;
    border-radius: 10px;
`

export const ReceiptButton = styled(Button)`
  width: 200px;

  @media screen and (max-width: 767px) {
    flex: 0 0 100%;
    width: 100%;
  }
`

export const DuplicateOrderForm = styled.form`
  display: grid;
  gap: 12px;

  label { display: grid; gap: 4px; }
  small { color: #68625d; }
  select {
    min-height: 44px;
    padding: 6px 10px;
    border: 1px solid #a4a09d;
    border-radius: 8px;
  }
`;

export const DeliveryText = styled.span`
    font-size: 14px;
`

export const DeliveryData = styled.div`
    display: flex;
    gap: 10px;
    button {
        margin-top: 10px;
    }

  @media screen and (max-width: 767px) {
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 4px;

    &:empty { margin-top: 0; }

    button {
      flex: 1 1 auto;
      width: auto;
      margin-top: 0;
    }
  }
`

export const OrderActions = styled(DeliveryData)`
  @media screen and (max-width: 767px) {
    &[data-four-actions="true"] {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
`

export const Flex = styled.div`
    display: flex;
    gap: 10px;
    margin-top: 10px;

  @media screen and (max-width: 767px) {
    flex-wrap: wrap;
    gap: 4px;
    margin-top: 4px;

    &:empty { margin-top: 0; }
  }
`

export const Input = styled(InputControl)`
        width: 300px;
        border-radius: 16px;
        border: 0.5px solid grey;
        padding: 0 10px;

  @media screen and (max-width: 767px) {
    width: 100%; min-width: 0; min-height: 40px;
  }
`

export const ReceiptRow = styled(Flex)`
  align-items: center;
`

export const ReceiptInput = styled(FieldInput)`
  width: 300px;
  height: 44px;

  @media screen and (max-width: 767px) {
    width: 100%;
  }
`

export const TtnForm = styled(Flex.withComponent("form"))`
  > input {
    flex: 0 1 300px;
    min-width: 0;
  }

  > button {
    flex: 0 0 auto;
    width: auto;
  }

  @media screen and (max-width: 767px) {
    > input {
      flex: 1 1 140px;
      width: auto;
      min-height: 44px;
    }

    > button {
      flex: 1 1 auto;
      width: auto;
    }
  }
`
