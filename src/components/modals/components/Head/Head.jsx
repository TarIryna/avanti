import * as S from "./styles";
import Image from "next/image";
import CloseIcon from "@/assets/icons/close.svg";

const Head = ({ close, title, isSmall }) => {
  return (
    <S.TitleWrapper>
      {title && <S.Title isSmall={isSmall}>{title}</S.Title>}
      <S.Icon variant="ghost" size="xs" iconOnly aria-label="Закрити" onClick={close}>
        <Image src={CloseIcon} alt="" width={20} height={20} />
      </S.Icon>
    </S.TitleWrapper>
  );
};

export default Head;
