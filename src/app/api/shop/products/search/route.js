import { shopEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { publicProductProjection } from "@/lib/productProjection";
import { connectToDB } from "@/utils/database";

export const dynamic = "force-dynamic";

export const GET = async (request) => {
  const denial = await denyApiAccess(shopEmails);
  if (denial) return denial;

  const { searchParams } = new URL(request.url);
  const query = searchParams.get("query")?.trim();
  const byModel = searchParams.get("field") === "model";
  if (!query) return Response.json({ products: [] });

  try {
    await connectToDB();

    // Codes and barcodes can contain letters as well as digits.
    if (!byModel) {
      const exact = await Product.findOne({
        $or: [{ code: query }, { barcodes: query }],
      }).select(publicProductProjection).lean();
      if (exact) return Response.json({ products: [exact] });
    }

    const words = query.split(/\s+/).map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const fields = byModel ? ["model"] : ["code", "barcodes", "model", "name"];
    const products = await Product.find({
      $and: words.map((word) => ({
        $or: fields.map((field) => ({
          [field]: { $regex: word, $options: "i" },
        })),
      })),
    }).select(publicProductProjection).sort({ code: 1, _id: 1 }).lean();

    return Response.json({ products });
  } catch (error) {
    console.error("Shop product search failed:", error);
    return Response.json({ error: "Failed to search products" }, { status: 500 });
  }
};
