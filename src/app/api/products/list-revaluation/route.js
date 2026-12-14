import { baseEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import Revalue from "@/models/revalue";
import Label from "@/models/label";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";
import { getRoundPrice } from "@/helpers/getRoundPrice";
import { getProductCodeMatch, getProductPairCountMatch, getProductYearMatch } from "@/helpers/productRevalueMatch";


export const POST = async (request) => {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;

  try {
    const { filter, percent, price, correctedFirstPrice } = await request.json();
    const isCorrection = correctedFirstPrice != null && correctedFirstPrice !== "";
    const replacementPrice = Number(correctedFirstPrice);
    if (isCorrection && (percent || price || !Number.isFinite(replacementPrice) || replacementPrice <= 0)) {
      return Response.json({ error: "Вкажіть додатну першу ціну окремо від знижки." }, { status: 400 });
    }
    const filterParams = getProductPairCountMatch(filter);
    if (!filterParams) return Response.json({ error: "Некоректна кількість пар" }, { status: 400 });
    const codeMatch = getProductCodeMatch(filter.productCode);
    if (!codeMatch) return Response.json({ error: "Некоректний код товару" }, { status: 400 });
    const hasCode = Boolean(codeMatch.$or || codeMatch.barcodes);
    Object.assign(filterParams, codeMatch);
    if (!filterParams.$expr && !hasCode) {
      filterParams.totalCount = { $gt: 0 };
    }
    const yearMatch = getProductYearMatch(filter);
    if (!yearMatch) return Response.json({ error: "Некоректний діапазон року-сезону" }, { status: 400 });
    Object.assign(filterParams, yearMatch);

    const { 
      color, 
      gender, 
      material, 
      season, 
      type, 
      vendor, 
      view, 
      limit = 2000, 
      page = 1 
    } = filter;

    const db = await connectToDB();

    if (season && season !== "null" && season?.length > 0) {
      filterParams.season = Array.isArray(season) ? { $in: season } : { $in: season.split(",") };
    }

    if (vendor && vendor !== "null" && vendor?.length > 0) {
      filterParams.vendor = Array.isArray(vendor) ? { $in: vendor } : vendor;
    }

    if (gender && gender !== "null" && gender?.length > 0) {
      filterParams.gender = Array.isArray(gender) ? { $in: gender.map(g => Number(g)) } : Number(gender);
    }

    if (color && color !== "null" && color?.length > 0) { 
      filterParams.color = Array.isArray(color) ? { $in: color } : color;
    }

    if (type !== undefined && type !== null && type !== "null" && type !== "") {
      filterParams.type = Number(type);
    }
    if (view && view !== "null") filterParams.view = view;
    if (material && material !== "null") filterParams.material = Number(material);
    
    const pipeline = [
      { $match: filterParams },
      {
        $facet: {
          data: [
            { $sort: { code: 1 } },
            { $skip: (Number(page) - 1) * Number(limit) },
            { $limit: Number(limit) },
          ],
        },
      },
    ];

    const items = hasCode
      ? await Product.aggregate([{ $match: filterParams }, { $limit: 2 }])
      : (await Product.aggregate(pipeline))[0]?.data || [];

    if (hasCode && items.length > 1) {
      return Response.json({ error: "Код відповідає кільком товарам. Вкажіть унікальний код або штрихкод." }, { status: 409 });
    }

    if (items.length === 0) {
      return new Response(JSON.stringify({ message: "No products found for revaluation" }), { 
        status: 400,
        headers: { "Content-Type": "application/json" }
      });
    }

    const history = [];
    const labelsToInsert = [];
    const productBulkOperations = [];

    for (const item of items) {
      // 1. Вычисляем базовую цену для расчёта (ваша логика)
      const firstPrice = item.price2 > 0 ? item.price2 : item.price;
      
      // 2. Рассчитываем новую цену (строго или по проценту, или фиксированную)
      let newPrice = null;
      if (isCorrection) {
        newPrice = replacementPrice;
      } else if (percent) {
        newPrice = getRoundPrice(firstPrice, percent);
      } else if (price) {
        newPrice = Number(price);
      }

      // Если цену рассчитать не удалось, пропускаем товар
      if (newPrice === null) continue;

      const shouldUpdate = isCorrection
        ? newPrice !== item.price || item.price2 != null
        : newPrice < item.price;
      if (shouldUpdate) {
        
        history.push({
          firstPrice: firstPrice ?? newPrice,
          newPrice,
          code: item.code,
          ...(isCorrection ? { firstPriceCorrection: true } : {}),
        });

        labelsToInsert.push({
          code: item.code,
          shop: 0,
        });

        productBulkOperations.push({
          updateOne: {
            filter: { _id: item._id, price: item.price, price2: item.price2 ?? null },
            update: isCorrection
              ? { $set: { price: newPrice }, $unset: { price2: 1 } }
              : { $set: { price: newPrice, price2: firstPrice } }
          }
        });
      }
    }

    // Если ни один товар не подошел под условие "newPrice < item.price"
    if (productBulkOperations.length === 0) {
      return new Response(JSON.stringify({ success: true, processedCount: 0, message: "No products matched the price reduction criteria" }), { 
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }

    await db.connection.transaction(async (session) => {
      const result = await Product.bulkWrite(productBulkOperations, { session });
      if (result.matchedCount !== productBulkOperations.length) throw new RevaluationConflict();
      await Revalue.insertMany(history, { session });
      await Label.insertMany(labelsToInsert, { session });
    });

    return new Response(JSON.stringify({ success: true, processedCount: productBulkOperations.length }), { 
      status: 201,
      headers: { "Content-Type": "application/json" }
    });

  } catch (error) {
    if (error instanceof RevaluationConflict) {
      return Response.json({ error: "Ціни змінилися. Оновіть результати та повторіть переоцінку." }, { status: 409 });
    }
    console.error("POST /api/operation error:", error);
    return new Response(JSON.stringify({ error: "Failed to create operations", details: error.message }), { 
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};

class RevaluationConflict extends Error {}
