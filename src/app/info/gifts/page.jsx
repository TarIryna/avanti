import GiftsCheckout from "./GiftsCheckout";

export const metadata = {
  title: "Подарункові сертифікати AVANTI",
  referrer: "no-referrer",
};

export default function GiftsPage({ searchParams }) {
  const purchase = typeof searchParams?.purchase === "string" ? searchParams.purchase : "";
  return <GiftsCheckout purchase={purchase} />;
}
