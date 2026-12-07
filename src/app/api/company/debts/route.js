import { baseEmails } from "@/data/emails";
import { getCompanyName } from "@/data/companies";
import { currencies } from "@/data/currencies";
import { years } from "@/data/years";
import { getSectionAccess } from "@/lib/sectionAccess";
import { sumKnownAmounts, toMinorUnits } from "@/helpers/companyBalance";
import Invoice from "@/models/invoice";
import Payment from "@/models/payment";
import { connectToDB } from "@/utils/database";

export const dynamic = "force-dynamic";

function groupByCompanyAndCurrency(model, season, amountField, usdField) {
  return model.aggregate([
    { $match: {
      season,
      company: { $type: "number" },
      currency: { $in: currencies.map(({ id }) => id) },
    } },
    { $set: {
      operationUSD: { $switch: {
        branches: [
          { case: { $eq: ["$currency", 1] }, then: amountField },
          { case: { $and: [{ $eq: ["$currency", 2] }, { $eq: ["$rate", 1] }] }, then: null },
          { case: { $isNumber: usdField }, then: usdField },
          {
            case: { $and: [{ $isNumber: amountField }, { $isNumber: "$rate" }, { $gt: ["$rate", 0] }] },
            then: { $divide: [amountField, "$rate"] },
          },
        ],
        default: null,
      } },
    } },
    { $group: {
      _id: { company: "$company", currency: "$currency" },
      amount: { $sum: amountField },
      usdCents: { $sum: { $let: {
        vars: { cents: { $multiply: ["$operationUSD", 100] } },
        in: { $trunc: { $add: ["$$cents", { $cond: [{ $lt: ["$$cents", 0] }, -0.5, 0.5] }] } },
      } } },
      missingUSD: { $max: { $cond: [{ $isNumber: "$operationUSD" }, 0, 1] } },
    } },
  ]);
}

export async function GET(request) {
  const access = await getSectionAccess(baseEmails);
  if (access !== "allowed") {
    return new Response(null, { status: access === "unauthenticated" ? 401 : 403 });
  }

  const season = Number(new URL(request.url).searchParams.get("season"));
  if (!years.some(({ value }) => value === season)) {
    return Response.json({ error: "Оберіть сезон зі списку." }, { status: 400 });
  }

  try {
    await connectToDB();
    const [invoices, payments] = await Promise.all([
      groupByCompanyAndCurrency(Invoice, season, "$total", "$totalUSD"),
      groupByCompanyAndCurrency(Payment, season, "$amount", "$amountUSD"),
    ]);

    const balances = new Map(invoices.map(({ _id, amount, usdCents, missingUSD }) => [
      `${_id.company}:${_id.currency}`, { ..._id, amount: -amount, usdCents: missingUSD ? null : -usdCents },
    ]));
    for (const { _id, amount, usdCents, missingUSD } of payments) {
      const key = `${_id.company}:${_id.currency}`;
      const previous = balances.get(key);
      balances.set(key, {
        ..._id,
        amount: (previous?.amount ?? 0) + amount,
        usdCents: sumKnownAmounts([previous ? previous.usdCents : 0, missingUSD ? null : usdCents]),
      });
    }
    const rows = new Map();
    const totals = {};

    for (const { company, currency, amount, usdCents } of balances.values()) {
      const balance = toMinorUnits(amount);

      if (!rows.has(company)) {
        rows.set(company, { company, name: getCompanyName(company) || `Постачальник № ${company}`, balances: {}, totalUSD: 0 });
      }
      const row = rows.get(company);
      row.balances[currency] = balance;
      row.totalUSD = sumKnownAmounts([row.totalUSD, usdCents]);
      totals[currency] = (totals[currency] ?? 0) + balance;
    }

    const sortedRows = Array.from(rows.values()).sort((a, b) => a.name.localeCompare(b.name, "uk"));
    return Response.json({
      rows: sortedRows,
      totals,
      totalUSD: sumKnownAmounts(sortedRows.map((row) => row.totalUSD)),
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("GET /api/company/debts:", error);
    return Response.json({ error: "Не вдалося завантажити звіт про борги." }, { status: 500 });
  }
}
