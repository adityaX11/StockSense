import mongoose from "mongoose";

const saleItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    unitCost: { type: Number, default: 0, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const saleSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    invoiceNumber: {
      type: String,
      required: true,
      trim: true,
    },
    customerName: {
      type: String,
      trim: true,
      default: "Walk-in Customer",
    },
    warehouseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Warehouse",
      required: true,
    },
    items: {
      type: [saleItemSchema],
      validate: [(v) => v.length > 0, "At least one item is required"],
    },
    totalAmount: { type: Number, required: true, min: 0 },
    totalCost: { type: Number, default: 0, min: 0 },
    grossProfit: { type: Number, default: 0 },
    paymentMethod: {
      type: String,
      enum: ["CASH", "CARD", "BANK_TRANSFER", "CREDIT"],
      default: "CARD",
    },
    status: {
      type: String,
      enum: ["COMPLETED", "PENDING", "REFUNDED"],
      default: "COMPLETED",
    },
    saleDate: { type: Date, default: Date.now },
    notes: { type: String, default: "" },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

saleSchema.index({ businessId: 1, invoiceNumber: 1 }, { unique: true });
saleSchema.index({ businessId: 1, saleDate: -1 });
saleSchema.index({ businessId: 1, "items.productId": 1 });

export default mongoose.models.Sale || mongoose.model("Sale", saleSchema);
