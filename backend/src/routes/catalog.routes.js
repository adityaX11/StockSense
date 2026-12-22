import { Router } from "express";
import { asyncHandler, ok, created } from "../lib/api-response.js";
import { requireAuth, requireRole, ROLES } from "../middleware/auth.js";
import {
  categorySchema,
  productSchema,
  supplierSchema,
  warehouseSchema,
} from "../lib/validation.js";
import { toObjectId } from "../db/connection.js";
import { BadRequestError, NotFoundError } from "../lib/errors.js";
import Category from "../models/Category.js";
import Product from "../models/Product.js";
import Inventory from "../models/Inventory.js";
import Supplier from "../models/Supplier.js";
import Warehouse from "../models/Warehouse.js";
import { adjustInventory } from "../services/inventory/inventory.service.js";

const router = Router();

// --- CATEGORIES ---
router.get(
  "/categories",
  requireAuth,
  asyncHandler(async (req, res) => {
    const categories = await Category.find({ businessId: req.session.businessId })
      .sort({ name: 1 })
      .lean();
    return ok(res, { categories });
  })
);

router.post(
  "/categories",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const data = categorySchema.parse(req.body);
    const category = await Category.create({
      businessId: req.session.businessId,
      ...data,
    });
    return created(res, { category });
  })
);

router.delete(
  "/categories",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const id = req.query.id;
    const cId = toObjectId(id);
    if (!cId) throw new BadRequestError("Invalid category id");
    const deleted = await Category.findOneAndDelete({
      _id: cId,
      businessId: req.session.businessId,
    });
    if (!deleted) throw new NotFoundError("Category not found");
    return ok(res, { deletedId: id });
  })
);

// --- PRODUCTS ---
router.get(
  "/products",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bId = toObjectId(req.session.businessId);
    const search = String(req.query.search || "").trim();
    const categoryId = req.query.categoryId;

    const query = { businessId: bId, isActive: { $ne: false } };
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { sku: { $regex: search, $options: "i" } },
      ];
    }
    if (categoryId && toObjectId(categoryId)) {
      query.categoryId = toObjectId(categoryId);
    }

    const products = await Product.find(query)
      .populate("categoryId", "name color")
      .populate("supplierId", "name leadTimeDays")
      .sort({ createdAt: -1 })
      .lean();

    const stockAgg = await Inventory.aggregate([
      { $match: { businessId: bId, productId: { $in: products.map((p) => p._id) } } },
      { $group: { _id: "$productId", totalStock: { $sum: "$availableQuantity" } } },
    ]);
    const stockMap = new Map(stockAgg.map((s) => [String(s._id), s.totalStock]));

    return ok(res, {
      products: products.map((p) => ({
        ...p,
        totalStock: stockMap.get(String(p._id)) || 0,
      })),
    });
  })
);

router.post(
  "/products",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const data = productSchema.parse(req.body);
    const bId = toObjectId(req.session.businessId);

    const product = await Product.create({
      businessId: bId,
      sku: data.sku.toUpperCase(),
      name: data.name,
      description: data.description || "",
      categoryId: data.categoryId && toObjectId(data.categoryId) ? toObjectId(data.categoryId) : null,
      supplierId: data.supplierId && toObjectId(data.supplierId) ? toObjectId(data.supplierId) : null,
      unit: data.unit || "pcs",
      costPrice: data.costPrice,
      sellingPrice: data.sellingPrice,
      reorderPoint: data.reorderPoint ?? 10,
      reorderQuantity: data.reorderQuantity ?? 20,
      expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
      batchNumber: data.batchNumber || "",
      barcode: data.barcode || "",
    });

    const initialQty = Number(data.initialQuantity || 0);
    if (initialQty > 0) {
      let targetWarehouseId = data.warehouseId;
      if (!targetWarehouseId) {
        const defaultWh = await Warehouse.findOne({ businessId: bId }).sort({ createdAt: 1 }).lean();
        if (!defaultWh) {
          throw new BadRequestError("Create a warehouse before assigning initial stock.");
        }
        targetWarehouseId = String(defaultWh._id);
      }
      await adjustInventory({
        businessId: req.session.businessId,
        userId: req.session.userId,
        productId: product._id,
        warehouseId: targetWarehouseId,
        transactionType: "PURCHASE_IN",
        quantity: initialQty,
        notes: "Initial stock on product creation",
      });
    }

    return created(res, { product });
  })
);

router.get(
  "/products/:id",
  requireAuth,
  asyncHandler(async (req, res) => {
    const pId = toObjectId(req.params.id);
    if (!pId) throw new BadRequestError("Invalid product id");
    const product = await Product.findOne({ _id: pId, businessId: req.session.businessId })
      .populate("categoryId", "name color")
      .populate("supplierId", "name email leadTimeDays")
      .lean();
    if (!product) throw new NotFoundError("Product not found");

    const inventory = await Inventory.find({
      businessId: req.session.businessId,
      productId: pId,
    })
      .populate("warehouseId", "name code location")
      .lean();

    return ok(res, { product, inventory });
  })
);

