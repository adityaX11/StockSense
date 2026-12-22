import { Router } from "express";
import { asyncHandler, ok } from "../lib/api-response.js";
import { requireAuth, requireRole, ROLES } from "../middleware/auth.js";
import { toObjectId } from "../db/connection.js";
import {
  getInventorySummary,
  getLowStockProducts,
  getExpiringProducts,
  getInventoryTransactions,
} from "../services/inventory/inventory.service.js";
import {
  getSalesAnalytics,
  getTopSellingProducts,
  getSlowMovingProducts,
} from "../services/inventory/sales.service.js";
import Document from "../models/Document.js";
import Notification from "../models/Notification.js";
import PurchaseOrder from "../models/PurchaseOrder.js";
import Product from "../models/Product.js";

const router = Router();

router.get(
  "/dashboard/summary",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bId = toObjectId(req.session.businessId);
    const [
      inventorySummary,
      salesAnalytics,
      lowStock,
      topSelling,
      expiring,
      recentTransactions,
      documentStats,
      unreadNotifications,
    ] = await Promise.all([
      getInventorySummary(req.session.businessId),
      getSalesAnalytics(req.session.businessId, { days: 30 }),
      getLowStockProducts(req.session.businessId, { limit: 6 }),
      getTopSellingProducts(req.session.businessId, { days: 30, limit: 5 }),
      getExpiringProducts(req.session.businessId, { daysAhead: 30, limit: 5 }),
      getInventoryTransactions(req.session.businessId, { limit: 8 }),
      Document.aggregate([
        { $match: { businessId: bId, status: { $ne: "DELETED" } } },
        { $group: { _id: "$status", count: { $sum: 1 }, chunks: { $sum: "$totalChunks" } } },
      ]),
      Notification.countDocuments({ businessId: bId, isRead: false }),
    ]);

    const kbSummary = documentStats.reduce(
      (acc, row) => {
        acc.totalDocuments += row.count;
        acc.totalChunks += row.chunks;
        if (row._id === "COMPLETED") acc.completedDocuments += row.count;
        if (row._id === "FAILED") acc.failedDocuments += row.count;
        if (row._id === "PROCESSING" || row._id === "QUEUED") {
          acc.processingDocuments += row.count;
        }
        return acc;
      },
      {
        totalDocuments: 0,
        completedDocuments: 0,
        failedDocuments: 0,
        processingDocuments: 0,
        totalChunks: 0,
      }
    );

    return ok(res, {
      inventorySummary,
      salesAnalytics,
      lowStock,
      topSelling,
      expiring,
      recentTransactions,
      kbSummary,
      unreadNotifications,
    });
  })
);

router.get(
  "/analytics",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const days = Number(req.query.days || 30);
    const bId = toObjectId(req.session.businessId);
    const since = new Date();
    since.setDate(since.getDate() - Math.min(Math.max(days, 7), 365));

    const [
      inventorySummary,
      salesAnalytics,
      topSelling,
      slowMoving,
      purchaseSpend,
      categoryBreakdown,
    ] = await Promise.all([
      getInventorySummary(req.session.businessId),
      getSalesAnalytics(req.session.businessId, { days }),
      getTopSellingProducts(req.session.businessId, { days, limit: 10 }),
      getSlowMovingProducts(req.session.businessId, { days: Math.max(days, 30), limit: 10 }),
      PurchaseOrder.aggregate([
        {
          $match: {
            businessId: bId,
            status: { $ne: "CANCELLED" },
            createdAt: { $gte: since },
          },
        },
        { $group: { _id: null, totalSpend: { $sum: "$totalAmount" }, orderCount: { $sum: 1 } } },
      ]),
      Product.aggregate([
        { $match: { businessId: bId, isActive: { $ne: false } } },
        {
          $lookup: {
            from: "categories",
            localField: "categoryId",
            foreignField: "_id",
            as: "category",
          },
        },
        { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
        { $group: { _id: { $ifNull: ["$category.name", "Uncategorized"] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    return ok(res, {
      inventorySummary,
      salesAnalytics,
      topSelling,
      slowMoving,
      purchaseSummary: purchaseSpend[0] || { totalSpend: 0, orderCount: 0 },
      categoryBreakdown: categoryBreakdown.map((c) => ({ name: c._id, count: c.count })),
    });
  })
);

router.get(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    const notifications = await Notification.find({
      businessId: req.session.businessId,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return ok(res, { notifications, unreadCount });
  })
);

router.patch(
  "/notifications",
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.body.markAllRead) {
      await Notification.updateMany(
        { businessId: req.session.businessId, isRead: false },
        { $set: { isRead: true } }
      );
    } else if (req.body.id && toObjectId(req.body.id)) {
      await Notification.findOneAndUpdate(
        { _id: toObjectId(req.body.id), businessId: req.session.businessId },
        { $set: { isRead: true } }
      );
    }
    return ok(res, { updated: true });
  })
);

export default router;
