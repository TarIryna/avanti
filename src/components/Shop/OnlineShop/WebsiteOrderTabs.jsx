import Link from "next/link";
import styles from "./styles.module.css";

export default function WebsiteOrderTabs({ tab }) {
  return (
    <nav aria-label="Онлайн-замовлення" className={styles.orderTabs}>
      <Link href="/shop/6" aria-current={tab === "queue" ? "page" : undefined}>До обробки</Link>
      <Link href="/shop/6?tab=fiscalization" aria-current={tab === "fiscalization" ? "page" : undefined}>
        Фіскалізація
      </Link>
    </nav>
  );
}
