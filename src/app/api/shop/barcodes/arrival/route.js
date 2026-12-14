import { OPERATION_TYPE } from "@/constants/constants";
import { shopEmails } from "@/data/emails";
import { getKyivDateKey, getRedirectReportRange } from "@/helpers/redirectReport";
import { denyApiAccess } from "@/lib/sectionAccess";
import Barcodes from "@/models/barcodes";
import Operation from "@/models/operation";
import { connectToDB } from "@/utils/database";

export async function POST(request) {
  const denial = await denyApiAccess(shopEmails);
  if (denial) return denial;

  const body = await request.json().catch(() => null);
  const shop = Number(body?.shop);
  if (!Number.isSafeInteger(shop) || shop < 1) {
    return Response.json({ error: "Вкажіть коректний номер магазину." }, { status: 400 });
  }

  try {
    await connectToDB();
    const today = getKyivDateKey();
    const { start, end } = getRedirectReportRange(today, today);
    const arrivals = await Operation.find({
      shop,
      type: OPERATION_TYPE.ARRIVAL,
      createdAt: { $gte: start, $lt: end },
      quantity: { $gt: 0 },
    }).select("code quantity product createdAt").populate("product", "code").lean();

    const quantities = new Map();
    const writes = [];
    for (const arrival of arrivals) {
      const code = String(arrival.product?.code ?? arrival.code ?? "").trim();
      if (!code || !Number.isSafeInteger(arrival.quantity)) continue;
      quantities.set(String(arrival._id), arrival.quantity);
      writes.push({
        updateOne: {
          filter: { _id: arrival._id },
          update: { $setOnInsert: { code, amount: arrival.quantity, shop, createdAt: arrival.createdAt } },
          upsert: true,
          timestamps: false,
        },
      });
    }

    if (!writes.length) return Response.json({ arrivals: 0, added: 0 });
    const result = await Barcodes.bulkWrite(writes);
    const added = Object.values(result.upsertedIds).reduce(
      (total, id) => total + (quantities.get(String(id)) ?? 0), 0
    );
    return Response.json({ arrivals: writes.length, added });
  } catch (error) {
    console.error("Arrival barcode queue failed:", error);
    return Response.json({ error: "Не вдалося додати прихід у штрихкоди." }, { status: 500 });
  }
}
