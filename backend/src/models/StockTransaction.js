import mongoose from "mongoose";

const stockTransactionSchema = new mongoose.Schema(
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
    transactionType: {
      type: String,
      enum: [
        "PURCHASE_IN",
        "SALE_OUT",
        "TRANSFER_IN",
        "TRANSFER_OUT",
        "ADJUSTMENT",
        "DAMAGE",
        "RETURN_IN",
      ],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    previousQuantity: {
      type: Number,
      default: 0,
    },
    newQuantity: {
      type: Number,
      default: 0,
    },
    referenceId: {
      type: String,
      default: "",
    },
    notes: {
      type: String,
      default: "",
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

stockTransactionSchema.index({ businessId: 1, createdAt: -1 });
stockTransactionSchema.index({ businessId: 1, productId: 1, createdAt: -1 });
stockTransactionSchema.index({ businessId: 1, transactionType: 1 });

export default mongoose.models.StockTransaction ||
  mongoose.model("StockTransaction", stockTransactionSchema);
