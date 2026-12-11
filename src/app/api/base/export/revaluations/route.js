import { baseEmails } from "@/data/emails";
import { csvRow } from "@/lib/csv";
import { denyApiAccess } from "@/lib/sectionAccess";
import Price from "@/models/price";
import Revalue from "@/models/revalue";
import { connectToDB } from "@/utils/database";
import { kyivStartOfDay, parseDate } from "@/utils/kyivDate";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const denial = await denyApiAccess(baseEmails);
  if (denial) return denial;

  const dateKey = new URL(request.url).searchParams.get("date");
  const date = parseDate(dateKey);
  if (!date) return Response.json({ error: "Вкажіть коректну дату." }, { status: 400 });

  const nextDay = new Date(date);
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);

  try {
    await connectToDB();
    const range = { $gte: kyivStartOfDay(date), $lt: kyivStartOfDay(nextDay) };
    const [entries, legacyEntries] = await Promise.all([
      Revalue.find({ date: range }).select("date code firstPrice newPrice").lean(),
      Price.find({ createdAt: range }).select("createdAt code firstPrice secondPrice newPrice shop").lean(),
    ]);

    const history = entries.concat(legacyEntries.map((entry) => ({
      date: entry.createdAt,
      code: entry.code,
      firstPrice: entry.firstPrice ?? entry.secondPrice,
      // Старі записи магазинів зберігали нову ціну в secondPrice.
      newPrice: entry.newPrice ?? (entry.shop > 0 ? entry.secondPrice ?? entry.firstPrice : null),
    })));
    history.sort((left, right) => left.date - right.date || String(left.code).localeCompare(String(right.code)));

    const separator = ";";
    const header = csvRow(["Дата", "Код товару", "Перша ціна", "Нова ціна"], separator);
    const rows = history.map(({ code, firstPrice, newPrice }) =>
      csvRow([dateKey, code, firstPrice, newPrice], separator)
    );

    return new Response("\uFEFF" + header + rows.join(""), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="revaluations-${dateKey}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Revaluation CSV export failed:", error);
    return Response.json({ error: "Не вдалося експортувати переоцінку." }, { status: 500 });
  }
}
