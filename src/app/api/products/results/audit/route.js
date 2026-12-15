import { baseEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import { connectToDB } from "@/utils/database";
import { isLive, openingDate } from "@/lib/opening";
import { ensureOpening } from "@/lib/openingSnapshot";
import { auditEntry, addOperation, addInvoiceLine, compareProduct } from "@/lib/resultsAudit";
import { saleTypes } from "@/lib/salesResults";

export async function POST() {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;
  if (!isLive()) return Response.json({ pending: true });
  try {
    const { connection } = await connectToDB();
    await ensureOpening(connection);
    const session = await connection.startSession({ snapshot: true });
    try {
      const find = (name, filter, projection) =>
        connection.collection(name).find(filter, { projection, session });
      const entries = new Map();
      function entry(code) {
        if (!entries.has(code)) entries.set(code, auditEntry());
        return entries.get(code);
      }
      const fields = { code: 1, totalGot: 1, pop: 1, start: 1, res: 1,
        total: 1, totalCount: 1, sizes: 1, sizes_all: 1 };
      for await (const row of find("openingBalances", { date: openingDate }, fields)) {
        entries.set(row.code, auditEntry(row));
      }
      const products = new Map(), codes = new Map();
      for await (const row of find("products", {}, fields)) {
        products.set(row.code, row);
        codes.set(String(row._id), row.code);
        entry(row.code);
      }
      const rates = await find("rates", { currency: 2 }, { createdAt: 1, rate: 1 })
        .sort({ createdAt: 1, _id: 1 }).toArray();
      const since = { $gte: openingDate };
      const sales = find("operations", { createdAt: since, type: { $in: saleTypes },
        giftPurchaseId: null, comment: { $ne: "Погашення подарункового сертифіката" } },
        { product: 1, code: 1, salePrice: 1, quantity: 1, type: 1, createdAt: 1 });
      for await (const sale of sales) {
        addOperation(entry(codes.get(String(sale.product)) ?? String(sale.code)), sale, rates);
      }
      const invoices = find("invoices", { $or: [{ createdAt: since }, { openingInvoice: { $exists: true } }] },
        { items: 1, currency: 1, rate: 1, openingInvoice: 1 });
      for await (const invoice of invoices) {
        for (const [doc, sign] of [[invoice, 1], [invoice.openingInvoice, -1]]) {
          for (const item of doc?.items ?? []) addInvoiceLine(entry(item.productCode), doc, item, sign);
        }
      }
      const rows = [];
      for (const [code, state] of entries) rows.push(...compareProduct(code, products.get(code), state));
      return Response.json({ checked: entries.size, rows }, { headers: { "Cache-Control": "no-store" } });
    } finally {
      await session.endSession();
    }
  } catch {
    return Response.json({ message: "Сверку завершить не удалось. Повторите попытку." }, { status: 500 });
  }
}
