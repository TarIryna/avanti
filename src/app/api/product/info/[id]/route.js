import { getUahRates } from "@/lib/uahRates";
import { getSalesTotals } from "@/lib/salesResults";
import { baseEmails } from "@/data/emails";
import { getSectionAccess } from "@/lib/sectionAccess";
import { connectToDB } from "@/utils/database"; // Замените на ваш путь к БД
import Product from "@/models/product";         // Замените на ваш путь к моделям
import Invoice from "@/models/invoice";
import Operation, { operationCodes } from "@/models/operation";

export const GET = async (request, { params }) => {
  if (await getSectionAccess(baseEmails) !== "allowed") {
    return new Response(null, { status: 403 });
  }

  const { id: barcode } = await params;

  try {
    await connectToDB();

    // 1. Находим сам товар по штрихкоду
    const product = await Product.findOne({
      code: barcode
    }) ?? await Product.findOne({
      barcodes: barcode
    });

    // Если товар не найден, сразу отдаем 404
    if (!product) {
      return new Response(JSON.stringify({ message: "Product not found" }), { 
        status: 404,
        headers: { "Content-Type": "application/json" }
      });
    }

    // Извлекаем стабильный код товара (артикул из Access)
    // Предполагаю, что в модели Product это поле называется code. Если по-другому, замените product.code
    const productAccessCode = product.code; 

    // 2. Запускаем параллельный поиск в других коллекциях для скорости (через Promise.all)
const [invoicesData, operations, rates] = await Promise.all([
  Invoice.find({ "items.productCode": String(productAccessCode) })
    .sort({ date: -1 })
    .lean(), // 1. Добавляем .lean(), чтобы получить чистые JS-объекты

  Operation.find({ code: { $in: operationCodes(productAccessCode) } })
    .sort({ createdAt: -1 }).lean(),
  getUahRates(),
]);

// 2. Фильтруем массив items в каждом инвойсе
const invoices = invoicesData.map(invoice => ({
  ...invoice,
  items: invoice.items.filter(item => item.productCode === String(productAccessCode))
}));

    const totals = getSalesTotals(operations, rates);
    // 3. Формируем единый упорядоченный ответ
    const responseData = {
      product,
      totals,
      invoices,
      operations
    };

    return new Response(JSON.stringify(responseData), { 
      status: 200,
      headers: { "Content-Type": "application/json" }
    });

  } catch (error) {
    console.error("Error /api/product/info/[id]:", error);
    return new Response(JSON.stringify({ error: "Failed to fetch product data" }), { 
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
};
