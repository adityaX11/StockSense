import mongoose from "mongoose";

const supplierSchema = new mongoose.Schema(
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
      maxlength: 140,
    },
    contactPerson: { type: String, trim: true, default: "" },
    email: { type: String, trim: true, lowercase: true, default: "" },
    phone: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    leadTimeDays: { type: Number, default: 7, min: 0 },
    paymentTerms: { type: String, default: "Net 30" },
    minimumOrderValue: { type: Number, default: 0, min: 0 },
    rating: { type: Number, default: 4, min: 1, max: 5 },
    notes: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

supplierSchema.index({ businessId: 1, name: 1 });

export default mongoose.models.Supplier ||
  mongoose.model("Supplier", supplierSchema);
