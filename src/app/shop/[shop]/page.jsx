import OnlineShop from "@/components/Shop/OnlineShop/OnlineShop";
import ShopMenuPage from "@/components/Shop/ShopMenuPage";
import { shopsData } from "@/components/Shop/data";

export default function Shop({ params }) {
  const shop = shopsData.find(({ id }) => String(id) === params.shop);
  if (shop?.isShop === false && shop.source) {
    return <OnlineShop key={shop.source} source={shop.source} name={shop.adress} />;
  }
  return <ShopMenuPage />;
}
