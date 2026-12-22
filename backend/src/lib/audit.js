import AuditLog from "../models/AuditLog.js";

export async function logAudit({
  businessId,
  userId,
  action,
  resourceType,
  resourceId = "",
  details = {},
  status = "SUCCESS",
}) {
  try {
    if (!businessId || !userId || !action) return;
    await AuditLog.create({
      businessId,
      userId,
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : "",
      details,
      status,
    });
  } catch (err) {
    console.warn("[AuditLog] Failed to write audit entry:", err?.message);
  }
}
