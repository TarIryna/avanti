import OnlineShop from "@/components/Shop/OnlineShop/OnlineShop";
import OnlineOrderQueue from "@/components/Shop/OnlineShop/OnlineOrderQueue";
import FiscalizationPreview from "@/components/Shop/OnlineShop/FiscalizationPreview";
import ShopMenuPage from "@/components/Shop/ShopMenuPage";
import { shopsData } from "@/components/Shop/data";

export default function Shop({ params, searchParams }) {
  const shop = shopsData.find(({ id }) => String(id) === params.shop);
  if (shop?.source === "avanti") {
    return searchParams?.tab === "fiscalization" ? <FiscalizationPreview /> : <OnlineOrderQueue />;
  }
  if (shop?.isShop === false && shop.source) {
    return <OnlineShop key={shop.source} source={shop.source} name={shop.adress} />;
  }
  return <ShopMenuPage />;
}
