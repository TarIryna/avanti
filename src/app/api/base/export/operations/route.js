import { baseEmails } from "@/data/emails";
import { operationCsvHeader, operationCsvRows } from "@/lib/operationExport";
import { getSectionAccess } from "@/lib/sectionAccess";
import Operation from "@/models/operation";
import { connectToDB } from "@/utils/database";
import { kyivStartOfDay, kyivRange, parseDate } from "@/utils/kyivDate";

export const dynamic = "force-dynamic";

export async function GET(request) {
  if (await getSectionAccess(baseEmails) !== "allowed") {
    return Response.json({ error: "Немає доступу до експорту." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get("from");
  const date = parseDate(from);
  const to = new URL(request.url).searchParams.get("to");
  const period = to === null ? null : kyivRange(from, to);
  if (to !== null && !period) return Response.json({ error: "Невірний період." }, { status: 400 });
  const shop = searchParams.get("shop")?.trim();
  if (!date || (shop && (!/^\d+$/.test(shop) || !Number.isSafeInteger(Number(shop)) || Number(shop) < 1))) {
    return Response.json({ error: "Вкажіть коректну дату та номер магазину, якщо він потрібен." }, { status: 400 });
  }

  let cursor;
  try {
    await connectToDB();
    const filter = { createdAt: period ?? { $gte: kyivStartOfDay(date), $lte: new Date() } };
    if (shop) filter.shop = Number(shop);
    cursor = Operation.find(filter).sort({ createdAt: 1, _id: 1 }).lean().cursor();
    let operation = await cursor.next();
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(operationCsvHeader));
      },
      async pull(controller) {
        try {
          if (!operation) {
            await cursor.close();
            controller.close();
            return;
          }
          const rows = operationCsvRows(operation);
          operation = await cursor.next();
          controller.enqueue(encoder.encode(rows));
        } catch (error) {
          await cursor.close().catch(() => {});
          controller.error(error);
        }
      },
      cancel() {
        return cursor.close();
      },
    });

    return new Response(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="operations-${shop ? Number(shop) : "all"}-from-${from}${to ? `-to-${to}` : ""}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    await cursor?.close().catch(() => {});
    console.error("Operation CSV export failed:", error);
    return Response.json({ error: "Не вдалося експортувати операції." }, { status: 500 });
  }
}
