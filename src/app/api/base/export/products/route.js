import { baseEmails } from "@/data/emails";
import { csvRow } from "@/lib/csv";
import { getSectionAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";
import { kyivStartOfDay, kyivRange, parseDate } from "@/utils/kyivDate";

export const dynamic = "force-dynamic";

const photoColumns = Array.from({ length: 8 }, (_, index) => `фото${index + 1}`);
const columns = [
  "_id", "code", "name", "createdAt", "updatedAt", "type", "gender", "view", "season",
  "year", "vendor", "company", "model", "color", "country", "style", "description",
  "price", "price2", "priceOrder", "quantity", "totalCount", "totalGot", "total",
  "sizes", "sizes_all", "sizesGroup", "size_type", "heel", "material", "material_top",
  "material_inside", "barcodes", ...photoColumns, "small_image", "video", "facebook",
  "rozetka_id", "pop", "res",
];

function productCsvValue(value) {
  if (value instanceof Date) return value.toISOString();
  if (value != null && typeof value === "object") {
    return typeof value.toHexString === "function" ? value.toHexString() : JSON.stringify(value);
  }
  return value;
}

export async function GET(request) {
  if (await getSectionAccess(baseEmails) !== "allowed") {
    return Response.json({ error: "Немає доступу до експорту." }, { status: 403 });
  }

  const from = new URL(request.url).searchParams.get("from");
  const date = parseDate(from);
  const to = new URL(request.url).searchParams.get("to");
  const period = to === null ? null : kyivRange(from, to);
  if (to !== null && !period) return Response.json({ error: "Невірний період." }, { status: 400 });
  if (!date) {
    return Response.json({ error: "Вкажіть коректну дату початку." }, { status: 400 });
  }

  try {
    await connectToDB();
    const products = await Product.find({
      createdAt: period ?? { $gte: kyivStartOfDay(date), $lte: new Date() },
    }).sort({ createdAt: 1, _id: 1 }).lean();

    const separator = ";";
    const csv = "\uFEFF" + csvRow(columns, separator) + products.map((product) => {
      const images = Array.isArray(product.images) ? product.images : [];
      const photos = Object.fromEntries(photoColumns.map((key, index) => [key, images[index]]));
      const row = { ...product, ...photos };
      return csvRow(columns.map((column) => productCsvValue(row[column])), separator);
    }).join("");

    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="products-from-${from}${to ? `-to-${to}` : ""}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("New product export failed:", error);
    return Response.json({ error: "Не вдалося експортувати нові товари." }, { status: 500 });
  }
}
