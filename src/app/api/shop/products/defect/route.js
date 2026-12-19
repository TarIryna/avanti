import { shopsData } from "@/components/Shop/data";
import { shopEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";
import { applyDefectStockChange } from "@/utils/defectStock";

export async function PATCH(request) {
  const denial = await denyApiAccess(shopEmails);
  if (denial) return denial;

  const { id, shop, index, size, q, isDefect, delta } =
    (await request.json().catch(() => null)) ?? {};
  const count = isDefect ?? 0;
  if (
    typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id) ||
    !shopsData.some(item => item.isShop && String(item.id) === shop) ||
    !Number.isSafeInteger(index) || index < 0 ||
    !["number", "string"].includes(typeof size) ||
    !Number.isSafeInteger(q) || !Number.isSafeInteger(count) || count < 0 ||
    ![1, -1].includes(delta) || count + delta < 0 || count + delta > q
  ) {
    return Response.json({ error: "Некоректні дані про брак." }, { status: 400 });
  }

  try {
    await connectToDB();
    const path = `sizes_all.${shop}.${index}`;
    const product = await Product.findById(id).select("sizes").lean();
    if (!product) return Response.json({ error: "Товар не знайдено." }, { status: 404 });

    const sizes = product.sizes ?? [];
    const nextSizes = applyDefectStockChange(
      sizes,
      { [shop]: [{ size, isDefect: count }] },
      { [shop]: [{ size, isDefect: count + delta }] },
    );
    const filter = {
      _id: id,
      [`${path}.size`]: size,
      [`${path}.q`]: q,
      [`${path}.isDefect`]: isDefect ?? null,
    };
    const update = { $set: { [`${path}.isDefect`]: count + delta } };
    // Guard both stock entries while leaving unrelated sizes untouched.
    const onlineIndex = sizes.findIndex(row => String(row.size) === String(size));
    if (onlineIndex >= 0) {
      const onlinePath = `sizes.${onlineIndex}`;
      filter[`${onlinePath}.size`] = String(size);
      filter[`${onlinePath}.q`] = sizes[onlineIndex].q ?? null;
      update.$set[`${onlinePath}.q`] = nextSizes[onlineIndex].q;
    } else {
      filter["sizes.size"] = { $ne: String(size) };
      if (nextSizes.length > sizes.length) update.$push = { sizes: nextSizes[sizes.length] };
    }
    const result = await Product.findOneAndUpdate(filter, update, { new: true }).select("sizes").lean();
    if (!result) {
      return Response.json({ error: "Залишки змінилися. Знайдіть товар ще раз." }, { status: 409 });
    }
    return Response.json({ isDefect: count + delta, sizes: result.sizes ?? [] });
  } catch (error) {
    console.error("Shop defect update failed", error);
    return Response.json({ error: "Не вдалося зберегти брак." }, { status: 500 });
  }
}
