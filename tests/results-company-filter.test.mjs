import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

async function request(filters) {
  const source = await readFile(new URL("../src/app/api/products/results/route.js", import.meta.url), "utf8");
  let pipeline;
  const context = vm.createContext({
    Response, baseEmails: [], getSectionAccess: async () => "allowed", connectToDB: async () => {},
    Product: { aggregate: async steps => { pipeline = steps; return []; } },
  });
  vm.runInContext(source.slice(source.indexOf("const values")).replace("export const POST", "var POST"), context);
  const response = await context.POST({ json: async () => filters });
  return { status: response.status, pipeline, filter: pipeline && JSON.parse(JSON.stringify(pipeline[0].$match)) };
}

test("supplier 320 includes all seasons and cards without receipt counts", async () => {
  const { filter, pipeline } = await request({ company: [320], year: "", type: "" });
  assert.deepEqual(filter, { company: { $in: [320, "320"] } });
  assert.equal(pipeline.some(stage => stage.$match?.totalGot), false);
  const general = await request({ company: [] });
  assert.ok(general.pipeline.some(stage => stage.$match?.totalGot));
});

test("supplier selection matches string and numeric IDs in the selected season", async () => {
  const { filter, status } = await request({ company: [17], year: "25", type: "" });
  assert.equal(status, 200);
  assert.deepEqual(filter, { company: { $in: [17, "17"] }, year: { $in: [25, "25"] } });
});

test("multiple suppliers respect explicit product type, clear resets supplier", async () => {
  const { filter } = await request({ company: ["17", 21], type: 3 });
  assert.deepEqual(filter.company.$in, [17, "17", 21, "21"]);
  assert.deepEqual(filter.type.$in, [3, "3"]);
  assert.equal((await request({ company: [] })).filter.company, undefined);
  assert.equal((await request({ company: ["bad"] })).status, 400);
});
