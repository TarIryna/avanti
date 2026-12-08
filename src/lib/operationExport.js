const columns = [
  "Штрихкод", "КодТовара", "Код магазина", "Дата операции",
  "Название операции", "Комментарий", "КодКлиента", "КодПродавца",
  "Цена факт продажи", "Курс доллара", "Терминал", "Размер", "+", "-",
  "сертификат", "фіскальний",
];

const csvRow = (values) => values.map((value) => {
  if (value == null) return "";
  if (typeof value === "number") return String(value);
  const text = String(value);
  const safeText = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safeText.replaceAll('"', '""') + '"';
}).join(",") + "\r\n";

const kyivDateTime = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Kyiv",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

export const operationCsvHeader = "\uFEFF" + csvRow(columns);

export function operationCsvRows(operation) {
  const quantity = operation.quantity ?? 1;
  const sizes = operation.size;
  const hasSizeBreakdown = Array.isArray(sizes) && sizes.length > 0 &&
    sizes.every((entry) => entry?.size != null && Number.isFinite(entry.q) && entry.q > 0) &&
    sizes.reduce((total, entry) => total + entry.q, 0) === Math.abs(quantity);
  const rows = hasSizeBreakdown
    ? sizes
    : [{ size: typeof sizes === "string" || typeof sizes === "number" ? sizes : null, q: Math.abs(quantity) }];
  const date = kyivDateTime.format(operation.createdAt);

  return rows.map(({ size, q }) => csvRow([
    operation.barcode, operation.code == null ? null : String(operation.code),
    operation.shop, date, operation.type, operation.comment, operation.clientPhone,
    operation.staff, operation.salePrice, operation.rate, operation.terminal, size,
    quantity > 0 ? q : 0, quantity < 0 ? q : 0, null, null,
  ])).join("");
}
