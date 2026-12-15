import Rate from "@/models/rate";

export function getUahRates() {
  return Rate.find({ currency: 2 })
    .sort({ createdAt: 1, _id: 1 })
    .select("createdAt rate -_id")
    .lean();
}

export async function saleRate(createdAt, session = null) {
  const row = await Rate.findOne({ currency: 2, createdAt: { $lt: createdAt } })
    .sort({ createdAt: -1, _id: -1 }).session(session).lean();
  if (!(row?.rate > 1)) return null;
  return row.rate;
}
