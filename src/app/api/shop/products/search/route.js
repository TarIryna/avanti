import { baseEmails, shopEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { publicProductProjection } from "@/lib/productProjection";
import { connectToDB } from "@/utils/database";

export const dynamic = "force-dynamic";

const escapeSearchPattern = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const GET = async (request) => {
  const { searchParams } = new URL(request.url);
  const byModel = searchParams.get("field") === "model";
  const baseModelSearch = byModel && searchParams.get("scope") === "base";
  const duplicateSearch = byModel && searchParams.get("scope") === "duplicates";
  const allowedEmails = duplicateSearch ? [...baseEmails, ...shopEmails] : baseModelSearch ? baseEmails : shopEmails;
  const denial = await denyApiAccess(allowedEmails);
  if (denial) return denial;

  const query = searchParams.get("query")?.trim();
  if (!query) return Response.json({ products: [] });
  const company = Number(searchParams.get("company"));
  const year = Number(searchParams.get("year"));
  if (duplicateSearch && (query.length < 4 || !Number.isSafeInteger(company) || company < 1 || !Number.isSafeInteger(year) || year < 1)) {
    return Response.json({ products: [] });
  }

  try {
    await connectToDB();

    if (duplicateSearch) {
      const products = await Product.find({
        company,
        year,
        model: { $regex: escapeSearchPattern(query), $options: "i" },
      }).select("code vendor model").sort({ code: 1, _id: 1 }).lean();
      return Response.json({ products });
    }

    // Codes and barcodes can contain letters as well as digits.
    if (!byModel) {
      const exact = await Product.findOne({
        $or: [{ code: query }, { barcodes: query }],
      }).select(publicProductProjection).lean();
      if (exact) return Response.json({ products: [exact] });
    }

    const words = query.split(/\s+/).map(escapeSearchPattern);
    const fields = byModel ? ["model"] : ["code", "barcodes", "model", "name"];
    const matchingProducts = Product.find({
      $and: words.map((word) => ({
        $or: fields.map((field) => ({
          [field]: { $regex: word, $options: "i" },
        })),
      })),
    });
    if (!baseModelSearch) matchingProducts.select(publicProductProjection);
    const products = await matchingProducts.sort({ code: 1, _id: 1 }).lean();

    return Response.json({ products });
  } catch (error) {
    console.error("Shop product search failed:", error);
    return Response.json({ error: "Failed to search products" }, { status: 500 });
  }
};
