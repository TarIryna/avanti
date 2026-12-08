export async function getTrackingStatusDocuments(documents) {
  if (!documents.length) return [];

  const response = await fetch("https://api.novaposhta.ua/v2.0/json/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(5000),
    cache: "no-store",
    body: JSON.stringify({
      apiKey: process.env.NOVA_POSHTA_API_KEY,
      modelName: "TrackingDocument",
      calledMethod: "getStatusDocuments",
      methodProperties: { Documents: documents },
    }),
  });
  if (!response.ok) throw new Error(`Tracking API returned HTTP ${response.status}`);
  const result = await response.json();
  if (result.success === false || !Array.isArray(result.data)) {
    throw new Error("Tracking API did not return delivery statuses");
  }
  return result.data;
}
