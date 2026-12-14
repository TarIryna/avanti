import styled from "@emotion/styled";
import Link from "next/link";
import { buttonColors } from "@/styles/buttonTokens";

export const BannersWrapper = styled.nav`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: clamp(8px, 1.5vw, 20px);

  @media (max-width: 1100px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

export const BannerCard = styled(Link)`
  min-width: 0;
  overflow: hidden;
  color: #252a33;
  background: #fff;
  border: 1px solid #dce0e5;
  border-radius: 14px;

  &:focus-visible {
    outline: 2px solid ${buttonColors.focus};
    outline-offset: 3px;
  }

  @media (hover: hover) {
    &:hover {
      border-color: #a8b2c0;
    }
  }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    transition: border-color 180ms ease;
    img { transition: transform 240ms ease; }
    &:hover img { transform: scale(1.035); }
  }
`;

export const BannerImage = styled.div`
  position: relative;
  aspect-ratio: 4 / 4.5;
  overflow: hidden;
  background: #f4f4f2;

  img { object-fit: cover; }
`;

export const BannerLabel = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-height: 52px;
  padding: 10px clamp(10px, 1.5vw, 20px);
  font-size: clamp(14px, 1.7vw, 22px);
  font-weight: 600;
`;
