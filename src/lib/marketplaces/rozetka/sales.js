import { recordSale as applyProductSale } from "@/lib/opening";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { OPERATION_TYPE } from "@/constants/constants";
import Operation from "@/models/operation";
import Product from "@/models/product";
import { saleRate } from "@/lib/uahRates";
import { saleUSD } from "@/lib/salesResults";

const shop = 4;

export const salesLedger = () => mongoose.connection.collection("marketplaceSales");
export const saleKey = (id) => `rozetka:${id}`;

export class SaleConflict extends Error {}

function candidateCodes({ offerId, sku }) {
  const prefixes = [];
  if (offerId) {
    for (let split = 1; split < offerId.length; split++) {
      if (/^\d+(?:[.,]\d+)?$/.test(offerId.slice(split))) prefixes.push(offerId.slice(0, split));
    }
  }
  if (sku) prefixes.push(sku);
  return [...new Set(prefixes)];
}

function productSizes(product, stockShop) {
  return [...new Set([...(product.sizes ?? []), ...(product.sizes_all?.[stockShop] ?? [])]
    .map(({ size }) => String(size)))];
}

export async function inspectSales(orders, selections = {}, session = null, stockShop = shop) {
  const codes = [...new Set(orders.flatMap((order) => order.items.flatMap(candidateCodes)))];
  const products = await Product.find({ code: { $in: codes } })
    .select("code images small_image sizes sizes_all total totalCount pop res").session(session);
  const byCode = new Map(products.map((product) => [product.code, product]));

  return orders.map((order) => {
    const lines = order.items.map((item) => {
      // The marketplace XML feeds use the product code followed by its size as the offer ID.
      const candidates = item.offerId ? candidateCodes(item).flatMap((code) => {
        const candidate = byCode.get(code);
        const size = item.offerId.startsWith(code) ? item.offerId.slice(code.length) : "";
        return candidate && /^\d+(?:[.,]\d+)?$/.test(size) ? [{ product: candidate, size }] : [];
      }) : [];
      const matches = candidates.filter(({ product, size }) => productSizes(product, stockShop).includes(size));
      // A sold-out size may have disappeared from the catalog. Show its zero transit balance
      // when the offer still resolves to exactly one product code.
      const match = matches.length === 1 ? matches[0] : candidates.length === 1 ? candidates[0] : null;
      const product = item.offerId ? match?.product : byCode.get(item.sku);
      const transit = product?.sizes_all?.[stockShop] ?? [];
      const sizes = match ? [match.size] : product ? productSizes(product, stockShop) : [];
      const options = sizes.map((value) => ({
        size: value,
        available: transit.filter((entry) => String(entry.size) === value)
          .reduce((sum, entry) => sum + Math.max(0, Number(entry.q ?? 0)), 0),
      }));
      const namedSize = item.name.match(/(?:розмір|размер|size)\s*[:№-]?\s*(\d+(?:[.,]\d+)?)/iu)?.[1];
      const size = match?.size ?? (Object.hasOwn(selections, item.id) ? selections[item.id] :
        namedSize ?? (sizes.length === 1 ? sizes[0] : null));
      const validSize = sizes.includes(size);
      const available = options.find((option) => option.size === size)?.available ?? null;
      const issue = !product ? "Не вдалося зіставити товар і розмір із каталогом" :
        !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.unitPrice === null || item.unitPrice < 0 ?
          "Перевірте кількість або ціну" : !validSize ? "Виберіть розмір" : null;
      return { item, product, options, size: validSize ? size : null, available, issue };
    });

    const demand = new Map();
    for (const line of lines.filter(({ issue }) => !issue)) {
      const key = JSON.stringify([line.product.code, line.size]);
      demand.set(key, (demand.get(key) ?? 0) + line.item.quantity);
    }
    for (const line of lines.filter(({ issue }) => !issue)) {
      const needed = demand.get(JSON.stringify([line.product.code, line.size]));
      if (!Number.isFinite(line.available) || line.available < needed) {
        line.issue = `Не вистачає в транзиті · потрібно ${needed}, є ${line.available}`;
      }
    }
    return { order, lines, ready: lines.length > 0 && lines.every(({ issue }) => !issue) };
  });
}

export async function recordSale(order, selections, previouslyRecorded) {
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const operationId = previouslyRecorded ? null : `op_${randomUUID()}`;
      await salesLedger().insertOne({
        _id: saleKey(order.id), operationId, previouslyRecorded, createdAt: new Date(),
      }, { session });
      if (previouslyRecorded) return;

      const [check] = await inspectSales([order], selections, session);
      if (!check.ready) throw new SaleConflict("Звірте артикули, розміри й залишки в транзиті.");
      const createdAt = new Date();
      const rate = await saleRate(createdAt, session);
      if (!rate) throw new SaleConflict("Відсутній курс UAH/USD на момент продажу.");
      const products = new Set();
      const operations = [];
      for (const { item, product, size } of check.lines) {
        let remaining = item.quantity;
        for (const entry of product.sizes_all[shop].filter((row) => String(row.size) === size)) {
          const take = Math.min(remaining, Math.max(0, Number(entry.q ?? 0)));
          if (!take) continue;
          entry.q -= take;
          remaining -= take;
        }
        product.markModified("sizes_all");
        const totalUSD = saleUSD(item.unitPrice, item.quantity, rate);
        applyProductSale(product, shop, -item.quantity, totalUSD, createdAt);
        products.add(product);
        operations.push({
          product: product._id, code: product.code, image: product.images?.[0] ?? "",
          size: [{ size, q: item.quantity }], quantity: -item.quantity, salePrice: item.unitPrice,
          createdAt, rate, totalUSD, type: OPERATION_TYPE.SALE, shop, operationId, orderSource: "rozetka",
          externalOrderId: order.id, comment: `Rozetka № ${order.id}`,
        });
      }
      for (const product of products) await product.save({ session });
      await Operation.insertMany(operations, { session });
    });
  } catch (error) {
    if (error.code === 11000) throw new SaleConflict("Це замовлення вже враховано.");
    throw error;
  } finally {
    await session.endSession();
  }
}
