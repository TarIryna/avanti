export const csvRow = (values, separator = ",") => values.map((value) => {
  if (value == null) return "";
  if (typeof value === "number") return String(value);
  const text = String(value);
  const safeText = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safeText.replaceAll('"', '""') + '"';
}).join(separator) + "\r\n";
