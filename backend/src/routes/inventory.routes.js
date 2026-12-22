import { Router } from "express";
import { asyncHandler, ok, created } from "../lib/api-response.js";
import { requireAuth, requireRole, ROLES } from "../middleware/auth.js";
import {
  inventoryAdjustSchema,
  purchaseOrderSchema,
  saleSchema,
  transferSchema,
} from "../lib/validation.js";
import {
  getWarehouseInventory,
  getInventorySummary,
  getInventoryTransactions,
  adjustInventory,
  transferStock,
  getExpiringProducts,
} from "../services/inventory/inventory.service.js";
import {
  createPurchaseOrder,
  getPurchaseHistory,
  receivePurchaseOrder,
} from "../services/inventory/purchase.service.js";
import { createSale, getSalesAnalytics } from "../services/inventory/sales.service.js";
import StockTransfer from "../models/StockTransfer.js";
import Sale from "../models/Sale.js";

const router = Router();

// --- INVENTORY ---
router.get(
  "/inventory",
  requireAuth,
  asyncHandler(async (req, res) => {
    const warehouseId = req.query.warehouseId || undefined;
    const [inventory, summary, transactions] = await Promise.all([
      getWarehouseInventory(req.session.businessId, { warehouseId, limit: 100 }),
      getInventorySummary(req.session.businessId, { warehouseId }),
      getInventoryTransactions(req.session.businessId, { warehouseId, limit: 25 }),
    ]);
    return ok(res, { inventory, summary, transactions });
  })
);

router.post(
  "/inventory",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = inventoryAdjustSchema.parse(req.body);
    const result = await adjustInventory({
      businessId: req.session.businessId,
      userId: req.session.userId,
      ...data,
    });
    return created(res, result);
  })
);

// --- TRANSFERS ---
router.get(
  "/transfers",
  requireAuth,
  asyncHandler(async (req, res) => {
    const transfers = await StockTransfer.find({ businessId: req.session.businessId })
      .populate("productId", "name sku")
      .populate("fromWarehouseId", "name code")
      .populate("toWarehouseId", "name code")
      .populate("performedBy", "name")
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return ok(res, { transfers });
  })
);

router.post(
  "/transfers",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const data = transferSchema.parse(req.body);
    const result = await transferStock({
      businessId: req.session.businessId,
      userId: req.session.userId,
      ...data,
    });
    return created(res, result);
  })
);

// --- EXPIRY ---
router.get(
  "/expiry",
  requireAuth,
  asyncHandler(async (req, res) => {
    const daysAhead = Number(req.query.daysAhead || 60);
    const products = await getExpiringProducts(req.session.businessId, {
      daysAhead,
      limit: 100,
    });
    return ok(res, { products });
  })
);

// --- PURCHASES ---
router.get(
  "/purchases",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const orders = await getPurchaseHistory(req.session.businessId, {
      supplierId: req.query.supplierId || undefined,
      limit: 50,
    });
    return ok(res, { orders });
  })
);

router.post(
  "/purchases",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const data = purchaseOrderSchema.parse(req.body);
    const order = await createPurchaseOrder({
      businessId: req.session.businessId,
      userId: req.session.userId,
      ...data,
    });
    return created(res, { order });
  })
);

router.patch(
  "/purchases",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const order = await receivePurchaseOrder({
      businessId: req.session.businessId,
      userId: req.session.userId,
      orderId: req.body.orderId,
    });
    return ok(res, { order });
  })
);

// --- SALES ---
router.get(
  "/sales",
  requireAuth,
  asyncHandler(async (req, res) => {
    const [sales, analytics] = await Promise.all([
      Sale.find({ businessId: req.session.businessId })
        .populate("warehouseId", "name code")
        .populate("items.productId", "name sku")
        .sort({ saleDate: -1 })
        .limit(50)
        .lean(),
      getSalesAnalytics(req.session.businessId, { days: 30 }),
    ]);
    return ok(res, { sales, analytics });
  })
);

router.post(
  "/sales",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = saleSchema.parse(req.body);
    const sale = await createSale({
      businessId: req.session.businessId,
      userId: req.session.userId,
      ...data,
    });
    return created(res, { sale });
  })
);

export default router;
