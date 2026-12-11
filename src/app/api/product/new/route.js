import { baseEmails, shopEmails } from "@/data/emails";
import { denyApiAccess, getSectionAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";
import { deleteUploadedProductImage, uploadProductImage } from "@/lib/productImageUpload";

export const POST = async (request) => {
  const denial = await denyApiAccess([...baseEmails, ...shopEmails]);
  if (denial) return denial;

  const uploaded = [];
  let saving = false;

  try {
    const withPhotos = request.headers.get("content-type")?.startsWith("multipart/form-data");
    let product;
    let photos = [];
    if (withPhotos) {
      if (await getSectionAccess(shopEmails) !== "allowed") {
        return Response.json({ error: "Немає доступу до завантаження фото." }, { status: 403 });
      }
      const form = await request.formData();
      product = JSON.parse(form.get("product"));
      photos = form.getAll("photos");
      if (!/^\d+$/.test(String(product?.code ?? "")) ||
          photos.some((file) => !file?.size || !file.type?.startsWith("image/"))) {
        return Response.json({ error: "Вкажіть код товару та виберіть файли зображень." }, { status: 400 });
      }
    } else {
      ({ product } = await request.json());
    }

    await connectToDB();

    if (photos.length) {
      const draft = new Product(product);
      await draft.validate();
      if (await Product.exists({ code: draft.code })) {
        return Response.json({ error: "Товар із таким кодом уже існує." }, { status: 409 });
      }
      for (const file of photos) {
        uploaded.push(await uploadProductImage(file, draft.code));
      }
      product.images = uploaded.map(({ originalUrl }) => originalUrl);
      product.small_image = uploaded[0].lowQualityUrl;
    }

    saving = true;
    await Product.create(product);
    return new Response(
      JSON.stringify('success'),
      { status: 201 }
    );
  } catch (error) {
    if (!saving || error.code === 11000 || error.name === "ValidationError") {
      const cleanup = await Promise.allSettled(uploaded.map(({ publicId }) => deleteUploadedProductImage(publicId)));
      for (const result of cleanup) {
        if (result.status === "rejected") console.error("Product photo cleanup failed:", result.reason);
      }
    }
    console.error("POST /api/product/new error:", error);
    if (error.code === 11000) {
      return Response.json({ error: "Товар із таким кодом уже існує." }, { status: 409 });
    }
    return Response.json({ error: "Не вдалося зберегти новий товар." }, { status: 500 });
  }
};
