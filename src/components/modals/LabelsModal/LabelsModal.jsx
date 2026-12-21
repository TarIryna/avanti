import { create, useModal } from "@ebay/nice-modal-react";
import ReactModal from "@/components/modals/ReactModal";
import { Wrapper } from "../styles";
import * as S from "./styles";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import LabelItem from "./LabelItem";
import { getLabelStock } from "@/helpers/labelSizes";
import Head from "../components/Head/Head";

const LabelsModal = create(({ id, shop, queueShop }) => {
  const { remove, visible } = useModal(id);
  const [labels, setLabels] = useState([]);
  const [isClearing, setIsClearing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [printShop, setPrintShop] = useState(null);
  const [pendingPrint, setPendingPrint] = useState(null);
  const currentShop = shop == null ? 0 : Number(shop);
  const selectedShop = queueShop == null ? null : Number(queueShop);
  const [baseShop, setBaseShop] = useState(1);
  const sizeShop = currentShop || baseShop;

  useEffect(() => {
    const getLabels = async () => {
      try {
        const requestedShop = selectedShop ?? currentShop;
        const exactQuery = selectedShop === null ? "" : "&exact=1";
        const response = await fetch(
          `/api/shop/labels?shop=${encodeURIComponent(requestedShop)}${exactQuery}`,
        );
        const result = await response.json();
        setLabels(Array.isArray(result) ? result : []);
      } catch (error) {
        console.error("Failed to load labels", error);
      }
    };
    getLabels();
  }, [currentShop, selectedShop, visible, refreshKey]);

  useEffect(() => {
    if (pendingPrint === null) return undefined;
    const timer = window.setTimeout(() => {
      window.print();
      setPendingPrint(null);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [pendingPrint]);

  const deleteLabels = async (
    targetShop = selectedShop ?? currentShop,
    { includeGlobal = false, oldOnly = false } = {},
  ) => {
    const scope =
      includeGlobal && targetShop !== 0
        ? [0, targetShop].join(" + ")
        : String(targetShop);
    const question = oldOnly
      ? "Видалити цінники із базы за попередні дні? Цінники за сьогодні залишаться."
      : `Видалити всі ценники для shop: ${scope}?`;
    if (!window.confirm(question)) return;

    setIsClearing(true);
    try {
      const query = new URLSearchParams({ shop: String(targetShop) });
      if (includeGlobal && targetShop !== 0) query.set("includeGlobal", "1");
      if (oldOnly) query.set("oldOnly", "1");
      const response = await fetch(`/api/shop/labels?${query}`, {
        method: "DELETE",
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(
          result?.error || "Не удалось очистить очередь ценников",
        );
      toast.success(`Удалено ценников: ${result.deletedCount ?? 0}`);
      setRefreshKey((current) => current + 1);
    } catch (error) {
      toast.error(error.message || "Ошибка очистки очереди ценников");
    } finally {
      setIsClearing(false);
    }
  };

  const availableLabels = labels.filter(item => getLabelStock(item, sizeShop) > 0);
  const allGroups = [
    {
      shopId: 0,
      title: "Цінники з бази (shop: 0)",
      items: availableLabels.filter((item) => Number(item.labelShop ?? 0) === 0),
    },
    ...(currentShop === 0
      ? []
      : [
          {
            shopId: currentShop,
            title: `Ценники магазина ${currentShop} (shop: ${currentShop})`,
            items: availableLabels.filter(
              (item) => Number(item.labelShop) === currentShop,
            ),
          },
        ]),
  ];
  const groups =
    selectedShop === null
      ? allGroups
      : allGroups.filter((group) => group.shopId === selectedShop);

  const printGroup = (shopId) => {
    setPrintShop(shopId);
    setPendingPrint((current) => (current ?? 0) + 1);
  };

  return (
    <ReactModal id={id} closeOnClickOutside={false}>
      <Wrapper className="labels-print-wrapper">
        {visible && (
          <S.PrintGlobalStyles
            containerClass="labels-print-root"
            toolbarClass="labels-print-toolbar"
          />
        )}
        <S.ModalContainer className="labels-modal-container">
          <div className="labels-print-toolbar print-toolbar">
            <Head close={remove} title="Друк цінників" />
            <S.ClearButton
              type="button"
              disabled={isClearing}
              onClick={() => deleteLabels()}
            >
              {isClearing
                ? "Очищаем…"
                : `Очистить shop: ${selectedShop ?? currentShop}`}
            </S.ClearButton>
            {currentShop !== 0 && selectedShop !== 0 && (
              <S.ClearButton
                type="button"
                disabled={isClearing}
                onClick={() =>
                  deleteLabels(currentShop, { includeGlobal: true })
                }
              >
                Очистить shop: 0 + {currentShop}
              </S.ClearButton>
            )}
          </div>

          <S.PrintGroups className="labels-print-groups">
            {groups.map((group) => {
              const pages = Array.from(
                { length: Math.ceil(group.items.length / 40) },
                (_, pageIndex) =>
                  group.items.slice(pageIndex * 40, (pageIndex + 1) * 40),
              );
              return (
                <S.PrintGroup key={group.shopId} className="labels-print-group">
                  <S.PrintGroupHeader className="labels-print-group-header">
                    <S.PrintGroupTitle>
                      {group.title} · {group.items.length}
                    </S.PrintGroupTitle>
                    {group.shopId === 0 && (
                      <label>
                        Розміри магазину{" "}
                        {currentShop ? `А${currentShop}` : (
                          <select value={baseShop} onChange={event => setBaseShop(Number(event.target.value))}>
                            <option value={1}>А1</option>
                            <option value={2}>А2</option>
                          </select>
                        )}
                      </label>
                    )}
                    {group.shopId === 0 && (
                      <S.ClearButton
                        type="button"
                        disabled={isClearing}
                        onClick={() => deleteLabels(0, { oldOnly: true })}
                      >
                        Видалити старі
                      </S.ClearButton>
                    )}
                    <S.PrintButton
                      type="button"
                      disabled={!group.items.length}
                      onClick={() => printGroup(group.shopId)}
                    >
                      {group.shopId === 0
                        ? "Друк цінників з бази"
                        : `Друк цінників магазину ${group.shopId}`}
                    </S.PrintButton>
                  </S.PrintGroupHeader>
                  <div
                    className={`labels-print-root print-root${printShop === group.shopId ? " print-selected" : ""}`}
                  >
                    {pages.map((page, pageIndex) => (
                      <S.Page key={pageIndex}>
                        {page.map((item, itemIndex) => (
                          <LabelItem
                            item={item}
                            shop={group.shopId || sizeShop}
                            key={`${item.code}-${group.shopId}-${pageIndex}-${itemIndex}`}
                          />
                        ))}
                      </S.Page>
                    ))}
                  </div>
                </S.PrintGroup>
              );
            })}
          </S.PrintGroups>
          {!groups.some(group => group.items.length) && (
            <p style={{ padding: 16 }}>Немає цінників для друку.</p>
          )}
        </S.ModalContainer>
      </Wrapper>
    </ReactModal>
  );
});

export default LabelsModal;
