import { baseEmails } from "@/data/emails";
import { deleteUploadedProductImage, getManagedProductImageId } from "@/lib/productImageUpload";
import { denyApiAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

const escapePattern = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const imageIds = (product) => new Set(
  [...(product.images ?? []), product.small_image].map(getManagedProductImageId).filter(Boolean)
);

export async function DELETE(_request, { params }) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;

  const code = params.id.trim();
  if (!code) return Response.json({ error: "Вкажіть код товару." }, { status: 400 });

  try {
    await connectToDB();
    const product = await Product.findOne({ code }).select("images small_image updatedAt").lean();
    if (!product) return Response.json({ error: "Товар не знайдено." }, { status: 404 });

    let deletedPhotos = 0;
    let sharedPhotos = 0;
    for (const publicId of imageIds(product)) {
      const encodedId = publicId.split("/").map(encodeURIComponent).join("/");
      const pattern = new RegExp(`(?:/)(?:${escapePattern(publicId)}|${escapePattern(encodedId)})\\.[a-z0-9]+(?:[?#]|$)`, "i");
      const productsWithPhoto = await Product.find({
        _id: { $ne: product._id },
        $or: [{ images: pattern }, { small_image: pattern }],
      }).select("images small_image").lean();
      if (productsWithPhoto.some((entry) => imageIds(entry).has(publicId))) {
        sharedPhotos += 1;
        continue;
      }

      try {
        const { result } = await deleteUploadedProductImage(publicId);
        if (result !== "ok" && result !== "not found") throw new Error("Cloudinary rejected deletion");
        if (result === "ok") deletedPhotos += 1;
      } catch {
        return Response.json({ error: "Не вдалося видалити фото з Cloudinary. Товар збережено. Можна повторити видалення." }, { status: 502 });
      }
    }

    const removed = await Product.deleteOne({ _id: product._id, updatedAt: product.updatedAt ?? null });
    if (!removed.deletedCount) {
      return Response.json({ error: "Товар змінився. Оновіть дані перед видаленням." }, { status: 409 });
    }
    return Response.json({ success: true, deletedPhotos, sharedPhotos });
  } catch (error) {
    console.error("Product deletion failed:", error);
    return Response.json({ error: "Не вдалося видалити товар." }, { status: 500 });
  }
}