router.patch(
  "/products/:id",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const pId = toObjectId(req.params.id);
    if (!pId) throw new BadRequestError("Invalid product id");
    const data = productSchema.partial().parse(req.body);
    const update = { ...data };
    if (update.sku) update.sku = update.sku.toUpperCase();
    if (update.expiryDate !== undefined) {
      update.expiryDate = update.expiryDate ? new Date(update.expiryDate) : null;
    }
    delete update.initialQuantity;
    delete update.warehouseId;

    const product = await Product.findOneAndUpdate(
      { _id: pId, businessId: req.session.businessId },
      { $set: update },
      { new: true }
    );
    if (!product) throw new NotFoundError("Product not found");
    return ok(res, { product });
  })
);

router.delete(
  "/products/:id",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const pId = toObjectId(req.params.id);
    if (!pId) throw new BadRequestError("Invalid product id");
    const product = await Product.findOneAndUpdate(
      { _id: pId, businessId: req.session.businessId },
      { $set: { isActive: false } },
      { new: true }
    );
    if (!product) throw new NotFoundError("Product not found");
    return ok(res, { deletedId: req.params.id });
  })
);

// --- SUPPLIERS ---
router.get(
  "/suppliers",
  requireAuth,
  asyncHandler(async (req, res) => {
    const suppliers = await Supplier.find({
      businessId: req.session.businessId,
      isActive: { $ne: false },
    })
      .sort({ name: 1 })
      .lean();
    return ok(res, { suppliers });
  })
);

router.post(
  "/suppliers",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const data = supplierSchema.parse(req.body);
    const supplier = await Supplier.create({
      businessId: req.session.businessId,
      ...data,
    });
    return created(res, { supplier });
  })
);

router.delete(
  "/suppliers",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const sId = toObjectId(req.query.id);
    if (!sId) throw new BadRequestError("Invalid supplier id");
    const deleted = await Supplier.findOneAndUpdate(
      { _id: sId, businessId: req.session.businessId },
      { $set: { isActive: false } },
      { new: true }
    );
    if (!deleted) throw new NotFoundError("Supplier not found");
    return ok(res, { deletedId: req.query.id });
  })
);

