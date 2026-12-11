"use client";
import Image from "next/image";
import { bannersData } from "./data";
import * as S from "./styles";

const Banners = () => {
  return (
    <S.BannersWrapper aria-label="Категорії товарів">
      {bannersData.map((banner, index) => (
        <S.BannerCard key={banner.link} href={banner.link}>
          <S.BannerImage>
            <Image
              src={banner.image}
              alt=""
              fill
              priority={index === 0}
              sizes="(max-width: 1100px) 50vw, (max-width: 1600px) 25vw, 380px"
            />
          </S.BannerImage>
          <S.BannerLabel>{banner.text}<span aria-hidden="true">→</span></S.BannerLabel>
        </S.BannerCard>
      ))}
    </S.BannersWrapper>
  );
};
export default Banners;
