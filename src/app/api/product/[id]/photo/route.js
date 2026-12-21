import { baseEmails } from "@/data/emails";
import { deleteUploadedProductImage, getManagedProductImageId } from "@/lib/productImageUpload";
import { isPhotoReferenced } from "@/lib/productPhotoReferences";
import { denyApiAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

export async function DELETE(request, { params }) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;
  const image = new URL(request.url).searchParams.get("image");
  if (typeof image !== "string" || !image) {
    return Response.json({ error: "Оберіть фото." }, { status: 400 });
  }

  await connectToDB();
  const product = await Product.findOne({ code: params.id }).select("images small_image").lean();
  if (!product) return Response.json({ error: "Товар не знайдено." }, { status: 404 });
  const current = product.images ?? [];
  if (!current.includes(image) && product.small_image !== image) {
    return Response.json({ error: "Фото вже змінили. Оновіть товар." }, { status: 409 });
  }

  const publicId = getManagedProductImageId(image);
  const images = current.filter(url => url !== image);
  const changes = { images };
  if (publicId) {
    const first = images.find(Boolean) ?? "";
    changes.small_image = getManagedProductImageId(first)
      ? first.replace("/upload/", "/upload/c_scale,q_30,w_400/")
      : first;
  } else if ((current.find(Boolean) ?? product.small_image) === image) {
    changes.small_image = "";
  }
  const small_image = changes.small_image ?? product.small_image;
  const result = await Product.updateOne(
    { _id: product._id, images: product.images ?? null, small_image: product.small_image ?? null },
    { $set: changes }
  );
  if (!result.matchedCount) {
    return Response.json({ error: "Фото змінилися. Оновіть товар." }, { status: 409 });
  }

  if (publicId) {
    try {
      if (!await isPhotoReferenced(publicId)) {
        const deletion = await deleteUploadedProductImage(publicId);
        if (!["ok", "not found"].includes(deletion.result)) throw new Error("Cloudinary deletion failed");
      }
    } catch (error) {
      console.error(error);
      return Response.json({ images, small_image, warning: "Фото прибрано з картки, але не вдалося видалити файл з Cloudinary." });
    }
  }
  return Response.json({ images, small_image });
}
