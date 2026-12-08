const supportedMethods = ["cash_on_delivery", "bank_transfer", "cash", "card", "liqpay"];

export function websiteFiscalizationConfig() {
  const methods = new Set((process.env.AVANTI_FISCAL_FINAL_PAYMENT_METHODS ?? "").split(",").map((value) => value.trim()));
  const registerId = process.env.AVANTI_FISCAL_REGISTER_ID?.trim() ?? "";
  return {
    fopId: process.env.AVANTI_FISCAL_FOP_ID?.trim() || null,
    registerId: /^\d{5,25}$/.test(registerId) ? registerId : null,
    requireRegister: true,
    paymentRules: Object.fromEntries(supportedMethods.filter((method) => methods.has(method)).map((method) => [method, "required"])),
  };
}

export function avantiPrroConfig() {
  const endpoint = process.env.AVANTI_PRRO_API_URL?.trim();
  const url = endpoint && URL.canParse(endpoint) ? new URL(endpoint) : null;
  return {
    enabled: process.env.AVANTI_FISCAL_ENABLED?.trim() === "true",
    apiUrl: url?.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash
      ? url.href : null,
    apiToken: process.env.AVANTI_PRRO_API_TOKEN?.trim() || null,
  };
}
