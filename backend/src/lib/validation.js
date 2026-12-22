import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  businessName: z.string().trim().min(2).max(120),
  industry: z.string().trim().max(80).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(300).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
});

export const productSchema = z.object({
  sku: z.string().trim().min(1).max(60),
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional(),
  categoryId: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  unit: z.string().trim().max(30).optional(),
  costPrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  reorderPoint: z.coerce.number().min(0).optional(),
  reorderQuantity: z.coerce.number().min(1).optional(),
  expiryDate: z.string().optional().nullable(),
  batchNumber: z.string().trim().max(80).optional(),
  barcode: z.string().trim().max(80).optional(),
  initialQuantity: z.coerce.number().min(0).optional(),
  warehouseId: z.string().optional().nullable(),
});

export const warehouseSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().min(1).max(30),
  location: z.string().trim().max(240).optional(),
  managerName: z.string().trim().max(100).optional(),
  capacity: z.coerce.number().min(0).optional(),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(1).max(140),
  contactPerson: z.string().trim().max(100).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional(),
  address: z.string().trim().max(300).optional(),
  leadTimeDays: z.coerce.number().min(0).max(365).optional(),
  paymentTerms: z.string().trim().max(80).optional(),
  minimumOrderValue: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().min(1).max(5).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const inventoryAdjustSchema = z.object({
  productId: z.string().min(1),
  warehouseId: z.string().min(1),
  transactionType: z.enum([
    "PURCHASE_IN",
    "SALE_OUT",
    "ADJUSTMENT",
    "DAMAGE",
    "RETURN_IN",
  ]),
  quantity: z.coerce.number().refine((v) => v !== 0, "Quantity cannot be zero"),
  notes: z.string().trim().max(500).optional(),
  referenceId: z.string().trim().max(100).optional(),
});

export const purchaseOrderSchema = z.object({
  supplierId: z.string().min(1),
  warehouseId: z.string().min(1),
  expectedDate: z.string().optional().nullable(),
  notes: z.string().trim().max(500).optional(),
  status: z.enum(["DRAFT", "ORDERED", "RECEIVED"]).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
        unitCost: z.coerce.number().min(0),
      })
    )
    .min(1),
});

export const saleSchema = z.object({
  customerName: z.string().trim().max(120).optional(),
  warehouseId: z.string().min(1),
  paymentMethod: z
    .enum(["CASH", "CARD", "BANK_TRANSFER", "CREDIT"])
    .optional(),
  notes: z.string().trim().max(500).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
        unitPrice: z.coerce.number().min(0),
      })
    )
    .min(1),
});

export const transferSchema = z.object({
  productId: z.string().min(1),
  fromWarehouseId: z.string().min(1),
  toWarehouseId: z.string().min(1),
  quantity: z.coerce.number().int().min(1),
  notes: z.string().trim().max(500).optional(),
});

export const knowledgeSearchSchema = z.object({
  query: z.string().trim().min(1).max(1000),
  topK: z.coerce.number().int().min(1).max(20).optional(),
  documentIds: z.array(z.string()).optional(),
  hybrid: z.boolean().optional(),
  threshold: z.coerce.number().min(0).max(1).optional(),
});

export const aiChatSchema = z.object({
  conversationId: z.string().optional().nullable(),
  message: z.string().trim().min(1).max(4000),
  mode: z.enum(["knowledge", "inventory", "smart"]).optional(),
  documentIds: z.array(z.string()).optional(),
});

export const conversationCreateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  mode: z.enum(["knowledge", "inventory", "smart"]).optional(),
});

export const conversationUpdateSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  mode: z.enum(["knowledge", "inventory", "smart"]).optional(),
  clearMessages: z.boolean().optional(),
});

export const businessSettingsSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  industry: z.string().trim().max(80).optional(),
  settings: z
    .object({
      currency: z.string().trim().min(3).max(5).optional(),
      timezone: z.string().trim().max(60).optional(),
      lowStockThreshold: z.coerce.number().int().min(0).optional(),
      expiryAlertDays: z.coerce.number().int().min(1).max(365).optional(),
      ragConfig: z
        .object({
          chunkSize: z.coerce.number().int().min(200).max(4000).optional(),
          chunkOverlap: z.coerce.number().int().min(0).max(1000).optional(),
          topK: z.coerce.number().int().min(1).max(20).optional(),
          relevanceThreshold: z.coerce.number().min(0).max(1).optional(),
          hybridEnabled: z.boolean().optional(),
          embeddingModel: z.string().trim().min(1).optional(),
          chunkingVersion: z.string().trim().min(1).optional(),
        })
        .optional(),
    })
    .optional(),
});
