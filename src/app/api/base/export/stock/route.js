import { baseEmails } from "@/data/emails";
import { csvRow } from "@/lib/csv";
import { getSectionAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (await getSectionAccess(baseEmails) !== "allowed") {
    return Response.json({ error: "Немає доступу до експорту." }, { status: 403 });
  }

  const shop = Number(new URL(request.url).searchParams.get("shop"));
  if (!Number.isSafeInteger(shop) || shop < 1) {
    return Response.json({ error: "Вкажіть коректний номер магазину." }, { status: 400 });
  }

  try {
    await connectToDB();
    const shopMatch = { "total.shop": { $in: [shop, String(shop)] } };
    const rows = await Product.aggregate([
      { $match: shopMatch },
      { $unwind: "$total" },
      { $match: shopMatch },
      { $group: {
        _id: "$code",
        q: { $sum: { $convert: { input: "$total.q", to: "double", onError: 0, onNull: 0 } } },
      } },
      { $sort: { _id: 1 } },
    ]);

    const separator = ";";
    const csv = "\uFEFF" + csvRow(["code", "q"], separator)
      + rows.map(({ _id, q }) => csvRow([_id, q], separator)).join("");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="stock-shop-${shop}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Shop stock export failed:", error);
    return Response.json({ error: "Не вдалося експортувати залишки." }, { status: 500 });
  }
}
