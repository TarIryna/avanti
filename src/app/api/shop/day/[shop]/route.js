import { baseEmails, shopEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import { getShopStockByPrice } from "@/lib/shopStock";
import { publicProductProjection } from "@/lib/productProjection";
import Operation from "@/models/operation";
import { connectToDB } from "@/utils/database";
import Spending from "@/models/spendings";

import { kyivStartOfDay, parseDate } from "@/utils/kyivDate";

export const GET = async (request, { params }) => {
  const denial = await denyApiAccess([...baseEmails, ...shopEmails]);
  if (denial) return denial;

  const { shop: shopParam } = await params;
  const shop = Number(shopParam);
  const { searchParams } = new URL(request.url);
  // const startDate = parseDate("2026-10-23");
  // const endDate = parseDate("2026-10-23");
  const startDate = parseDate(searchParams.get("start"));
  const endDate = parseDate(searchParams.get("end"));

  if (!Number.isInteger(shop) || shop < 1) {
    return Response.json({ error: "Вкажіть коректний номер магазину" }, { status: 400 });
  }
  if (!startDate || !endDate || startDate > endDate) {
    return Response.json({ error: "Вкажіть коректний період звіту" }, { status: 400 });
  }

  const nextDay = new Date(endDate.getTime() + 24 * 60 * 60 * 1000);
  const start = kyivStartOfDay(startDate);
  const end = kyivStartOfDay(nextDay);

  try {
    await connectToDB();

    const operations = await Operation.find({
      shop,
      createdAt: {
        $gte: start,
        $lt: end,
      }
    })
    .populate("product", publicProductProjection)
    .sort({ createdAt: -1 });

    if (searchParams.get("view") === "photo") return Response.json({ shop, operations });

    const { total } = await getShopStockByPrice(shop);
    const spendings = await Spending.find({
       shop,
       createdAt: {
        $gte: start,
        $lt: end,
      }
    }).sort({ createdAt: -1 });

    return new Response(JSON.stringify({ shop, total, operations, spendings }), { status: 200 });
  } catch (error) {
    console.error("Ошибка при подсчете общего количества:", error);
    return new Response(JSON.stringify({ error: "Failed to calculate grand total" }), { status: 500 });
  }
};
