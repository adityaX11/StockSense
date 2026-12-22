import PurchaseOrder from "../../models/PurchaseOrder.js";
import Supplier from "../../models/Supplier.js";
import Warehouse from "../../models/Warehouse.js";
import Product from "../../models/Product.js";
import Notification from "../../models/Notification.js";
import { toObjectId } from "../../db/connection.js";
import { BadRequestError, NotFoundError } from "../../lib/errors.js";
import { adjustInventory } from "./inventory.service.js";

export async function createPurchaseOrder({
  businessId,
  userId,
  supplierId,
  warehouseId,
  items,
  expectedDate = null,
  notes = "",
  status = "ORDERED",
}) {
  const bId = toObjectId(businessId);
  const sId = toObjectId(supplierId);
  const wId = toObjectId(warehouseId);
  if (!sId || !wId) throw new BadRequestError("Invalid supplierId or warehouseId");

  const [supplier, warehouse] = await Promise.all([
    Supplier.findOne({ _id: sId, businessId: bId }).lean(),
    Warehouse.findOne({ _id: wId, businessId: bId }).lean(),
  ]);
  if (!supplier) throw new NotFoundError("Supplier not found");
  if (!warehouse) throw new NotFoundError("Warehouse not found");

  const preparedItems = [];
  let totalAmount = 0;

  for (const item of items) {
    const pId = toObjectId(item.productId);
    if (!pId) throw new BadRequestError("Invalid productId in purchase items");
    const product = await Product.findOne({ _id: pId, businessId: bId }).lean();
    if (!product) throw new NotFoundError(`Product ${item.productId} not found`);
    const unitCost = Number(item.unitCost ?? product.costPrice);
    const totalCost = unitCost * item.quantity;
    totalAmount += totalCost;
    preparedItems.push({
      productId: pId,
      quantity: item.quantity,
      unitCost,
      totalCost,
    });
  }

  const orderNumber = `PO-${Date.now().toString(36).toUpperCase()}`;
  const po = await PurchaseOrder.create({
    businessId: bId,
    orderNumber,
    supplierId: sId,
    warehouseId: wId,
    items: preparedItems,
    totalAmount: Number(totalAmount.toFixed(2)),
    status,
    expectedDate: expectedDate ? new Date(expectedDate) : null,
    receivedAt: status === "RECEIVED" ? new Date() : null,
    notes,
    createdBy: toObjectId(userId),
  });

  if (status === "RECEIVED") {
    for (const item of preparedItems) {
      await adjustInventory({
        businessId,
        userId,
        productId: item.productId,
        warehouseId,
        transactionType: "PURCHASE_IN",
        quantity: item.quantity,
        referenceId: orderNumber,
        notes: `Received PO ${orderNumber}`,
      });
    }
    await Notification.create({
      businessId: bId,
      type: "PURCHASE_RECEIVED",
      severity: "success",
      title: `Purchase Order Received: ${orderNumber}`,
      message: `Received ${preparedItems.length} line item(s) from ${supplier.name}.`,
      link: "/dashboard/purchases",
    });
  }

  return po;
}

export async function receivePurchaseOrder({ businessId, userId, orderId }) {
  const bId = toObjectId(businessId);
  const oId = toObjectId(orderId);
  if (!oId) throw new BadRequestError("Invalid orderId");

  const po = await PurchaseOrder.findOne({ _id: oId, businessId: bId });
  if (!po) throw new NotFoundError("Purchase order not found");
  if (po.status === "RECEIVED") {
    throw new BadRequestError("Purchase order has already been received");
  }
  if (po.status === "CANCELLED") {
    throw new BadRequestError("Cannot receive a cancelled purchase order");
  }

  po.status = "RECEIVED";
  po.receivedAt = new Date();
  await po.save();

  for (const item of po.items) {
    await adjustInventory({
      businessId,
      userId,
      productId: item.productId,
      warehouseId: po.warehouseId,
      transactionType: "PURCHASE_IN",
      quantity: item.quantity,
      referenceId: po.orderNumber,
      notes: `Received PO ${po.orderNumber}`,
    });
  }

  await Notification.create({
    businessId: bId,
    type: "PURCHASE_RECEIVED",
    severity: "success",
    title: `Purchase Order Received: ${po.orderNumber}`,
    message: `Inventory updated for ${po.items.length} product line(s).`,
    link: "/dashboard/purchases",
  });

  return po;
}

export async function getPurchaseHistory(
  businessId,
  { supplierId, limit = 20 } = {}
) {
  const bId = toObjectId(businessId);
  const query = { businessId: bId };
  if (supplierId) {
    const sId = toObjectId(supplierId);
    if (!sId) throw new BadRequestError("Invalid supplierId");
    query.supplierId = sId;
  }

  return PurchaseOrder.find(query)
    .populate("supplierId", "name email leadTimeDays")
    .populate("warehouseId", "name code")
    .populate("items.productId", "name sku")
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(Number(limit) || 20, 1), 100))
    .lean();
}