// --- WAREHOUSES ---
router.get(
  "/warehouses",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bId = toObjectId(req.session.businessId);
    const [warehouses, usageAgg, catAgg] = await Promise.all([
      Warehouse.find({ businessId: bId, isActive: { $ne: false } })
        .sort({ createdAt: 1 })
        .lean(),
      Inventory.aggregate([
        { $match: { businessId: bId } },
        {
          $lookup: {
            from: "products",
            localField: "productId",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        { $match: { "product.isActive": { $ne: false } } },
        {
          $group: {
            _id: "$warehouseId",
            totalUnits: { $sum: "$availableQuantity" },
            reservedUnits: { $sum: "$reservedQuantity" },
            damagedUnits: { $sum: "$damagedQuantity" },
            totalValue: {
              $sum: { $multiply: ["$availableQuantity", "$product.costPrice"] },
            },
            skuCount: { $sum: 1 },
          },
        },
      ]),
      Inventory.aggregate([
        { $match: { businessId: bId, availableQuantity: { $gt: 0 } } },
        {
          $lookup: {
            from: "products",
            localField: "productId",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        { $match: { "product.isActive": { $ne: false } } },
        {
          $lookup: {
            from: "categories",
            localField: "product.categoryId",
            foreignField: "_id",
            as: "category",
          },
        },
        { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: {
              warehouseId: "$warehouseId",
              categoryName: { $ifNull: ["$category.name", "Uncategorized"] },
              color: { $ifNull: ["$category.color", "#64748b"] },
            },
            units: { $sum: "$availableQuantity" },
            skuCount: { $sum: 1 },
          },
        },
        { $sort: { units: -1 } },
      ]),
    ]);

    const usageMap = new Map(usageAgg.map((u) => [String(u._id), u]));
    const catMap = new Map();
    for (const row of catAgg) {
      const key = String(row._id.warehouseId);
      if (!catMap.has(key)) catMap.set(key, []);
      catMap.get(key).push({
        name: row._id.categoryName,
        color: row._id.color,
        units: row.units,
        skuCount: row.skuCount,
      });
    }

    const enriched = warehouses.map((w) => {
      const u = usageMap.get(String(w._id));
      const cats = catMap.get(String(w._id)) || [];
      return {
        ...w,
        totalUnits: u?.totalUnits || 0,
        reservedUnits: u?.reservedUnits || 0,
        damagedUnits: u?.damagedUnits || 0,
        totalValue: Number((u?.totalValue || 0).toFixed(2)),
        skuCount: u?.skuCount || 0,
        categoryCount: cats.length,
        categories: cats,
      };
    });

    const orgTotalUnits = enriched.reduce((sum, w) => sum + w.totalUnits, 0);
    const orgTotalValue = Number(
      enriched.reduce((sum, w) => sum + w.totalValue, 0).toFixed(2)
    );

    return ok(res, {
      warehouses: enriched,
      orgTotals: {
        totalUnits: orgTotalUnits,
        totalValue: orgTotalValue,
        totalWarehouses: enriched.length,
      },
    });
  })
);

// Detailed item & category stock inside a specific warehouse (with live org-wide comparison)
router.get(
  "/warehouses/:id/stock",
  requireAuth,
  asyncHandler(async (req, res) => {
    const bId = toObjectId(req.session.businessId);
    const wId = toObjectId(req.params.id);
    if (!wId) throw new BadRequestError("Invalid warehouse id");

    const warehouse = await Warehouse.findOne({ _id: wId, businessId: bId }).lean();
    if (!warehouse) throw new NotFoundError("Warehouse not found in your business");

    const [whInventory, orgStockAgg, orgValueAgg] = await Promise.all([
      Inventory.find({ businessId: bId, warehouseId: wId })
        .populate({
          path: "productId",
          match: { isActive: { $ne: false } },
          populate: { path: "categoryId", select: "name color" },
        })
        .sort({ availableQuantity: -1 })
        .lean(),
      Inventory.aggregate([
        { $match: { businessId: bId } },
        {
          $group: {
            _id: "$productId",
            orgTotalAvailable: { $sum: "$availableQuantity" },
            orgTotalReserved: { $sum: "$reservedQuantity" },
          },
        },
      ]),
      Inventory.aggregate([
        { $match: { businessId: bId } },
        {
          $lookup: {
            from: "products",
            localField: "productId",
            foreignField: "_id",
            as: "product",
          },
        },
        { $unwind: "$product" },
        { $match: { "product.isActive": { $ne: false } } },
        {
          $group: {
            _id: null,
            orgTotalUnits: { $sum: "$availableQuantity" },
            orgTotalValue: {
              $sum: { $multiply: ["$availableQuantity", "$product.costPrice"] },
            },
          },
        },
      ]),
    ]);

    const orgStockMap = new Map(orgStockAgg.map((o) => [String(o._id), o]));
    const catBreakdownMap = new Map();
    const items = [];

    for (const row of whInventory) {
      const prod = row.productId;
      if (!prod) continue;
      const catName = prod.categoryId?.name || "Uncategorized";
      const catColor = prod.categoryId?.color || "#64748b";
      const itemValue = Number((row.availableQuantity * (prod.costPrice || 0)).toFixed(2));
      const orgStats = orgStockMap.get(String(prod._id)) || {
        orgTotalAvailable: row.availableQuantity,
        orgTotalReserved: row.reservedQuantity,
      };

      items.push({
        inventoryId: String(row._id),
        productId: String(prod._id),
        sku: prod.sku,
        name: prod.name,
        unit: prod.unit || "pcs",
        costPrice: prod.costPrice || 0,
        sellingPrice: prod.sellingPrice || 0,
        reorderPoint: prod.reorderPoint ?? 10,
        categoryName: catName,
        categoryColor: catColor,
        availableQuantity: row.availableQuantity,
        reservedQuantity: row.reservedQuantity,
        damagedQuantity: row.damagedQuantity,
        stockValue: itemValue,
        orgTotalAvailable: orgStats.orgTotalAvailable,
        expiryDate: prod.expiryDate || null,
        batchNumber: prod.batchNumber || "",
      });

      if (!catBreakdownMap.has(catName)) {
        catBreakdownMap.set(catName, {
          name: catName,
          color: catColor,
          skuCount: 0,
          totalUnits: 0,
          totalValue: 0,
        });
      }
      const entry = catBreakdownMap.get(catName);
      entry.skuCount += 1;
      entry.totalUnits += row.availableQuantity;
      entry.totalValue = Number((entry.totalValue + itemValue).toFixed(2));
    }

    const categoryBreakdown = Array.from(catBreakdownMap.values()).sort(
      (a, b) => b.totalUnits - a.totalUnits
    );
    const whTotals = {
      totalUnits: items.reduce((s, i) => s + i.availableQuantity, 0),
      totalSkus: items.length,
      totalValue: Number(items.reduce((s, i) => s + i.stockValue, 0).toFixed(2)),
    };
    const orgSummary = orgValueAgg[0]
      ? {
          totalUnits: orgValueAgg[0].orgTotalUnits,
          totalValue: Number(orgValueAgg[0].orgTotalValue.toFixed(2)),
        }
      : { totalUnits: 0, totalValue: 0 };

    return ok(res, {
      warehouse,
      items,
      categoryBreakdown,
      warehouseTotals: whTotals,
      orgSummary,
    });
  })
);

router.post(
  "/warehouses",
  requireAuth,
  requireRole(ROLES.ADMIN, ROLES.MANAGER),
  asyncHandler(async (req, res) => {
    const data = warehouseSchema.parse(req.body);
    const warehouse = await Warehouse.create({
      businessId: req.session.businessId,
      ...data,
      code: data.code.toUpperCase(),
    });
    return created(res, { warehouse });
  })
);

export default router;
