import { createHash, randomInt } from "node:crypto";
import GiftPurchase from "@/models/giftPurchase";
import Product from "@/models/product";
import { giftDate, giftExpiry, giftNominals } from "@/lib/gifts";

export const giftHash = (value) => createHash("sha256").update(value).digest("hex");
const barcodeKeyFor = (barcode) => `gift:${giftHash(barcode)}`;

export async function applyGiftPayment(db, payment, sandbox) {
  const match = {
    _id: payment.order_id, sandbox, amount: Number(payment.amount),
  };
  const withSession = (callback) => sandbox ? callback(null) : db.connection.transaction(callback);
  if (payment.status === "failure" || payment.status === "error") {
    await GiftPurchase.updateOne({ ...match, status: "pending" }, { status: "failed" });
    return;
  }

  if (payment.status === "reversed") {
    await withSession(async (session) => {
      const purchase = await GiftPurchase.findOneAndUpdate(
        { ...match, status: { $in: ["pending", "failed", "paid"] } },
        { status: "reversed" },
        { session }
      );
      if (purchase?.barcodeKey && !sandbox) {
        await Product.updateOne({ code: purchase.code }, {
          $pull: { barcodes: purchase.barcodeKey },
        }, { session });
      }
    });
    return;
  }

  if (payment.status !== "success" && !(sandbox && payment.status === "sandbox")) return;

  await withSession(async (session) => {
    const purchase = await GiftPurchase.findOne({
      ...match, status: { $in: ["pending", "failed"] },
    }).session(session);
    if (!purchase) return;

    const barcode = "88" + Array.from({ length: 3 }, () =>
      String(randomInt(1e8)).padStart(8, "0")).join("");
    const barcodeKey = barcodeKeyFor(barcode);
    const confirmedAt = Date.now();
    const providerTime = Number(payment.end_date);
    const paidAt = new Date(Number.isSafeInteger(providerTime) &&
      providerTime >= purchase.createdAt?.getTime() && providerTime <= confirmedAt
      ? providerTime : confirmedAt);
    if (!sandbox) {
      // Product barcode lists are also used by catalog and inventory APIs.
      // Store a lookup fingerprint so those lists cannot reveal redeemable codes.
      const product = await Product.updateOne({ code: purchase.code }, {
        $addToSet: { barcodes: barcodeKey },
      }, { session });
      if (!product.matchedCount) throw new Error("Gift product missing during issuance");
    }
    await GiftPurchase.updateOne({
      ...match, status: { $in: ["pending", "failed"] },
    }, {
      status: "paid", paidAt, validThrough: giftExpiry(paidAt), barcode, barcodeKey,
    }, { session });
  });
}

export async function findGiftBarcode(barcode, session = null) {
  const barcodeKey = barcodeKeyFor(barcode);
  const purchase = await GiftPurchase.findOne({ barcodeKey })
    .select("code status sandbox validThrough").session(session).lean();
  if (purchase) {
    if (purchase.sandbox || purchase.status !== "paid" || purchase.validThrough < giftDate()) {
      return { unavailable: true };
    }
    const product = await Product.findOne({ code: purchase.code, barcodes: barcodeKey })
      .select("code images").session(session).lean();
    return product ? { product, purchase, storedBarcode: barcodeKey } : { unavailable: true };
  }
  const product = await Product.findOne({
    code: { $in: Object.keys(giftNominals) }, barcodes: barcode,
  }).select("code images").session(session).lean();
  return product ? { product, storedBarcode: barcode } : null;
}
