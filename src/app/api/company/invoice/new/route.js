import { baseEmails } from "@/data/emails";
import { denyApiAccess } from "@/lib/sectionAccess";
import { sumInvoicePairs } from "@/helpers/invoiceQuantity";
import Invoice from "@/models/invoice";
import Product from "@/models/product";
import { connectToDB } from "@/utils/database";

class InvoiceStockError extends Error {}

function getReceiptSizes(item, product) {
  const quantity = Number(item.quantity);
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new InvoiceStockError(`Перевірте кількість товару ${item.productCode}.`);
  }

  const sizes = new Map();
  for (const entry of item.sizes ?? []) {
    if (!entry) continue;
    const size = String(entry.size ?? "").trim();
    const count = Number(entry.q ?? 0);
    if (!Number.isSafeInteger(count) || count < 0 || (count > 0 && !size)) {
      throw new InvoiceStockError(`Перевірте кількість за розмірами товару ${item.productCode}.`);
    }
    if (count > 0) sizes.set(size, (sizes.get(size) ?? 0) + count);
  }

  const counted = [...sizes.values()].reduce((sum, count) => sum + count, 0);
  if (counted === quantity) return sizes;
  if (Number(product.type) !== 1 && sizes.size <= 1) {
    const size = sizes.keys().next().value || (Number(product.type) === 3 && product.color
      ? String(product.color)
      : "один розмір");
    return new Map([[size, quantity]]);
  }
  throw new InvoiceStockError(`Кількість за розмірами товару ${item.productCode} не збігається з підсумком.`);
}

function addReceiptSizes(stock, receipt) {
  for (const [size, quantity] of receipt) {
    const existing = stock.find((entry) => String(entry.size) === size);
    if (existing) existing.q = Number(existing.q ?? 0) + quantity;
    else stock.push({ size, q: quantity });
  }
  stock.sort((left, right) => String(left.size).localeCompare(String(right.size), "uk", { numeric: true }));
}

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
    body.totalQuantity = sumInvoicePairs(body.items);

    const db = await connectToDB();
    let invoice;
    await db.connection.transaction(async (session) => {
      [invoice] = await Invoice.create([body], { session });
      for (const item of invoice.items) {
        const product = await Product.findOne({ code: item.productCode }).session(session);
        if (!product) throw new InvoiceStockError(`Товар ${item.productCode} не знайдено.`);

        const receipt = getReceiptSizes(item, product);
        product.sizes ??= [];
        product.sizes_all ??= {};
        product.sizes_all["3"] ??= [];
        addReceiptSizes(product.sizes_all["3"], receipt);
        addReceiptSizes(product.sizes, receipt);
        product.totalCount = (Number(product.totalCount) || 0) + item.quantity;
        product.totalGot = (Number(product.totalGot) || 0) + item.quantity;
        product.markModified("sizes_all");
        await product.save({ session });
      }
    });

    return Response.json({ invoice, status: "success" }, { status: 201 });
  } catch (error) {
    if (submissionId && error.code === 11000 && error.keyPattern?._id === 1) {
      return Response.json({ status: "success" });
    }
    if (error instanceof InvoiceStockError) return Response.json({ message: error.message }, { status: 409 });
    console.error("POST /api/company/invoice/new failed:", error);
    return Response.json({ message: "Не вдалося зберегти накладну та зарахувати товар на склад." }, { status: 500 });
  }
}
