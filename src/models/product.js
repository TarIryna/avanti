import { ensureOpening } from "../lib/openingSnapshot.js";
import { shopCounts, applyMovement } from "../lib/opening.js";
import mongoose from "mongoose";
const { model, models, Schema } = mongoose;

const ProductSchema = new Schema(
  {
    code: {
      type: String,
      required: [true, "code is required"],
      unique: true,
    },
    name: {
      type: String,
    },
    gender: {
      type: Number,
      required: [true, "gender is required"],
    },
    view: String,
    season: {
      type: Number
    },
    quantity: Number,
    price: {
      type: Number,
    },
    price2: Number,
    pop: Number,
    res: Number,
    sizes: [
      {
        size: String,
        q: Number,
      }
    ],
    material: Number,
    sizesGroup: Number,
    color: Number,
    material_top: Number,
    material_inside: Number,
    type: Number,
    small_image: String,
    vendor: Number,
    model: String,
    size_type: Number,
    facebook: Number,
    style: Number,
    country: Number,
    rozetka_id: Number,
    description: String,
    images: [String],
    video: String,
    year: Number,
    heel: Number,
    totalCount: Number,
    start: Number,
    totalGot: Number,
    priceOrder: {
      price: {
        type: Number,
      },
      currency: {
        type: Number,
      },
    },
    company: Number,
    total: {
    type: [
      {
        shop: Number,
        q: Number,
      },
    ],
      default: [], // Для массивов дефолтное значение лучше делать пустой массив
    },
    barcodes: {
      type: [String],
    }, 
   sizes_all: {
    // { [shop]: [{ size, q, isDefect? }] }; isDefect counts defective pairs within q.
    type: Object,
    default: {},
  },
  },
  { versionKey: false, timestamps: true, collection: "products" } // ← обязательно
);

ProductSchema.pre("save", async function () {
  await ensureOpening(this.constructor.db);
});
ProductSchema.pre(["findOneAndUpdate", "deleteOne", "updateOne"], async function () {
  await ensureOpening(this.model.db);
});

function rememberStock(doc) {
  delete doc.$locals.saleMovement;
  delete doc.$locals.manualSizes;
  doc.$locals.stock = shopCounts(doc.sizes_all);
}
ProductSchema.post("init", rememberStock);
ProductSchema.post("save", rememberStock);

ProductSchema.pre("validate", function () {
  if (!this.isModified("sizes_all")) return;
  const current = shopCounts(this.sizes_all);
  if (this.isNew) {
    if (!this.total.length) this.total = Array.from(current, ([shop, q]) => ({ shop, q }));
    this.totalCount ??= this.total.reduce((sum, row) => sum + row.q, 0);
  } else if (!this.$locals.manualSizes) {
    if (!this.$locals.saleMovement) applyMovement(this, this.$locals.stock, current);
    this.$locals.stock = current;
  }
});

const Product = models.Product || model("Product", ProductSchema);

export default Product;
