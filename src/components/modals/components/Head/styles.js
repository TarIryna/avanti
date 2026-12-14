import styled from "@emotion/styled";
import Button from "@/components/ui/Button/Button";

export const Title = styled.h2`
  font-size: ${({isSmall}) => (isSmall ? '16px' : '24px')};
  color: black;
  font-weight: 800;
  text-align: center;

  @media screen and (max-width: 767px) {
    font-size: 20px; padding: 0 54px; overflow-wrap: anywhere;
  }
`;

export const TitleWrapper = styled.div`
  padding: 10px 0;
  position: relative;
  width: 100%;
  z-index: 2;
  min-height: 44px;
`;

export const Icon = styled(Button)`
  position: absolute;
  right: 10px;
  top: 50%;
  translate: 0 -50%;
`;
