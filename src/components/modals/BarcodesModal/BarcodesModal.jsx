import { create, useModal } from "@ebay/nice-modal-react";
import ReactModal from "@/components/modals/ReactModal";
import { Wrapper } from "../styles";
import * as S from "./styles";
import { useEffect, useState } from "react";
import BarcodesItem from "./BarcodesItem";
import Head from "../components/Head/Head";

const BarcodesModal = create(({ id, shop }) => {
  const { remove, visible } = useModal(id);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    setItems([]);
    setError("");
    setLoading(true);

    const getBarcodes = async () => {
      try {
        const query = shop == null ? "" : `?shop=${encodeURIComponent(shop)}`;
        const response = await fetch(`/api/shop/barcodes${query}`, { method: "PATCH", signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error();
        if (!controller.signal.aborted) setItems(Array.isArray(result) ? result : []);
      } catch {
        if (!controller.signal.aborted) setError("Не вдалося підготувати штрихкоди до друку.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    getBarcodes();
    return () => controller.abort();
  }, [shop, visible]);

  const pages = Array.from({ length: Math.ceil(items.length / 91) }, (_, pageIndex) =>
    items.slice(pageIndex * 91, (pageIndex + 1) * 91)
  );

  return (
    <ReactModal id={id} closeOnClickOutside={false}>
      <Wrapper>
        {visible && <S.PrintGlobalStyles containerClass="barcodes-print-root" toolbarClass="barcodes-print-toolbar" />}
        <S.ModalContainer className="barcodes-modal-container">
          <div className="barcodes-print-toolbar print-toolbar">
            <Head close={remove} title="Друк штрихкодів" />
            <S.PrintButton type="button" disabled={loading || !items.length} onClick={() => window.print()}>Друк</S.PrintButton>
          </div>
          <div className="barcodes-print-root print-root">
            {pages.map((page, pageIndex) => (
              <S.Page key={pageIndex}>
                {page.map((item, itemIndex) => (
                  <BarcodesItem item={item} key={`${item.code}-${pageIndex}-${itemIndex}`} />
                ))}
              </S.Page>
            ))}
          </div>
          {(loading || error || !items.length) && (
            <p role="status" style={{ padding: 16 }}>
              {loading ? "Підготовка штрихкодів…" : error || "Немає штрихкодів для друку за сьогодні."}
            </p>
          )}
        </S.ModalContainer>
      </Wrapper>
    </ReactModal>
  );
});

export default BarcodesModal;
