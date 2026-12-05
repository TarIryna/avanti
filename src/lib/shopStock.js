import Product from "@/models/product";

export async function getShopStockByPrice(shop, { includeProducts = false } = {}) {
  const price = { $convert: { input: "$price", to: "double", onError: null, onNull: null } };
  const rows = await Product.aggregate([
    { $unwind: "$total" },
    { $match: { "total.shop": { $in: [shop, String(shop)] } } },
    {
      $group: {
        _id: includeProducts ? { price, code: "$code" } : price,
        quantity: {
          $sum: { $convert: { input: "$total.q", to: "double", onError: 0, onNull: 0 } },
        },
      },
    },
    { $match: { quantity: { $ne: 0 } } },
    ...(includeProducts ? [
      { $sort: { "_id.code": 1 } },
      {
        $group: {
          _id: "$_id.price",
          quantity: { $sum: "$quantity" },
          products: { $push: { code: "$_id.code", quantity: "$quantity" } },
        },
      },
      { $match: { quantity: { $ne: 0 } } },
    ] : []),
    { $sort: { _id: 1 } },
  ]);

  const total = rows.reduce((sum, row) => sum + row.quantity, 0);
  return { rows, total };
}
