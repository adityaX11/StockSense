import { Router } from "express";
import { asyncHandler, ok } from "../lib/api-response.js";
import { requireInternalServiceKey, ROLES } from "../middleware/auth.js";
import { ForbiddenError } from "../lib/errors.js";
import { toObjectId } from "../db/connection.js";
import {
  getInventorySummary,
  getLowStockProducts,
  getOutOfStockProducts,
  getExpiringProducts,
  getWarehouseInventory,
  getInventoryTransactions,
} from "../services/inventory/inventory.service.js";
import {
  getSalesAnalytics,
  getTopSellingProducts,
  getSlowMovingProducts,
} from "../services/inventory/sales.service.js";
import { getPurchaseHistory } from "../services/inventory/purchase.service.js";
import Product from "../models/Product.js";
import Inventory from "../models/Inventory.js";
import Supplier from "../models/Supplier.js";
import Warehouse from "../models/Warehouse.js";

/**
 * Private read-only endpoints consumed exclusively by the Python FastAPI
 * Function Calling layer using the shared X-Service-Key header.
 */
const router = Router();
router.use(requireInternalServiceKey);

router.post(
  "/tools/:toolName",
  asyncHandler(async (req, res) => {
    const { businessId, role } = req.internalContext;
    const args = req.body?.args || {};
    const toolName = req.params.toolName;

    if (
      (toolName === "getSalesAnalytics" || toolName === "getPurchaseHistory") &&
      role === ROLES.EMPLOYEE
    ) {
      throw new ForbiddenError(`Role ${role} cannot execute ${toolName}.`);
    }

    const bId = toObjectId(businessId);
    let output;

    switch (toolName) {
      case "getInventorySummary":
        output = await getInventorySummary(businessId, { warehouseId: args.warehouseId });
        break;
      case "getLowStockProducts":
        output = await getLowStockProducts(businessId, args);
        break;
      case "getOutOfStockProducts":
        output = await getOutOfStockProducts(businessId, args);
        break;
      case "getExpiringProducts":
        output = await getExpiringProducts(businessId, args);
        break;
      case "getTopSellingProducts":
        output = await getTopSellingProducts(businessId, args);
        break;
      case "getSlowMovingProducts":
        output = await getSlowMovingProducts(businessId, args);
        break;
      case "getSalesAnalytics":
        output = await getSalesAnalytics(businessId, args);
        break;
      case "getSupplierDetails": {
        const q = { businessId: bId, isActive: { $ne: false } };
        if (args.query) q.name = { $regex: String(args.query), $options: "i" };
        output = await Supplier.find(q)
          .select("name contactPerson email phone leadTimeDays paymentTerms minimumOrderValue rating")
          .limit(20)
          .lean();
        break;
      }
      case "getPurchaseHistory": {
        const orders = await getPurchaseHistory(businessId, args);
        output = orders.map((po) => ({
          orderNumber: po.orderNumber,
          supplier: po.supplierId?.name || "",
          warehouse: po.warehouseId?.name || "",
          totalAmount: po.totalAmount,
          status: po.status,
          createdAt: po.createdAt,
        }));
        break;
      }
      case "getWarehouseInventory": {
        const [warehouses, items] = await Promise.all([
          Warehouse.find({ businessId: bId, isActive: { $ne: false } })
            .select("name code location capacity managerName")
            .lean(),
          getWarehouseInventory(businessId, args),
        ]);
        output = {
          warehouses,
          inventory: items.map((it) => ({
            warehouse: it.warehouseId?.name || "",
            product: it.productId?.name || "",
            sku: it.productId?.sku || "",
            availableQuantity: it.availableQuantity,
            reservedQuantity: it.reservedQuantity,
            damagedQuantity: it.damagedQuantity,
          })),
        };
        break;
      }
      case "getProductDetails": {
        const q = String(args.query || "").trim();
        const products = await Product.find({
          businessId: bId,
          isActive: { $ne: false },
          $or: [
            { name: { $regex: q, $options: "i" } },
            { sku: { $regex: q, $options: "i" } },
          ],
        })
          .populate("categoryId", "name")
          .populate("supplierId", "name leadTimeDays paymentTerms minimumOrderValue")
          .limit(10)
          .lean();

        output = [];
        for (const p of products) {
          const inv = await Inventory.find({ businessId: bId, productId: p._id })
            .populate("warehouseId", "name code")
            .lean();
          output.push({
            sku: p.sku,
            name: p.name,
            costPrice: p.costPrice,
            sellingPrice: p.sellingPrice,
            reorderPoint: p.reorderPoint,
            reorderQuantity: p.reorderQuantity,
            supplier: p.supplierId || null,
            totalAvailable: inv.reduce((sum, r) => sum + r.availableQuantity, 0),
            warehouses: inv.map((r) => ({
              warehouse: r.warehouseId?.name || "",
              availableQuantity: r.availableQuantity,
            })),
          });
        }
        break;
      }
      case "getInventoryTransactions": {
        const txns = await getInventoryTransactions(businessId, args);
        output = txns.map((t) => ({
          date: t.createdAt,
          type: t.transactionType,
          product: t.productId?.name || "",
          sku: t.productId?.sku || "",
          warehouse: t.warehouseId?.name || "",
          quantityChange: t.quantity,
          newQuantity: t.newQuantity,
          notes: t.notes,
        }));
        break;
      }
      default:
        throw new ForbiddenError(`Unknown or disallowed tool: ${toolName}`);
    }

    return ok(res, { tool: toolName, output });
  })
);

export default router;
