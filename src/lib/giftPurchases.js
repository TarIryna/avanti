import { createHash, randomInt } from "node:crypto";
import GiftPurchase from "@/models/giftPurchase";
import Product from "@/models/product";
import { giftDate, giftExpiry, physicalGiftNominals } from "@/lib/gifts";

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
    await GiftPurchase.updateOne(
      { ...match, status: { $in: ["pending", "failed", "paid"] } },
      { status: "reversed" }
    );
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
    .select("code amount design status sandbox validThrough").session(session).lean();
  if (purchase) {
    if (purchase.sandbox || purchase.status !== "paid" || purchase.validThrough < giftDate()) {
      return { unavailable: true };
    }
    return { code: purchase.code, amount: purchase.amount, images: [`/gifts/${purchase.design}.jpg`], purchase };
  }
  const product = await Product.findOne({
    code: { $in: Object.keys(physicalGiftNominals) }, barcodes: barcode,
  }).select("code images").session(session).lean();
  if (!product) return null;
  const { code, images } = product;
  return { code, images, amount: physicalGiftNominals[code], product };
}
