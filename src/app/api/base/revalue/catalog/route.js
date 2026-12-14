import { baseEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import Revalue from "@/models/revalue";
import { connectToDB } from "@/utils/database";
import { kyivStartOfDay, parseDate } from "@/utils/kyivDate";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;

  const date = parseDate(new URL(request.url).searchParams.get("date"));
  if (!date) return Response.json({ error: "Вкажіть коректну дату." }, { status: 400 });

  const nextDay = new Date(date);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);

  try {
    await connectToDB();
    const entries = await Revalue.find({
      date: { $gte: kyivStartOfDay(date), $lt: kyivStartOfDay(nextDay) },
    }).select("code firstPrice newPrice firstPriceCorrection").sort({ date: 1, _id: 1 }).lean();

    const latestByCode = new Map(entries.map((entry) => [entry.code, entry]));
    if (!latestByCode.size) return Response.json({ products: [] });

    const products = await Product.find({ code: { $in: [...latestByCode.keys()] } })
      .select("code images small_image sizesGroup sizes_all material season").lean();
    const productsByCode = new Map(products.map((product) => [product.code, product]));

    const items = [...latestByCode.values()].map(({ code, firstPrice, newPrice, firstPriceCorrection }) => {
      const product = productsByCode.get(code);
      return {
        ...product,
        code,
        images: [product?.images?.[0] || product?.small_image || "/default.webp"],
        price: newPrice,
        price2: !firstPriceCorrection && firstPrice > newPrice ? firstPrice : null,
      };
    });

    return Response.json({ products: items }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Revaluation catalog failed:", error);
    return Response.json({ error: "Не вдалося завантажити каталог переоцінки." }, { status: 500 });
  }
}
