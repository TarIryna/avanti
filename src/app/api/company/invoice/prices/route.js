import { baseEmails } from "@/data/emails";
import { roundInvoiceRetailPrice } from "@/helpers/invoiceRetailPrice";
import { denyApiAccess } from "@/lib/sectionAccess";
import Invoice from "@/models/invoice";
import Product from "@/models/product";
import Revalue from "@/models/revalue";
import { connectToDB } from "@/utils/database";

class InvoicePriceError extends Error {}

export async function POST(request) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;

  const body = await request.json().catch(() => null);
  const { invoiceId } = body ?? {};
  const markup = Number(body?.markup);
  const dollarRate = Number(body?.dollarRate);
  if (typeof invoiceId !== "string" || !/^[a-f0-9]{24}$/i.test(invoiceId) ||
      !Number.isFinite(markup) || markup <= 0 || !Number.isFinite(dollarRate) || dollarRate <= 0) {
    return Response.json({ error: "Перевірте номер накладної, націнку та курс долара." }, { status: 400 });
  }

  try {
    const db = await connectToDB();
    let updatedCount = 0;
    await db.connection.transaction(async (session) => {
      const invoice = await Invoice.findById(invoiceId).session(session).lean();
      if (!invoice?.items?.length) throw new InvoicePriceError("Накладну з товарами не знайдено.");

      const currency = Number(invoice.currency);
      const rate = currency === 1 ? dollarRate : currency === 2 ? 1 : dollarRate / Number(invoice.rate);
      if (![1, 2, 3].includes(currency) || !Number.isFinite(rate) || rate <= 0) {
        throw new InvoicePriceError("У накладній відсутня валюта або дійсний курс.");
      }

      const codes = [...new Set(invoice.items.map(({ productCode }) => String(productCode ?? "").trim()))];
      const products = await Product.find({ code: { $in: codes } })
        .select("code price price2").session(session).lean();
      if (products.length !== codes.length) {
        throw new InvoicePriceError("Деякі товари з накладної не знайдено в каталозі.");
      }
      const eligible = new Map(products.filter(({ price }) => price == null || price === 0)
        .map((product) => [String(product.code), product]));

      const prices = new Map();
      for (const { productCode, price } of invoice.items) {
        const code = String(productCode ?? "").trim();
        if (!eligible.has(code)) continue;
        const retailPrice = roundInvoiceRetailPrice(Number(price) * rate * markup);
        if (!code || !Number.isSafeInteger(retailPrice)) {
          throw new InvoicePriceError(`Перевірте закупівельну ціну товару ${code || "без коду"}.`);
        }
        if (prices.has(code) && prices.get(code) !== retailPrice) {
          throw new InvoicePriceError(`У накладній різні ціни для товару ${code}.`);
        }
        prices.set(code, retailPrice);
      }

      if (!prices.size) return;
      const operations = [...prices].map(([code, price]) => {
        const { _id, price2 } = eligible.get(code);
        const update = { $set: { price } };
        if (price2 != null && price2 <= price) update.$unset = { price2: 1 };
        return { updateOne: { filter: { _id, price: { $in: [null, 0] } }, update } };
      });
      const result = await Product.bulkWrite(operations, { session });
      if (result.modifiedCount !== operations.length) {
        throw new InvoicePriceError("Ціни змінилися під час збереження. Повторіть операцію.");
      }
      const date = new Date();
      await Revalue.insertMany([...prices].map(([code, newPrice]) => {
        const { price2 } = eligible.get(code);
        return { date, code, firstPrice: price2 > newPrice ? price2 : newPrice, newPrice };
      }), { session });
      updatedCount = result.modifiedCount;
    });

    return Response.json({ updatedCount });
  } catch (error) {
    if (error instanceof InvoicePriceError) return Response.json({ error: error.message }, { status: 409 });
    console.error("Invoice retail pricing failed:", error);
    return Response.json({ error: "Не вдалося проставити ціни." }, { status: 500 });
  }
}
