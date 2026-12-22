import Sale from "../../models/Sale.js";
import Product from "../../models/Product.js";
import Warehouse from "../../models/Warehouse.js";
import Inventory from "../../models/Inventory.js";
import { toObjectId } from "../../db/connection.js";
import { BadRequestError, NotFoundError } from "../../lib/errors.js";
import { adjustInventory } from "./inventory.service.js";

export async function createSale({
  businessId,
  userId,
  customerName = "Walk-in Customer",
  warehouseId,
  paymentMethod = "CARD",
  notes = "",
  items,
}) {
  const bId = toObjectId(businessId);
  const wId = toObjectId(warehouseId);
  if (!wId) throw new BadRequestError("Invalid warehouseId");

  const warehouse = await Warehouse.findOne({ _id: wId, businessId: bId }).lean();
  if (!warehouse) throw new NotFoundError("Warehouse not found");

  const preparedItems = [];
  let totalAmount = 0;
  let totalCost = 0;

  // Validate all products & stock availability before mutating inventory
  for (const item of items) {
    const pId = toObjectId(item.productId);
    if (!pId) throw new BadRequestError("Invalid productId in sale items");
    const product = await Product.findOne({ _id: pId, businessId: bId }).lean();
    if (!product) {
      throw new NotFoundError(`Product ${item.productId} not found`);
    }
    const inv = await Inventory.findOne({
      businessId: bId,
      productId: pId,
      warehouseId: wId,
    }).lean();
    const available = inv?.availableQuantity || 0;
    if (available < item.quantity) {
      throw new BadRequestError(
        `Insufficient stock for ${product.name} in ${warehouse.name}. Available: ${available}, requested: ${item.quantity}.`
      );
    }
    const unitPrice = Number(item.unitPrice ?? product.sellingPrice);
    const unitCost = Number(product.costPrice || 0);
    const lineTotal = unitPrice * item.quantity;
    const lineCost = unitCost * item.quantity;
    totalAmount += lineTotal;
    totalCost += lineCost;
    preparedItems.push({
      productId: pId,
      quantity: item.quantity,
      unitPrice,
      unitCost,
      totalPrice: lineTotal,
    });
  }

  const invoiceNumber = `INV-${Date.now().toString(36).toUpperCase()}`;
  const sale = await Sale.create({
    businessId: bId,
    invoiceNumber,
    customerName,
    warehouseId: wId,
    items: preparedItems,
    totalAmount: Number(totalAmount.toFixed(2)),
    totalCost: Number(totalCost.toFixed(2)),
    grossProfit: Number((totalAmount - totalCost).toFixed(2)),
    paymentMethod,
    status: "COMPLETED",
    saleDate: new Date(),
    notes,
    createdBy: toObjectId(userId),
  });

  for (const item of preparedItems) {
    await adjustInventory({
      businessId,
      userId,
      productId: item.productId,
      warehouseId,
      transactionType: "SALE_OUT",
      quantity: item.quantity,
      referenceId: invoiceNumber,
      notes: `Sale ${invoiceNumber}`,
    });
  }

  return sale;
}

