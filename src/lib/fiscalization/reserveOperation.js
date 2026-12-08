import { isDeepStrictEqual } from "node:util";
import FiscalOperation from "@/models/fiscalOperation";
import { avantiPrroConfig } from "./websiteConfig";

// For the future submission workflow. No HTTP handler calls this function.
export async function reservePreparedFiscalOperation(operation) {
  const config = avantiPrroConfig();
  if (!config.enabled || !config.apiUrl || !config.apiToken) return { outcome: "disabled" };

  await FiscalOperation.createIndexes();
  const candidate = new FiscalOperation(operation);
  try {
    const recorded = await candidate.save();
    return { outcome: "reserved", operationId: String(recorded._id) };
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await FiscalOperation.findOne({ idempotencyKey: operation.idempotencyKey }).lean();
    if (!existing) return { outcome: "conflict" };
    if (existing.status === "submission_unknown" || existing.status === "reconcile_required") {
      return { outcome: "reconciliation_required" };
    }
    if (existing.status !== "not_issued" || !isDeepStrictEqual(candidate.snapshot.toObject(), existing.snapshot)) {
      return { outcome: "conflict" };
    }
    return { outcome: "already_reserved", operationId: String(existing._id) };
  }
}
