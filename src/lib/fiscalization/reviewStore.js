import FiscalOrderReview from "@/models/fiscalOrderReview";
import FiscalOperation from "@/models/fiscalOperation";
import { FiscalReviewError, prepareReviewChange, replayReview } from "./reviewLogic";

let reviewIndexes;

export async function saveFiscalReview({ order, action, requestId, input, tracking, actorId }) {
  reviewIndexes ??= Promise.all([FiscalOrderReview.createIndexes(), FiscalOperation.createIndexes()]).catch((error) => {
    reviewIndexes = undefined;
    throw error;
  });
  await reviewIndexes;

  // Compare the version with the version used for validation so multiple
  // reviewers cannot concurrently confirm more than the outstanding amount.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const review = await FiscalOrderReview.findOne({ orderId: order._id }).lean();
    if (replayReview(review, requestId, action, input)) return { repeated: true };
    const now = new Date();
    const { fields, settlement } = prepareReviewChange({ action, input, order, review, tracking, actorId, now });
    fields.journal = { requestId, action, input, ...(settlement && { settlement }), reviewedBy: actorId, reviewedAt: now };
    try {
      if (!review) {
        await FiscalOrderReview.create({
          orderId: order._id, revision: 1, ...(settlement && { settlement }),
          ...Object.fromEntries(Object.entries(fields).map(([name, item]) => [name, [item]])),
        });
        return { repeated: false };
      }
      const result = await FiscalOrderReview.updateOne(
        { _id: review._id, revision: review.revision },
        { $inc: { revision: 1 }, $push: fields, ...(settlement && { $set: { settlement } }) },
        { runValidators: true },
      );
      if (result.modifiedCount === 1) return { repeated: false };
    } catch (error) {
      if (error.code !== 11000) throw error;
      if (!error.keyPattern?.orderId) {
        throw new FiscalReviewError("Цей платіж або чек уже зареєстровано.", 409);
      }
    }
  }
  throw new FiscalReviewError("Замовлення оновлює інший працівник. Повторіть перевірку.", 409);
}
