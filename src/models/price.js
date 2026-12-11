import { Schema, model, models } from "mongoose";

const PriceSchema = new Schema(
  {
    firstPrice: {
      type: Number,
        },
    secondPrice: {
          type: Number,
        },
    newPrice: Number,
    code: {
        type: String,
        },
    shop: {
      type: Number
    },
    staff: {
      type: Number
    }
  },
  {
    timestamps: true, // ✅ это нужно ставить здесь, во втором аргументе
  }
);

const Price = models.Price || model("Price", PriceSchema);
export default Price;
