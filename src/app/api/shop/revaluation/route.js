import { shopEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import Revalue from "@/models/revalue";
import Label from "@/models/label"
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

class ProductNotFound extends Error {}

export const POST = async (request) => {
  const denial = await denyApiAccess(shopEmails);
  if (denial) return denial;

  try {
    const data = await request.json();
    const firstPrice = Number(data.firstPrice);
    const secondPrice = data.secondPrice == null || data.secondPrice === ""
      ? null
      : Number(data.secondPrice);

    if (!data.code || !Number.isFinite(firstPrice) || firstPrice <= 0 ||
      (secondPrice !== null && (!Number.isFinite(secondPrice) || secondPrice <= 0 || secondPrice >= firstPrice))) {
      return new Response(JSON.stringify({ error: "Invalid prices or product code" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const db = await connectToDB();

    await db.connection.transaction(async (session) => {
      const product = await Product.findOne({
        $or: [{ code: data.code }, { barcodes: { $in: [data.code] } }],
      }).session(session);
      if (!product) throw new ProductNotFound();

      const newPrice = secondPrice ?? firstPrice;
      product.price = newPrice;
      product.price2 = secondPrice !== null ? firstPrice : undefined;
      await product.save({ session });

      await Revalue.create([{ code: product.code, firstPrice, newPrice }], { session });
      const labelShop = [1, 2].includes(Number(data.shop)) ? Number(data.shop) : 0;
      await Label.create([{ code: product.code, shop: labelShop }], { session });
    });

    return new Response(JSON.stringify('success'), { status: 201 });

  } catch (error) {
    if (error instanceof ProductNotFound) {
      return Response.json({ error: "Product not found" }, { status: 404 });
    }
    console.error("POST /api/operation error:", error);
    return new Response("Failed to create operations", { status: 500 });
  }
};
