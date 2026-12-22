import mongoose from "mongoose";
import Inventory from "../../models/Inventory.js";
import Product from "../../models/Product.js";
import Warehouse from "../../models/Warehouse.js";
import StockTransaction from "../../models/StockTransaction.js";
import StockTransfer from "../../models/StockTransfer.js";
import Notification from "../../models/Notification.js";
import { BadRequestError, NotFoundError } from "../../lib/errors.js";
import { toObjectId } from "../../db/connection.js";

async function maybeCreateStockNotification({
  businessId,
  product,
  newQuantity,
}) {
  if (newQuantity === 0) {
    await Notification.create({
      businessId,
      type: "OUT_OF_STOCK",
      severity: "critical",
      title: `Out of Stock: ${product.name}`,
      message: `${product.name} (${product.sku}) has reached 0 available units.`,
      link: "/dashboard/inventory",
    });
  } else if (newQuantity <= (product.reorderPoint ?? 10)) {
    await Notification.create({
      businessId,
      type: "LOW_STOCK",
      severity: "warning",
      title: `Low Stock Alert: ${product.name}`,
      message: `${product.name} (${product.sku}) is down to ${newQuantity} ${product.unit || "units"} (reorder point: ${product.reorderPoint ?? 10}).`,
      link: "/dashboard/inventory",
    });
  }
}

export async function getInventorySummary(businessId, { warehouseId } = {}) {
  const bId = toObjectId(businessId);
  const match = { businessId: bId };
  if (warehouseId) {
    const wId = toObjectId(warehouseId);
    if (!wId) throw new BadRequestError("Invalid warehouseId");
    const wh = await Warehouse.findOne({ _id: wId, businessId: bId }).lean();
    if (!wh) throw new NotFoundError("Warehouse not found in your business");
    match.warehouseId = wId;
  }

  const [agg, totalProducts, warehouses] = await Promise.all([
    Inventory.aggregate([
      { $match: match },
      {
        $lookup: {
          from: "products",
          localField: "productId",
          foreignField: "_id",
          as: "product",
        },
      },
      { $unwind: "$product" },
      {
        $match: {
          "product.businessId": bId,
          "product.isActive": { $ne: false },
        },
      },
      {
        $group: {
          _id: null,
          totalAvailableUnits: { $sum: "$availableQuantity" },
          totalReservedUnits: { $sum: "$reservedQuantity" },
          totalDamagedUnits: { $sum: "$damagedQuantity" },
          totalCostValue: {
            $sum: { $multiply: ["$availableQuantity", "$product.costPrice"] },
          },
          totalRetailValue: {
            $sum: {
              $multiply: ["$availableQuantity", "$product.sellingPrice"],
            },
          },
          lowStockCount: {
            $sum: {
              $cond: [
                {
                  $and: [
                    { $gt: ["$availableQuantity", 0] },
                    { $lte: ["$availableQuantity", "$product.reorderPoint"] },
                  ],
                },
                1,
                0,
              ],
            },
          },
          outOfStockCount: {
            $sum: {
              $cond: [{ $lte: ["$availableQuantity", 0] }, 1, 0],
            },
          },
          skuWarehouseRecords: { $sum: 1 },
        },
      },
    ]),
    Product.countDocuments({ businessId: bId, isActive: { $ne: false } }),
    Warehouse.countDocuments({ businessId: bId, isActive: { $ne: false } }),
  ]);

  const stats = agg[0] || {
    totalAvailableUnits: 0,
    totalReservedUnits: 0,
    totalDamagedUnits: 0,
    totalCostValue: 0,
    totalRetailValue: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    skuWarehouseRecords: 0,
  };

  return {
    totalProducts,
    totalWarehouses: warehouses,
    totalAvailableUnits: stats.totalAvailableUnits,
    totalReservedUnits: stats.totalReservedUnits,
    totalDamagedUnits: stats.totalDamagedUnits,
    inventoryCostValue: Number(stats.totalCostValue.toFixed(2)),
    inventoryRetailValue: Number(stats.totalRetailValue.toFixed(2)),
    potentialGrossMargin: Number(
      (stats.totalRetailValue - stats.totalCostValue).toFixed(2)
    ),
    lowStockCount: stats.lowStockCount,
    outOfStockCount: stats.outOfStockCount,
    skuWarehouseRecords: stats.skuWarehouseRecords,
  };
}

