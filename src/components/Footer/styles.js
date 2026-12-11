import { media } from "@/styles/mediaBrakepoints";
import styled from "@emotion/styled";
import Link from "next/link";

export const Footer = styled.footer`
  background: black;
  color: white;
  width: 100%;
  min-height: 40px;
  display: flex;
  gap: 80px;

  ${media.mobile} {
    flex-direction: column;
    gap: 12px;
    padding-block: 16px;
  }
`;

export const ContactsWrapper = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 200px);
  grid-template-rows: repeat(2, 24px);
  gap: 10px;
  padding: 20px 0;
  ${media.tablet}{
    grid-template-columns: repeat(3, 150px);
  }
  ${media.tabletSm} {
    grid-template-columns: repeat(2, 200px);
    grid-template-rows: repeat(3, 24px);
  }
  ${media.mobile} {
    padding: 0;
    width: 100%;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: none;
    gap: 12px;
  }
`;
export const ContactItem = styled(Link)`
  color: white;
  font-weight: 500;
  font-size: 14px;
  height: 20px;

  ${media.mobile} {
    height: auto;
    line-height: 1.4;
  }
`;

export const InfoText = styled.p`
 ${({underlined}) => (underlined && 't')}
  font-weight: 400;
  font-size: 12px;
`

export const InfoBlock = styled.div`
  padding: 5px 0;
`
