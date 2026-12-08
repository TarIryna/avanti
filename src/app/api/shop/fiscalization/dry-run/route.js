import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { dryRunWebsiteFiscalOperations } from "@/lib/fiscalization/websiteOperationService";

const headers = { "Cache-Control": "private, no-store" };
const reply = (body, status = 200) => Response.json(body, { status, headers });

export async function POST(request) {
  if (request.headers.get("origin") && request.headers.get("origin") !== new URL(request.url).origin) {
    return reply({ error: "Недійсне джерело запиту." }, 403);
  }
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "Очікуються дані JSON." }, 415);
  }
  try {
    const session = await getServerSession(authOptions);
    const body = await request.json().catch(() => null);
    const result = await dryRunWebsiteFiscalOperations(session, body?.orderIds);
    if (result.status !== 200) return reply({ error: result.error }, result.status);
    return reply({
      mode: "dry_run",
      results: result.results.map(({ operation, ...entry }) => {
        if (!entry.prepared) return entry;
        const { operationId, orderNumber, fullAmountInKopiykas, prepaymentInKopiykas, finalAmountInKopiykas, comment } = operation.snapshot;
        return { ...entry, operationId, orderNumber, fullAmountInKopiykas, prepaymentInKopiykas, finalAmountInKopiykas, comment };
      }),
    });
  } catch (error) {
    console.error("Could not preview fiscal operations:", error.name, error.code ?? "");
    return reply({ error: "Не вдалося підготувати операції." }, 500);
  }
}
