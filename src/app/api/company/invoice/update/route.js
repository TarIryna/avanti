import { isLive, openingDate } from "@/lib/opening";
import { denyApiAccess } from "@/lib/sectionAccess";
import { NextResponse } from "next/server";
import { connectToDB } from "@/utils/database";
import Invoice from "@/models/invoice";
import { sumInvoicePairs } from "@/helpers/invoiceQuantity";
import { syncInvoiceStock, InvoiceStockError } from "../stock";
import { baseEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";

export async function DELETE(req) {
  const access = await getSectionAccess(baseEmails);
  if (access !== "allowed") {
    return new Response(null, { status: access === "unauthenticated" ? 401 : 403 });
  }

  const invoiceId = new URL(req.url).searchParams.get("invoiceId");
  if (typeof invoiceId !== "string" || !/^[a-f\d]{24}$/i.test(invoiceId)) {
    return NextResponse.json({ message: "Некоректний ідентифікатор накладної." }, { status: 400 });
  }

  try {
    await connectToDB();
    await Invoice.deleteOne({ _id: invoiceId });
    return NextResponse.json({ status: "success" });
  } catch (error) {
    console.error("DELETE /api/company/invoice/update:", error);
    return NextResponse.json({ message: "Не вдалося видалити накладну." }, { status: 500 });
  }
}

export async function PUT(req) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;

  try {
    const { invoiceId, items, total, totalUSD, rate, date, comment } = await req.json();
    if (!/^[a-f0-9]{24}$/i.test(invoiceId) || !Array.isArray(items)) {
      return NextResponse.json({ message: "Некоректні дані накладної." }, { status: 400 });
    }
    const db = await connectToDB();
    let invoice, priceChanges;
    await db.connection.transaction(async session => {
      invoice = await Invoice.findById(invoiceId).select("+openingInvoice").session(session);
      if (!invoice) return;
      const previous = invoice.toObject();
      if (isLive() && !(previous.createdAt >= openingDate) && !previous.openingInvoice) {
        invoice.openingInvoice = { items: previous.items, currency: previous.currency, rate: previous.rate };
      }
      invoice.set({
        items, total, totalUSD, rate: rate ?? invoice.rate,
        totalQuantity: sumInvoicePairs(items),
        ...(date ? { date } : {}),
        comment: comment ?? "",
      });
      await invoice.save({ session });
      priceChanges = await syncInvoiceStock(previous, invoice, session);
    });
    if (!invoice) return NextResponse.json({ message: "Накладну не знайдено." }, { status: 404 });
    return NextResponse.json({ invoice, priceChanges, status: "success" });
  } catch (error) {
    if (error instanceof InvoiceStockError) return NextResponse.json({ message: error.message }, { status: 409 });
    console.error("PUT /api/company/invoice/update:", error);
    return NextResponse.json({ message: "Не вдалося оновити накладну." }, { status: 500 });
  }
}
