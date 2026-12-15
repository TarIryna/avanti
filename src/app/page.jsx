import Banners from "@/components/Banners/Banners";
import StaffSectionDialog from "@/components/GeneralProvider/StaffSectionDialog";
import styles from "./home.module.css";

// --- SEO для страницы ---
export async function generateMetadata() {
  const title = `Аванті — магазин взуття і сумок в Ужгороді | Avanti Shoes`;
  const description = `Аванті - магазин в місті Ужгород - взуття для жінок, чоловіків, дітей, хлопців та дівчат. Стильне молодіжне взуття. Доставка по Україні. Найнижчі ціни. Взуття по хороших цінах`;

  return {
    title,
    description,
    alternates: {
      canonical: `https://avanti-shoes.com.ua/`,
    },
  };
}

const Home = () => (
  <section className={styles.homePage}>
    <StaffSectionDialog />
    <div className={styles.home}>
      <header className={styles.intro}>
        <h1>Взуття та аксесуари Avanti</h1>
        <p>Магазин в Ужгороді з доставкою по Україні</p>
      </header>
      <Banners />
    </div>
  </section>
);

export default Home;
