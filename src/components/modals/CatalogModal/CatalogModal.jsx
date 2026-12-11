import { create, useModal } from "@ebay/nice-modal-react";
import ReactModal from "react-modal";
import { Wrapper } from "../styles";
import * as S from "./styles";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import LabelItem from "./CatalogItem";

const LabelsModal = create(({ id, items, manualPrint = false }) => {
 const modal = useModal(id);
 const contentRef = useRef(null);
 const [printing, setPrinting] = useState(false);

   useEffect(() => {
    const handleKeyDown = (e) => {
      // Проверяем, что нажата именно клавиша Escape
      if (e.key === "Escape") {
        modal.remove();
      }
    };

    // Слушаем нажатия на уровне всего документа, пока модалка открыта
    if (modal.visible) {
      document.addEventListener("keydown", handleKeyDown);
    }

    // Чистим за собой событие, когда модалка закрывается
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [modal.visible]);

  const printCatalog = async ({ contentEl }) => {
    let images = Array.from(contentEl.querySelectorAll("img"));

    while (contentEl.isConnected) {
      await Promise.allSettled(images.map((image) => image.decode()));
      // Let ImageWrapper render its fallback if an optimized photo failed.
      await new Promise((resolve) => requestAnimationFrame(resolve));

      if (!contentEl.isConnected) return;

      const currentImages = Array.from(contentEl.querySelectorAll("img"));
      if (images.length === currentImages.length && images.every((image, index) => image === currentImages[index])) {
        window.print();
        return;
      }

      images = currentImages;
    }
  };

  const printOnClick = async () => {
    if (!contentRef.current || printing) return;
    setPrinting(true);
    try {
      await printCatalog({ contentEl: contentRef.current });
    } finally {
      setPrinting(false);
    }
  };

  const customModalStyles = {
  overlay: {
    overflowY: 'auto', // Включаем скролл на самом заднем фоне (overlay)
     zIndex: 200,
  },
  content: {
    position: 'relative', // Отменяем абсолютное позиционирование react-modal
    top: 'auto',
    left: 'auto',
    right: 'auto',
    bottom: 'auto',
    width: '100vw',
    maxWidth: '100vw', // Ширина под ваш формат А4 с отступами
    minHeight: 'auto', // Высота прыгает в зависимости от контента
    padding: '20px',
    borderRadius: '8px',
    background: '#fff',
    border: 'none',
  },
};

  return (
    <ReactModal
      isOpen={modal.visible}
      onAfterOpen={manualPrint ? undefined : printCatalog}
      contentRef={(element) => { contentRef.current = element; }}
      // Встроенный метод библиотеки: закрывает по Esc и клику на темный фон
      onRequestClose={() => modal.remove()} 
      style={customModalStyles}
      ariaHideApp={false}
    >
      <Wrapper>
        <S.ModalContainer>
          {manualPrint && (
            <S.PrintActions className="no-print">
              <Button type="button" disabled={printing} onClick={printOnClick}>
                {printing ? "Підготовка…" : "Друк"}
              </Button>
              <Button type="button" onClick={() => modal.remove()}>Закрити</Button>
            </S.PrintActions>
          )}
          <S.List data-revaluation-catalog={manualPrint ? "" : undefined}>
          {items && items.map(item => <LabelItem item={item} key={item._id ?? item.id ?? item.code}/>)}
          </S.List>
        </S.ModalContainer>
      </Wrapper>
    </ReactModal>
  );
});

export default LabelsModal;
