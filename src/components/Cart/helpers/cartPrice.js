export function cartPrice(item, quote) {
  const price = Number(quote?.price ?? item.price);
  const originalPrice = Number(quote?.originalPrice ?? item.product?.price2 ?? item.price2 ?? price);
  const discount = Math.max(0, Math.round((originalPrice - price) * 100)) / 100;
  return { price, originalPrice, discount };
}
