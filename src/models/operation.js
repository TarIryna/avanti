import mongoose from "mongoose";
import { fops } from "../data/fops.js";
const { Schema, model, models } = mongoose;

// Keep the original numeric representation for existing numeric SKUs.
export function operationCodes(code) {
  const text = String(code);
  const number = Number(text);
  return Number.isSafeInteger(number) && String(number) === text ? [number, text] : [text];
}

const OperationSchema = new Schema(
  {
    fopId: { type: Number, enum: fops.map(fop => fop.id), default: null },
    clientPhone: {
      type: String,
      default: null
    },
    product: {
      type: Schema.Types.ObjectId,
      ref: "Product",
      required: [function () { return !this.giftPurchaseId; }, "Product is required!"],
        },
    giftPurchaseId: { type: String, ref: "GiftPurchase" },
    salePrice: {
      type: Number,
        },
    image: {
          type: String,
        },
    size: {
          type: Object
        },
    code: {
      type: Schema.Types.Mixed,
      set(value) {
        if (this instanceof mongoose.Query || typeof value !== "string") return value;
        return operationCodes(value)[0];
      },
      validate: value => Number.isSafeInteger(value) ||
        (typeof value === "string" && value.trim().length > 0),
    },
    quantity: {
          type: Number,
          default: 1,
        },
    terminal: {
      type: Number,
      default: 0
    },
    comment: {
      type: String
    },

    operationId: {
      type: String
    },
    sourceOperationId: {
      type: String,
    },
    orderSource: String,
    externalOrderId: String,
    type: {
      type: Number,
      default: 1
    },
    shop: {
      type: Number
    },
    staff: {
      type: Number
    },
    destination: {
      type: Number
    },
    totalUSD: Number,
    rate: {
      type: Number
    },
  },
  {
    timestamps: true, // ✅ это нужно ставить здесь, во втором аргументе
  }
);

// Next.js can reload this module while Mongoose retains the old numeric schema.
if (models.Operation && (!models.Operation.schema.path("fopId") ||
    models.Operation.schema.path("code")?.instance === "Number")) {
  mongoose.deleteModel("Operation");
}

const Operation = models.Operation || model("Operation", OperationSchema);
export default Operation;
