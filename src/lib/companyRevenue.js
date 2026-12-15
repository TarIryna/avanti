// Imported monetary values may use a decimal comma or non-breaking spaces.
export function readRevenue(value) {
  if (value == null || value === "") return null;
  const text = String(value).trim();
  if (!/^[+-]?(?:\d+|\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?:[.,]\d+)?$/.test(text)) return null;
  const amount = Number(text.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(amount) ? amount : null;
}

export function revenueLine(product) {
  const revenue = readRevenue(product.res);
  const sold = Number(product.pop) || 0;
  const received = Number(product.totalGot) || 0;
  const cost = readRevenue(product.start) ?? 0;
  const issues = [];
  if (received <= 0) issues.push("Нет положительного поступления");
  if (revenue === null && (sold || product.res != null)) issues.push("Проверьте поле res");
  if (sold > 0 && revenue === 0) issues.push("Продажи без выручки");
  if (!sold && revenue) issues.push("Выручка без продаж");
  return { code: product.code, received, sold, revenue, cost, issues };
}

export async function companyResults(products, detailCompany) {
  const groups = new Map();
  const lines = [];
  for await (const product of products) {
    const line = revenueLine(product);
    if (!line.received && !line.sold && !line.revenue && !line.cost && product.res == null) continue;
    if (!line.received && !line.sold && line.revenue === 0 && !line.cost) continue;
    const company = product.company == null ? null : Number(product.company);
    if (detailCompany !== undefined) {
      if (company === detailCompany) lines.push(line);
      continue;
    }
    if (!groups.has(company)) {
      groups.set(company, { company, received: 0, sold: 0, revenue: 0, cost: 0, warnings: 0 });
    }
    const group = groups.get(company);
    group.received += line.received;
    group.sold += line.sold;
    group.revenue += line.revenue ?? 0;
    group.cost += line.cost;
    if (line.issues.length) group.warnings++;
  }
  if (detailCompany !== undefined) {
    lines.sort((a, b) => b.issues.length - a.issues.length || b.revenue - a.revenue);
    return { lines };
  }
  const companies = [...groups.values()];
  for (const group of companies) {
    group.revenue = Number(group.revenue.toFixed(2));
    group.cost = Number(group.cost.toFixed(2));
    group.result = Number((group.revenue - group.cost).toFixed(2));
  }
  const ratio = group => group.cost ? group.result / group.cost : 0;
  companies.sort((a, b) => ratio(b) - ratio(a) || b.result - a.result || a.company - b.company);
  return { companies };
}
