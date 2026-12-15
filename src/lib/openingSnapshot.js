import { isLive, openingDate } from "./opening.js";

const fields = { code: 1, totalGot: 1, pop: 1, start: 1, res: 1,
  total: 1, totalCount: 1, sizes: 1, sizes_all: 1 };
const marker = "opening-2027";
const pending = new WeakMap();

async function capture(db) {
  const destination = db.collection("openingBalances");
  const meta = db.collection("inventorySnapshots");
  if (await meta.findOne({ _id: marker })) return;
  try {
    await db.transaction(async session => {
      if (await meta.findOne({ _id: marker }, { session })) return;
      await meta.insertOne({ _id: marker, date: openingDate, createdAt: new Date() }, { session });
      const cursor = db.collection("products").find({}, { projection: fields, session });
      let batch = [];
      for await (const product of cursor) {
        batch.push({ ...product, date: openingDate });
        if (batch.length === 500) {
          await destination.insertMany(batch, { session });
          batch = [];
        }
      }
      if (batch.length) await destination.insertMany(batch, { session });
    }, { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } });
  } catch (error) {
    // Another app instance may have completed the same transaction.
    if (error.code !== 11000 || !(await meta.findOne({ _id: marker }))) throw error;
  }
}

export async function ensureOpening(db) {
  if (!isLive()) return;
  if (!pending.has(db)) pending.set(db, capture(db).catch(error => {
    pending.delete(db);
    throw error;
  }));
  await pending.get(db);
}
