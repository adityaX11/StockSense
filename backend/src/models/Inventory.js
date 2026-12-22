import mongoose from "mongoose";

const inventorySchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    warehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Warehouse",
      required: true,
    },
    availableQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    reservedQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    damagedQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    lastRestockedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

inventorySchema.index(
  { businessId: 1, productId: 1, warehouseId: 1 },
  { unique: true }
);
inventorySchema.index({ businessId: 1, warehouseId: 1 });
inventorySchema.index({ businessId: 1, availableQuantity: 1 });

export default mongoose.models.Inventory ||
  mongoose.model("Inventory", inventorySchema);
