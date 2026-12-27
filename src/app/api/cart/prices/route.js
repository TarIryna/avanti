import { priceCart } from "@/lib/cartPricing";
import { connectToDB } from "@/utils/database";

export async function POST(request) {
  const { items, phone } = await request.json();
  await connectToDB();
  const quote = await priceCart(items, phone);
  if (!quote) return new Response("Перевірте телефон і товари", { status: 400 });
  return Response.json(quote.pricedItems.map(({ price, originalPrice }) => ({ price, originalPrice })));
}