import { shopsData } from "@/components/Shop/data";
import styles from "./shop-layout.module.css";

export default function StoreLayout({ children, params }) {
  const shop = shopsData.find(({ id, isShop }) => isShop && String(id) === params.shop);

  return (
    <>
      {shop && <span className={styles.shopBadge} title={shop.name}>{shop.short}</span>}
      {children}
    </>
  );
}
