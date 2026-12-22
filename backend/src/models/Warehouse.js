import mongoose from "mongoose";

const warehouseSchema = new mongoose.Schema(
  {
    businessId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    location: {
      type: String,
      trim: true,
      default: "",
    },
    managerName: {
      type: String,
      trim: true,
      default: "",
    },
    capacity: {
      type: Number,
      default: 10000,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

warehouseSchema.index({ businessId: 1, code: 1 }, { unique: true });

export default mongoose.models.Warehouse ||
  mongoose.model("Warehouse", warehouseSchema);
