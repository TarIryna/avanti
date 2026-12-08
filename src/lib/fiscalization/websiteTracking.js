import { shipmentNumber } from "./novaPoshtaPaymentControl";
import { getTrackingStatusDocuments } from "../novaposhta/tracking";

export async function loadWebsiteTracking(orders) {
  const documents = new Map();
  for (const order of orders) {
    const number = shipmentNumber(order);
    if (number && !documents.has(number)) {
      documents.set(number, { DocumentNumber: number, Phone: order.delivery?.phone });
    }
  }
  try {
    const rows = await getTrackingStatusDocuments([...documents.values()]);
    const byNumber = new Map();
    for (const row of rows) {
      const number = String(row?.Number ?? "").trim();
      if (documents.has(number)) byNumber.set(number, byNumber.has(number) ? undefined : row);
    }
    return byNumber;
  } catch (error) {
    console.warn("Could not load tracking for fiscalization preview:", error.message);
    return new Map();
  }
}
