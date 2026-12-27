import Client from "@/models/client";
import Product from "@/models/product";
import { salePrice } from "@/utils/salePrice";

export async function priceCart(items, phone) {
  if (!Array.isArray(items) || !items.length) return null;
  const ids = items.map(item => typeof item?.product === "string" ? item.product : item?.product?._id);
  if (ids.some(id => typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id))) return null;

  const digits = String(phone ?? "").replace(/\D/g, "").replace(/^38(?=0\d{9}$)/, "");
  if (!/^0\d{9}$/.test(digits)) return null;
  const dashed = digits.replace(/^(...)(...)(..)(..)$/, "$1-$2-$3-$4");
  const variants = ["", "38", "+38"].flatMap(prefix => [prefix + digits, prefix + dashed]);
  const [client, products] = await Promise.all([
    Client.findOne({ phone: { $in: variants } }).select("discount").lean(),
    Product.find({ _id: { $in: ids } }).select("price price2 code small_image images").lean(),
  ]);
  const catalog = new Map(products.map(product => [String(product._id), product]));
  const pricedItems = [];
  let totalInKopiykas = 0;
  for (const [index, item] of items.entries()) {
    const product = catalog.get(ids[index].toLowerCase());
    const quantity = item.quantity ?? 1;
    if (!product || !Number.isSafeInteger(quantity) || quantity < 1) return null;
    const cents = Math.round(salePrice(product, client) * 100);
    totalInKopiykas += cents * quantity;
    if (cents <= 0 || !Number.isSafeInteger(totalInKopiykas)) return null;
    pricedItems.push({
      product: ids[index],
      price: cents / 100,
      originalPrice: product.price2 > product.price ? product.price2 : product.price,
      quantity,
      size: item.size,
      code: product.code,
      image: product.small_image || product.images?.[0] || "no image",
    });
  }
  return { pricedItems, total: totalInKopiykas / 100 };
}
