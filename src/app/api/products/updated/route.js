import { shopEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import Product from "@/models/product";
import { publicProductProjection } from "@/lib/productProjection";
import { connectToDB } from "@/utils/database";
export const dynamic = 'force-dynamic';


export const GET = async () => {
  const denial = await denyApiAccess(shopEmails);
  if (denial) return denial;

  try {
    await connectToDB();
    
    const startOfTwoDaysAgo = new Date();
    // Используем UTC-методы, чтобы сервер и localhost считали время одинаково
    startOfTwoDaysAgo.setUTCDate(startOfTwoDaysAgo.getUTCDate() - 1); // 1 день назад
    startOfTwoDaysAgo.setUTCHours(0, 0, 0, 0); // 00:00:00.000 по Гринвичу (UTC)

    const products = await Product.find({ 
      updatedAt: { $gte: startOfTwoDaysAgo } 
    }).select(publicProductProjection);

    return new Response(JSON.stringify(products), { 
      status: 200,
      headers: { 'Content-Type': 'application/json' } // Хорошая практика: явно указать тип контента
    });
  } catch (error) {
    console.error("API Error:", error); // Поможет увидеть ошибку в логах сервера, если она возникнет
    return new Response("Internal Server Error", { status: 500 });
  }
}

