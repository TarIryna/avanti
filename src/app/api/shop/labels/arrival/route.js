import { OPERATION_TYPE } from "@/constants/constants";
import { shopEmails } from "@/data/emails";
import { getKyivDateKey, getRedirectReportRange } from "@/helpers/redirectReport";
import { denyApiAccess } from "@/lib/sectionAccess";
import Label from "@/models/label";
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
    }).select("code product").sort({ _id: 1 }).populate("product", "code").lean();

    const arrivalsByCode = new Map();
    for (const arrival of arrivals) {
      const code = String(arrival.product?.code ?? arrival.code ?? "").trim();
      if (code && !arrivalsByCode.has(code)) arrivalsByCode.set(code, arrival._id);
    }

    if (!arrivalsByCode.size) return Response.json({ products: 0, added: 0 });
    const queuedCodes = new Set(await Label.distinct("code", {
      shop,
      createdAt: { $gte: start },
      code: { $in: [...arrivalsByCode.keys()] },
    }));
    const writes = [...arrivalsByCode].filter(([code]) => !queuedCodes.has(code)).map(([code, id]) => ({
      updateOne: {
        filter: { _id: id },
        update: { $setOnInsert: { code, shop } },
        upsert: true,
      },
    }));

    const result = writes.length ? await Label.bulkWrite(writes) : null;
    return Response.json({ products: arrivalsByCode.size, added: result?.upsertedCount ?? 0 });
  } catch (error) {
    console.error("Arrival label queue failed:", error);
    return Response.json({ error: "Не вдалося додати цінники приходу." }, { status: 500 });
  }
}
