import { baseEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import { sumInvoicePairs } from "@/helpers/invoiceQuantity";
import Invoice from "@/models/invoice";
import { syncInvoiceStock, InvoiceStockError } from "../stock";
import { connectToDB } from "@/utils/database";

export async function POST(request) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;

  let submissionId;
  try {
    const { submissionId: id, ...body } = await request.json();
    if (id !== undefined && (typeof id !== "string" || !/^[a-f0-9]{24}$/.test(id))) {
      return Response.json({ message: "Некоректний ідентифікатор запиту." }, { status: 400 });
    }
    if (!Array.isArray(body.items) || !body.items.length) {
      return Response.json({ message: "Додайте товари до накладної." }, { status: 400 });
    }
    submissionId = id;
    if (submissionId) body._id = submissionId;
    delete body.openingInvoice;
    delete body.createdAt;
    body.totalQuantity = sumInvoicePairs(body.items);

    const db = await connectToDB();
    let invoice, priceChanges;
    await db.connection.transaction(async (session) => {
      [invoice] = await Invoice.create([body], { session });
      priceChanges = await syncInvoiceStock(null, invoice, session);
    });

    return Response.json({ invoice, priceChanges, status: "success" }, { status: 201 });
  } catch (error) {
    if (submissionId && error.code === 11000 && error.keyPattern?._id === 1) {
      return Response.json({ status: "success" });
    }
    if (error instanceof InvoiceStockError) return Response.json({ message: error.message }, { status: 409 });
    console.error("POST /api/company/invoice/new failed:", error);
    return Response.json({ message: "Не вдалося зберегти накладну та зарахувати товар на склад." }, { status: 500 });
  }
}