export async function getSalesAnalytics(businessId, { days = 30 } = {}) {
  const bId = toObjectId(businessId);
  const windowDays = Math.min(Math.max(Number(days) || 30, 1), 365);
  const since = new Date();
  since.setDate(since.getDate() - windowDays);

  const [summaryAgg, dailySeries] = await Promise.all([
    Sale.aggregate([
      {
        $match: {
          businessId: bId,
          status: "COMPLETED",
          saleDate: { $gte: since },
        },
      },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: "$totalAmount" },
          totalCost: { $sum: "$totalCost" },
          totalProfit: { $sum: "$grossProfit" },
          orderCount: { $sum: 1 },
          avgOrderValue: { $avg: "$totalAmount" },
        },
      },
    ]),
    Sale.aggregate([
      {
        $match: {
          businessId: bId,
          status: "COMPLETED",
          saleDate: { $gte: since },
        },
      },
      {
        $group: {
          _id: {
            $dateToString: { format: "%Y-%m-%d", date: "$saleDate" },
          },
          revenue: { $sum: "$totalAmount" },
          profit: { $sum: "$grossProfit" },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const summary = summaryAgg[0] || {
    totalRevenue: 0,
    totalCost: 0,
    totalProfit: 0,
    orderCount: 0,
    avgOrderValue: 0,
  };

  return {
    periodDays: windowDays,
    totalRevenue: Number(summary.totalRevenue.toFixed(2)),
    totalCost: Number(summary.totalCost.toFixed(2)),
    totalProfit: Number(summary.totalProfit.toFixed(2)),
    profitMarginPercent:
      summary.totalRevenue > 0
        ? Number(((summary.totalProfit / summary.totalRevenue) * 100).toFixed(1))
        : 0,
    orderCount: summary.orderCount,
    avgOrderValue: Number((summary.avgOrderValue || 0).toFixed(2)),
    dailySeries: dailySeries.map((d) => ({
      date: d._id,
      revenue: Number(d.revenue.toFixed(2)),
      profit: Number(d.profit.toFixed(2)),
      orders: d.orders,
    })),
  };
}

export async function getTopSellingProducts(
  businessId,
  { days = 30, limit = 10 } = {}
) {
  const bId = toObjectId(businessId);
  const since = new Date();
  since.setDate(since.getDate() - Math.min(Math.max(Number(days) || 30, 1), 365));

  return Sale.aggregate([
    {
      $match: {
        businessId: bId,
        status: "COMPLETED",
        saleDate: { $gte: since },
      },
    },
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.productId",
        unitsSold: { $sum: "$items.quantity" },
        revenue: { $sum: "$items.totalPrice" },
      },
    },
    { $sort: { unitsSold: -1 } },
    { $limit: Math.min(Math.max(Number(limit) || 10, 1), 50) },
    {
      $lookup: {
        from: "products",
        localField: "_id",
        foreignField: "_id",
        as: "product",
      },
    },
    { $unwind: { path: "$product", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        productId: "$_id",
        sku: "$product.sku",
        productName: "$product.name",
        unitsSold: 1,
        revenue: { $round: ["$revenue", 2] },
      },
    },
  ]);
}

export async function getSlowMovingProducts(
  businessId,
  { days = 60, limit = 10 } = {}
) {
  const bId = toObjectId(businessId);
  const since = new Date();
  since.setDate(since.getDate() - Math.min(Math.max(Number(days) || 60, 7), 365));

  const [salesAgg, stockAgg, products] = await Promise.all([
    Sale.aggregate([
      { $match: { businessId: bId, status: "COMPLETED", saleDate: { $gte: since } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.productId",
          unitsSold: { $sum: "$items.quantity" },
        },
      },
    ]),
    Inventory.aggregate([
      { $match: { businessId: bId } },
      { $group: { _id: "$productId", totalStock: { $sum: "$availableQuantity" } } },
    ]),
    Product.find({ businessId: bId, isActive: { $ne: false } }).lean(),
  ]);

  const salesMap = new Map(salesAgg.map((s) => [String(s._id), s.unitsSold]));
  const stockMap = new Map(stockAgg.map((s) => [String(s._id), s.totalStock]));

  return products
    .map((p) => {
      const unitsSold = salesMap.get(String(p._id)) || 0;
      const availableQuantity = stockMap.get(String(p._id)) || 0;
      return {
        productId: String(p._id),
        sku: p.sku,
        productName: p.name,
        availableQuantity,
        unitsSold,
        periodDays: days,
        tiedUpValue: Number((availableQuantity * p.costPrice).toFixed(2)),
      };
    })
    .filter((item) => item.availableQuantity > 0)
    .sort((a, b) => a.unitsSold - b.unitsSold || b.tiedUpValue - a.tiedUpValue)
    .slice(0, Math.min(Math.max(Number(limit) || 10, 1), 50));
}
