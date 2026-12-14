import { v2 as cloudinary } from "cloudinary";

cloudinary.config({ cloudinary_url: process.env.CLOUDINARY_URL });

export async function uploadProductImage(file, code) {
  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream({ folder: `products/${code}` }, (error, image) => {
      if (error) reject(error);
      else resolve(image);
    }).end(buffer);
  });

  return {
    publicId: result.public_id,
    originalUrl: result.secure_url,
    lowQualityUrl: cloudinary.url(result.public_id, {
      width: 400,
      quality: 30,
      crop: "scale",
      secure: true,
    }),
  };
}

export function deleteUploadedProductImage(publicId) {
  return cloudinary.uploader.destroy(publicId, { invalidate: true });
}

export function getManagedProductImageId(value) {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    const [account, resource, delivery, ...parts] = url.pathname.split("/").slice(1);
    if (url.hostname !== "res.cloudinary.com" || account !== cloudinary.config().cloud_name ||
        resource !== "image" || delivery !== "upload") return null;

    const version = parts.findIndex((part) => /^v\d+$/.test(part));
    if (version !== -1) parts.splice(0, version + 1);
    else {
      while (parts.length > 1 && /^(?:[a-z]{1,3}_[^,]+,)+[a-z]{1,3}_.+$/i.test(parts[0])) parts.shift();
    }

    if (!parts.length || !/\.[a-z0-9]+$/i.test(parts.at(-1))) return null;
    return parts.map(decodeURIComponent).join("/").replace(/\.[a-z0-9]+$/i, "");
  } catch {
    return null;
  }
}
