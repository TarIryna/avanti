import { shopEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import { OPERATION_TYPE } from "@/constants/constants";
import { getDestinationName } from "@/data/destination";
import Operation from "@/models/operation";
import { connectToDB } from "@/utils/database";
import { kyivRange } from "@/utils/kyivDate";

import { getKyivDateKey } from "@/helpers/redirectReport";

export const dynamic = "force-dynamic";

export const GET = async (request) => {
  const denial = await denyApiAccess(shopEmails);
  if (denial) return denial;

  try {
    const params = new URL(request.url).searchParams;
    const shop = Number(params.get("shop"));
    if (![1, 2].includes(shop)) {
      return Response.json({ error: "Автоматичне переміщення доступне лише для магазинів 1 і 2" }, { status: 400 });
    }
    const sourceShop = shop === 1 ? 2 : 1;
    const fallback = new Date(Date.parse(getKyivDateKey()) - 86400000).toISOString().slice(0, 10);
    const from = params.get("from") ?? fallback;
    const to = params.get("to") ?? fallback;
    const createdAt = kyivRange(from, to);
    if (!createdAt) return Response.json({ error: "Невірний період" }, { status: 400 });
    const date = from === to ? from : `${from} — ${to}`;

    await connectToDB();
    const sourceOperations = await Operation.find({
      type: OPERATION_TYPE.DECREASE,
      shop: sourceShop,
      createdAt,
    }).populate("product", "code name images sizesGroup").sort({ createdAt: 1 }).lean();
    const legacyDestinationName = getDestinationName(shop);
    const operations = sourceOperations.filter((operation) => {
      if (operation.destination !== undefined && operation.destination !== null) {
        return Number(operation.destination) === shop;
      }
      const comment = String(operation.comment || "").trim();
      return comment === legacyDestinationName
        || comment.startsWith(`${legacyDestinationName} `)
        || comment.startsWith(`${legacyDestinationName}(`);
    });

    const operationIds = operations.map(({ _id }) => String(_id));
    const alreadyArrived = operationIds.length
      ? await Operation.find({
          type: OPERATION_TYPE.ARRIVAL,
          shop,
          sourceOperationId: { $in: operationIds },
        }).distinct("sourceOperationId")
      : [];
    const arrivedSet = new Set(alreadyArrived);
    const items = operations
      .filter((operation) => !arrivedSet.has(String(operation._id)))
      .map((operation) => ({
        id: String(operation._id),
        code: operation.product?.code ?? operation.code,
        name: operation.product?.name ?? "Товар не знайдено в каталозі",
        image: operation.image || operation.product?.images?.[0] || "",
        size: operation.size || [],
        createdAt: operation.createdAt,
        comment: operation.comment || "",
        missingProduct: !operation.product,
      }));

    return Response.json({ shop, sourceShop, date, items });
  } catch (error) {
    console.error("GET /api/shop/arrival-auto error:", error);
    return Response.json({ error: "Не вдалося завантажити списання за період" }, { status: 500 });
  }
};
