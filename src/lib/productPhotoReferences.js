import { getManagedProductImageId } from "@/lib/productImageUpload";
import Product from "@/models/product";

const escapePattern = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const imageIds = (product) => new Set(
  [...(product.images ?? []), product.small_image].map(getManagedProductImageId).filter(Boolean)
);

export async function isPhotoReferenced(publicId, excludeProductId) {
  const encodedId = publicId.split("/").map(encodeURIComponent).join("/");
  const pattern = new RegExp(`(?:/)(?:${escapePattern(publicId)}|${escapePattern(encodedId)})\\.[a-z0-9]+(?:[?#]|$)`, "i");
  const productsWithPhoto = await Product.find({
    ...(excludeProductId ? { _id: { $ne: excludeProductId } } : {}),
    $or: [{ images: pattern }, { small_image: pattern }],
  }).select("images small_image").lean();
  return productsWithPhoto.some((entry) => imageIds(entry).has(publicId));
}