export async function getLowStockProducts(
  businessId,
  { warehouseId, limit = 15 } = {}
) {
  const bId = toObjectId(businessId);
  const match = { businessId: bId, availableQuantity: { $gt: 0 } };
  if (warehouseId) {
    const wId = toObjectId(warehouseId);
    if (!wId) throw new BadRequestError("Invalid warehouseId");
    const wh = await Warehouse.findOne({ _id: wId, businessId: bId }).lean();
    if (!wh) throw new NotFoundError("Warehouse not found in your business");
    match.warehouseId = wId;
  }

  return Inventory.aggregate([
    { $match: match },
    {
      $lookup: {
        from: "products",
        localField: "productId",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: "$product" },
    {
      $match: {
        "product.businessId": bId,
        $expr: { $lte: ["$availableQuantity", "$product.reorderPoint"] },
      },
    },
    {
      $lookup: {
        from: "warehouses",
        localField: "warehouseId",
        foreignField: "_id",
        as: "warehouse",
      },
    },
    { $unwind: { path: "$warehouse", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        productId: "$product._id",
        sku: "$product.sku",
        productName: "$product.name",
        unit: "$product.unit",
        warehouseId: "$warehouse._id",
        warehouseName: "$warehouse.name",
        availableQuantity: 1,
        reorderPoint: "$product.reorderPoint",
        reorderQuantity: "$product.reorderQuantity",
        costPrice: "$product.costPrice",
        deficit: { $subtract: ["$product.reorderPoint", "$availableQuantity"] },
      },
    },
    { $sort: { availableQuantity: 1 } },
    { $limit: Math.min(Math.max(Number(limit) || 10, 1), 50) },
  ]);
}

export async function getOutOfStockProducts(
  businessId,
  { warehouseId, limit = 15 } = {}
) {
  const bId = toObjectId(businessId);
  const match = { businessId: bId, availableQuantity: { $lte: 0 } };
  if (warehouseId) {
    const wId = toObjectId(warehouseId);
    if (!wId) throw new BadRequestError("Invalid warehouseId");
    const wh = await Warehouse.findOne({ _id: wId, businessId: bId }).lean();
    if (!wh) throw new NotFoundError("Warehouse not found in your business");
    match.warehouseId = wId;
  }

  return Inventory.aggregate([
    { $match: match },
    {
      $lookup: {
        from: "products",
        localField: "productId",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: "$product" },
    { $match: { "product.businessId": bId } },
    {
      $lookup: {
        from: "warehouses",
        localField: "warehouseId",
        foreignField: "_id",
        as: "warehouse",
      },
    },
    { $unwind: { path: "$warehouse", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        productId: "$product._id",
        sku: "$product.sku",
        productName: "$product.name",
        warehouseId: "$warehouse._id",
        warehouseName: "$warehouse.name",
        availableQuantity: 1,
        reorderPoint: "$product.reorderPoint",
        reorderQuantity: "$product.reorderQuantity",
        costPrice: "$product.costPrice",
      },
    },
    { $limit: Math.min(Math.max(Number(limit) || 15, 1), 50) },
  ]);
}

export async function getExpiringProducts(
  businessId,
  { daysAhead = 30, limit = 20 } = {}
) {
  const bId = toObjectId(businessId);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() + Math.min(Math.max(Number(daysAhead) || 30, 1), 365));

  const products = await Product.find({
    businessId: bId,
    isActive: { $ne: false },
    expiryDate: { $ne: null, $lte: cutoff },
  })
    .sort({ expiryDate: 1 })
    .limit(Math.min(Math.max(Number(limit) || 20, 1), 100))
    .lean();

  const productIds = products.map((p) => p._id);
  const stockAgg = await Inventory.aggregate([
    { $match: { businessId: bId, productId: { $in: productIds } } },
    { $group: { _id: "$productId", totalStock: { $sum: "$availableQuantity" } } },
  ]);
  const stockMap = new Map(stockAgg.map((s) => [String(s._id), s.totalStock]));

  const now = Date.now();
  return products.map((p) => {
    const daysLeft = Math.ceil(
      (new Date(p.expiryDate).getTime() - now) / (1000 * 60 * 60 * 24)
    );
    return {
      productId: String(p._id),
      sku: p.sku,
      name: p.name,
      batchNumber: p.batchNumber || "",
      expiryDate: p.expiryDate,
      daysUntilExpiry: daysLeft,
      isExpired: daysLeft < 0,
      availableQuantity: stockMap.get(String(p._id)) || 0,
      valueAtRisk: Number(
        ((stockMap.get(String(p._id)) || 0) * p.costPrice).toFixed(2)
      ),
    };
  });
}

export async function getWarehouseInventory(
  businessId,
  { warehouseId, limit = 50 } = {}
) {
  const bId = toObjectId(businessId);
  const match = { businessId: bId };
  if (warehouseId) {
    const wId = toObjectId(warehouseId);
    if (!wId) throw new BadRequestError("Invalid warehouseId");
    const wh = await Warehouse.findOne({ _id: wId, businessId: bId }).lean();
    if (!wh) throw new NotFoundError("Warehouse not found in your business");
    match.warehouseId = wId;
  }

  return Inventory.find(match)
    .populate("productId", "name sku unit costPrice sellingPrice reorderPoint")
    .populate("warehouseId", "name code location")
    .sort({ updatedAt: -1 })
    .limit(Math.min(Math.max(Number(limit) || 50, 1), 200))
    .lean();
}

export async function adjustInventory({
  businessId,
  userId,
  productId,
  warehouseId,
  transactionType,
  quantity,
  notes = "",
  referenceId = "",
}) {
  const bId = toObjectId(businessId);
  const pId = toObjectId(productId);
  const wId = toObjectId(warehouseId);
  if (!pId || !wId) throw new BadRequestError("Invalid productId or warehouseId");

  const [product, warehouse] = await Promise.all([
    Product.findOne({ _id: pId, businessId: bId }).lean(),
    Warehouse.findOne({ _id: wId, businessId: bId }).lean(),
  ]);
  if (!product) throw new NotFoundError("Product not found in your business");
  if (!warehouse) throw new NotFoundError("Warehouse not found in your business");

  let inventory = await Inventory.findOne({
    businessId: bId,
    productId: pId,
    warehouseId: wId,
  });

  if (!inventory) {
    inventory = new Inventory({
      businessId: bId,
      productId: pId,
      warehouseId: wId,
      availableQuantity: 0,
      reservedQuantity: 0,
      damagedQuantity: 0,
    });
  }

  const prev = inventory.availableQuantity;
  let delta = Number(quantity);

  if (transactionType === "SALE_OUT" || transactionType === "DAMAGE") {
    delta = -Math.abs(delta);
  } else if (transactionType === "PURCHASE_IN" || transactionType === "RETURN_IN") {
    delta = Math.abs(delta);
  }

  const next = prev + delta;
  if (next < 0) {
    throw new BadRequestError(
      `Insufficient stock for ${product.name} in ${warehouse.name}. Available: ${prev}, requested change: ${delta}.`
    );
  }

  inventory.availableQuantity = next;
  if (transactionType === "DAMAGE") {
    inventory.damagedQuantity += Math.abs(Number(quantity));
  }
  if (delta > 0) {
    inventory.lastRestockedAt = new Date();
  }
  await inventory.save();

  const txn = await StockTransaction.create({
    businessId: bId,
    productId: pId,
    warehouseId: wId,
    transactionType,
    quantity: delta,
    previousQuantity: prev,
    newQuantity: next,
    referenceId,
    notes,
    performedBy: toObjectId(userId),
  });

  await maybeCreateStockNotification({
    businessId: bId,
    product,
    newQuantity: next,
  });

  return { inventory, transaction: txn };
}

export async function transferStock({
  businessId,
  userId,
  productId,
  fromWarehouseId,
  toWarehouseId,
  quantity,
  notes = "",
}) {
  if (String(fromWarehouseId) === String(toWarehouseId)) {
    throw new BadRequestError("Source and destination warehouses must differ.");
  }

  const bId = toObjectId(businessId);
  const pId = toObjectId(productId);
  const fromId = toObjectId(fromWarehouseId);
  const toId = toObjectId(toWarehouseId);

  if (!pId || !fromId || !toId) {
    throw new BadRequestError("Invalid product or warehouse IDs.");
  }

  const [product, fromWh, toWh] = await Promise.all([
    Product.findOne({ _id: pId, businessId: bId }).lean(),
    Warehouse.findOne({ _id: fromId, businessId: bId }).lean(),
    Warehouse.findOne({ _id: toId, businessId: bId }).lean(),
  ]);
  if (!product) throw new NotFoundError("Product not found");
  if (!fromWh || !toWh) throw new NotFoundError("Warehouse not found");

  const qty = Math.abs(Number(quantity));
  if (qty <= 0) throw new BadRequestError("Transfer quantity must be positive");

  const transferNumber = `TRF-${Date.now().toString(36).toUpperCase()}`;

  // Decrement source first (atomic check prevents negative stock)
  const sourceInv = await Inventory.findOneAndUpdate(
    {
      businessId: bId,
      productId: pId,
      warehouseId: fromId,
      availableQuantity: { $gte: qty },
    },
    { $inc: { availableQuantity: -qty } },
    { new: true }
  );

  if (!sourceInv) {
    throw new BadRequestError(
      `Insufficient stock of ${product.name} in ${fromWh.name} to transfer ${qty} units.`
    );
  }

  const destInv = await Inventory.findOneAndUpdate(
    { businessId: bId, productId: pId, warehouseId: toId },
    { $inc: { availableQuantity: qty }, $set: { lastRestockedAt: new Date() } },
    { new: true, upsert: true }
  );

  const transfer = await StockTransfer.create({
    businessId: bId,
    transferNumber,
    productId: pId,
    fromWarehouseId: fromId,
    toWarehouseId: toId,
    quantity: qty,
    status: "COMPLETED",
    notes,
    performedBy: toObjectId(userId),
  });

  await StockTransaction.insertMany([
    {
      businessId: bId,
      productId: pId,
      warehouseId: fromId,
      transactionType: "TRANSFER_OUT",
      quantity: -qty,
      previousQuantity: sourceInv.availableQuantity + qty,
      newQuantity: sourceInv.availableQuantity,
      referenceId: transferNumber,
      notes: notes || `Transferred to ${toWh.name}`,
      performedBy: toObjectId(userId),
    },
    {
      businessId: bId,
      productId: pId,
      warehouseId: toId,
      transactionType: "TRANSFER_IN",
      quantity: qty,
      previousQuantity: destInv.availableQuantity - qty,
      newQuantity: destInv.availableQuantity,
      referenceId: transferNumber,
      notes: notes || `Transferred from ${fromWh.name}`,
      performedBy: toObjectId(userId),
    },
  ]);

  await Notification.create({
    businessId: bId,
    type: "TRANSFER_COMPLETED",
    severity: "info",
    title: `Stock Transfer ${transferNumber}`,
    message: `Moved ${qty} units of ${product.name} from ${fromWh.name} to ${toWh.name}.`,
    link: "/dashboard/transfers",
  });

  return { transfer, sourceInventory: sourceInv, destinationInventory: destInv };
}

export async function getInventoryTransactions(
  businessId,
  { productId, warehouseId, transactionType, limit = 30 } = {}
) {
  const bId = toObjectId(businessId);
  const query = { businessId: bId };
  if (productId && mongoose.Types.ObjectId.isValid(productId)) {
    query.productId = toObjectId(productId);
  }
  if (warehouseId && mongoose.Types.ObjectId.isValid(warehouseId)) {
    query.warehouseId = toObjectId(warehouseId);
  }
  if (transactionType) query.transactionType = transactionType;

  return StockTransaction.find(query)
    .populate("productId", "name sku")
    .populate("warehouseId", "name code")
    .populate("performedBy", "name email")
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(Number(limit) || 30, 1), 100))
    .lean();
}
