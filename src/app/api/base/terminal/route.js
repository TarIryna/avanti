import { baseEmails } from "@/data/emails";
import { findFop } from "@/data/fops";
import { dailyPayments } from "@/helpers/terminalReport";
import { denyApiAccess } from "@/lib/sectionAccess";
import Operation from "@/models/operation";
import CashDifference from "@/models/cashDifference";
import TerminalDay from "@/models/terminalDay";
import { connectToDB } from "@/utils/database";
import { kyivRange, parseDate } from "@/utils/kyivDate";

export const dynamic = "force-dynamic";
const validShop = shop => Number.isSafeInteger(shop) && shop > 0;

export async function GET(request) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;
  const params = new URL(request.url).searchParams;
  const shop = Number(params.get("shop"));
  const from = params.get("from");
  const to = params.get("to");
  const createdAt = kyivRange(from, to);
  if (!validShop(shop) || !createdAt) {
    return Response.json({ error: "Перевірте магазин і період." }, { status: 400 });
  }
  await connectToDB();
  const [entries, operations, cashDifferences] = await Promise.all([
    TerminalDay.find({ shop, date: { $gte: from, $lte: to } }, "date fopId cents -_id").lean(),
    Operation.find({ shop, createdAt, terminal: { $ne: 0 } }, "createdAt quantity terminal fopId -_id").lean(),
    CashDifference.find({ shop, date: { $gte: from, $lte: to } }, "date cents -_id").lean(),
  ]);
  return Response.json({ entries, cashDifferences, payments: dailyPayments(operations) });
}

export async function PUT(request) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;
  const { shop, date, fopId, cents, kind = "terminal" } = await request.json().catch(() => null) ?? {};
  if (!validShop(shop) || typeof date !== "string" || !parseDate(date) ||
      (kind === "cash" ? fopId !== undefined : kind !== "terminal" || !findFop(fopId)) || (cents !== null && !Number.isSafeInteger(cents))) {
    return Response.json({ error: "Перевірте магазин, дату, ФОП і суму." }, { status: 400 });
  }
  await connectToDB();
  const cash = kind === "cash";
  const Model = cash ? CashDifference : TerminalDay;
  const _id = cash ? shop + ":" + date : [shop, date, fopId].join(":");
  const entry = cash ? { date, cents } : { date, fopId, cents };
  if (cents === null) await Model.deleteOne({ _id });
  else await Model.updateOne({ _id }, { $set: { shop, ...entry } }, { upsert: true, runValidators: true });
  return Response.json(entry);
}
