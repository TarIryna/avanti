import test from "node:test";
import assert from "node:assert/strict";
import { companyResults } from "../src/lib/companyRevenue.js";

const products = [
  { code: "8н", company: 1, totalGot: 10, pop: 3, res: 120, start: 80 },
  { code: "02", company: "1", totalGot: 0, pop: 2, res: "1 000,25" },
  { code: "03", company: 1, pop: -1, res: -20 },
  { code: "04", company: 2, totalGot: 5, pop: 2, res: "invalid" },
  { code: "05", company: 1, totalGot: 0, res: 0 },
];
test("season revenue counts cumulative USD once, even without receipts", async () => {
  const { companies } = await companyResults(products);
  assert.equal(companies.length, 2);
  assert.deepEqual(companies[0], { company: 1, received: 10, sold: 4, revenue: 1100.25,
    cost: 80, result: 1020.25, warnings: 2 });
  assert.equal(companies[1].warnings, 1);
});
test("breakdown matches the supplier and flags unreadable revenue", async () => {
  const { lines } = await companyResults(products, 1);
  assert.equal(lines.reduce((sum, row) => sum + row.revenue, 0), 1100.25);
  assert.equal(lines.length, 3);
  const other = await companyResults(products, 2);
  assert.equal(other.lines[0].revenue, null);
  assert.ok(other.lines[0].issues.length);
});
