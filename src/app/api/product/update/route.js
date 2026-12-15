import { baseEmails, shopEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
//api>product>update>route.js
import Product from "@/models/product";
import { publicProductProjection } from "@/lib/productProjection";
import { connectToDB } from "@/utils/database";
import { applyDefectStockChange, validateDefectStock } from "@/utils/defectStock";

export const PUT = async (request) => {
  const session = await getServerSession(authOptions);
  const denial = await denyApiAccess([...baseEmails, ...shopEmails], session);
  if (denial) return denial;

  // Получаем данные с фронтенда
  const { images, code, video, sizesGroup, sizes_all } = await request.json(); 
  if (sizesGroup !== undefined || sizes_all !== undefined) {
    const stockDenial = await denyApiAccess(baseEmails, session);
    if (stockDenial) return stockDenial;
  }

  try {
    if (sizes_all !== undefined) {
      const error = validateDefectStock(sizes_all);
      if (error) return Response.json({ error }, { status: 400 });
    }
    await connectToDB();

    // 1. Находим товар по штрихкоду
    const product = await Product.findOne({ $or: [{ code }, { barcodes: { $in: [code] } }] })
      .select(publicProductProjection);

    // 2. ИСПРАВЛЕНО: Проверяем существование товара СРАЗУ, до манипуляций с ним
    if (!product) {
      return new Response(JSON.stringify({ error: "Product not found" }), { status: 404 });
    }

    // 3. ИСПРАВЛЕНО: Проверяем, было ли передано поле images в запросе
  if (images !== undefined) {
      product.images = images;
      product.markModified("images");

      // 🌟 ГЕНЕРИРУЕМ И ОБНОВЛЯЕМ ПРЕВЬЮ PHOTO_SMALL
      if (images && images.length > 0) {
        const firstImage = images[0]; // Берем самую первую картинку из нового списка

        // Проверяем, что картинка с Cloudinary, чтобы не сломать обычные ссылки (например, ibb)
        if (firstImage.includes("cloudinary.com")) {
          const newSmallImage = firstImage.replace(
            "/upload/", 
            "/upload/c_scale,q_30,w_400/"
          );
          // Вставляем параметры сжатия строго после "upload/"
          product.small_image = newSmallImage;
        } else if (!product.photo_small) {
          // Если это не Cloudinary, просто копируем оригинал первой картинки
          product.small_image = firstImage;
        }
      } else {
        // Если менеджер удалил вообще все картинки товара, зануляем превью
        product.small_image = "";
      }
      
      product.markModified("small_image");
    }

    // 4. ИСПРАВЛЕНО: Проверяем, было ли передано поле video в запросе
    if (video !== undefined) {
      product.video = video;
      product.markModified("video");
    }

    if (sizesGroup !== undefined) {
      product.sizesGroup = Number(sizesGroup);
      product.markModified("sizesGroup");
    }

    if (sizes_all !== undefined) {
      product.$locals.manualSizes = true;
      product.sizes = applyDefectStockChange(product.sizes || [], product.sizes_all, sizes_all);
      product.markModified("sizes");
      product.sizes_all = sizes_all;
      product.markModified("sizes_all");
    }

    // 5. Сохраняем обновленный документ
    await product.save();

    // Возвращаем обновленный продукт обратно на фронтенд
    return new Response(JSON.stringify(product), { status: 200 });
  } catch (error) {
    console.error("Ошибка при обновлении полей товара:", error);
    return new Response(JSON.stringify({ error: "Failed to update product data" }), { status: 500 });
  }
};
