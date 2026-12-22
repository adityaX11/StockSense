/**
 * Seeds a demo StockSense business with realistic inventory, suppliers,
 * sales, and purchase orders for testing.
 *
 * Usage:
 *   MONGODB_URI="mongodb+srv://..." node scripts/seed.mjs
 */
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error("ERROR: MONGODB_URI environment variable is required.");
  process.exit(1);
}

async function seed() {
  await mongoose.connect(uri);
  const db = mongoose.connection.db;

  const existingUser = await db.collection("users").findOne({ email: "demo@stocksense.ai" });
  if (existingUser) {
    console.log("Demo account demo@stocksense.ai already exists. Skipping seed.");
    await mongoose.disconnect();
    return;
  }

  const now = new Date();
  const businessRes = await db.collection("businesses").insertOne({
    name: "Apex Electronics Demo",
    industry: "Consumer Electronics",
    settings: {
      currency: "USD",
      timezone: "UTC",
      lowStockThreshold: 10,
      expiryAlertDays: 30,
      ragConfig: {
        chunkSize: 1000,
        chunkOverlap: 150,
        topK: 5,
        relevanceThreshold: 0.35,
        hybridEnabled: true,
        embeddingModel: "sentence-transformers/all-MiniLM-L6-v2",
        chunkingVersion: "v1",
      },
    },
    createdAt: now,
    updatedAt: now,
  });
  const businessId = businessRes.insertedId;

  const passwordHash = await bcrypt.hash("StockSense2026!", 12);
  const userRes = await db.collection("users").insertOne({
    name: "Alex Rivera",
    email: "demo@stocksense.ai",
    passwordHash,
    role: "ADMIN",
    businessId,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });
  const userId = userRes.insertedId;

  await db.collection("businesses").updateOne({ _id: businessId }, { $set: { ownerId: userId } });

  const [mainWh, eastWh] = (
    await db.collection("warehouses").insertMany([
      { businessId, name: "Central Hub", code: "HUB-01", location: "Chicago, IL", managerName: "Alex Rivera", capacity: 15000, isActive: true, createdAt: now, updatedAt: now },
      { businessId, name: "East Fulfillment", code: "EAST-02", location: "Newark, NJ", managerName: "Jordan Lee", capacity: 8000, isActive: true, createdAt: now, updatedAt: now },
    ])
  ).insertedIds
    ? await db.collection("warehouses").find({ businessId }).toArray()
    : [];

  await db.collection("categories").insertMany([
    { businessId, name: "Laptops", description: "Business and ultrabook laptops", color: "#2563eb", createdAt: now, updatedAt: now },
    { businessId, name: "Accessories", description: "Keyboards, docks, monitors", color: "#10b981", createdAt: now, updatedAt: now },
  ]);
  const [laptopCat, accCat] = await db.collection("categories").find({ businessId }).toArray();

  await db.collection("suppliers").insertMany([
    { businessId, name: "NorthStar Tech Supply", contactPerson: "Maya Chen", email: "orders@northstartech.example", leadTimeDays: 10, paymentTerms: "Net 30", minimumOrderValue: 15000, rating: 5, isActive: true, createdAt: now, updatedAt: now },
    { businessId, name: "Pacific Peripherals", contactPerson: "David Kim", email: "sales@pacificperiph.example", leadTimeDays: 5, paymentTerms: "Net 15", minimumOrderValue: 2500, rating: 4, isActive: true, createdAt: now, updatedAt: now },
  ]);
  const [sup1, sup2] = await db.collection("suppliers").find({ businessId }).toArray();

  await db.collection("products").insertMany([
    { businessId, sku: "LAP-X1-14", name: "ThinkPad X1 Carbon Gen 12", categoryId: laptopCat._id, supplierId: sup1._id, unit: "pcs", costPrice: 1120, sellingPrice: 1599, reorderPoint: 15, reorderQuantity: 20, isActive: true, createdAt: now, updatedAt: now },
    { businessId, sku: "LAP-MBP-14", name: "MacBook Pro 14 M4", categoryId: laptopCat._id, supplierId: sup1._id, unit: "pcs", costPrice: 1380, sellingPrice: 1999, reorderPoint: 10, reorderQuantity: 20, isActive: true, createdAt: now, updatedAt: now },
    { businessId, sku: "MON-U27", name: "UltraSharp 27 4K Monitor", categoryId: accCat._id, supplierId: sup2._id, unit: "pcs", costPrice: 310, sellingPrice: 499, reorderPoint: 12, reorderQuantity: 25, isActive: true, createdAt: now, updatedAt: now },
    { businessId, sku: "DOCK-TB4", name: "Thunderbolt 4 Pro Dock", categoryId: accCat._id, supplierId: sup2._id, unit: "pcs", costPrice: 140, sellingPrice: 249, reorderPoint: 20, reorderQuantity: 30, isActive: true, createdAt: now, updatedAt: now },
  ]);
  const products = await db.collection("products").find({ businessId }).toArray();

  const stocks = [8, 22, 4, 48];
  for (let i = 0; i < products.length; i += 1) {
    await db.collection("inventories").insertOne({
      businessId,
      productId: products[i]._id,
      warehouseId: mainWh._id,
      availableQuantity: stocks[i],
      reservedQuantity: 0,
      damagedQuantity: 0,
      lastRestockedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    if (i < 2) {
      await db.collection("inventories").insertOne({
        businessId,
        productId: products[i]._id,
        warehouseId: eastWh._id,
        availableQuantity: 5,
        reservedQuantity: 0,
        damagedQuantity: 0,
        lastRestockedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  // Insert sample completed sales over the past 10 days
  for (let d = 1; d <= 10; d += 1) {
    const saleDate = new Date(Date.now() - d * 86400_000);
    const p = products[d % products.length];
    const qty = (d % 3) + 1;
    const totalAmount = p.sellingPrice * qty;
    const totalCost = p.costPrice * qty;
    await db.collection("sales").insertOne({
      businessId,
      invoiceNumber: `INV-SEED-${d}`,
      customerName: `Enterprise Client ${d}`,
      warehouseId: mainWh._id,
      items: [{ productId: p._id, quantity: qty, unitPrice: p.sellingPrice, unitCost: p.costPrice, totalPrice: totalAmount }],
      totalAmount,
      totalCost,
      grossProfit: totalAmount - totalCost,
      paymentMethod: "BANK_TRANSFER",
      status: "COMPLETED",
      saleDate,
      createdBy: userId,
      createdAt: saleDate,
      updatedAt: saleDate,
    });
  }

  console.log("Seed complete!");
  console.log("Login: demo@stocksense.ai / StockSense2026!");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
