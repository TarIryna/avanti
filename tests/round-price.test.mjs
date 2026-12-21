import test from "node:test";
import assert from "node:assert/strict";
import { getRoundPrice } from "../src/helpers/getRoundPrice.js";

test("markdown rounds up to the next allowed ending, including the next hundred", () => {
  for (const [price, expected] of [[1001, 1020], [1021, 1050], [1051, 1080], [1081, 1100]]) {
    assert.equal(getRoundPrice(price, 0), expected);
  }
  assert.equal(getRoundPrice("1201", "15"), 1050);
  assert.equal(getRoundPrice(1190, 10), 1080);
});

test("markdown keeps exact allowed prices after applying the discount", () => {
  for (const price of [1000, 1020, 1050, 1080]) {
    assert.equal(getRoundPrice(price * 2, 50), price);
  }
});
