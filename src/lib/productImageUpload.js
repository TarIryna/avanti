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
