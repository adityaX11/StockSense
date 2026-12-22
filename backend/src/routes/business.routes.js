import { Router } from "express";
import { asyncHandler, ok } from "../lib/api-response.js";
import { requireAuth, requireRole, ROLES, hashPassword, verifyPassword } from "../middleware/auth.js";
import { businessSettingsSchema } from "../lib/validation.js";
import { BadRequestError } from "../lib/errors.js";
import { logAudit } from "../lib/audit.js";
import Business from "../models/Business.js";
import User from "../models/User.js";
import { z } from "zod";

const router = Router();

router.get(
  "/business",
  requireAuth,
  asyncHandler(async (req, res) => {
    const business = await Business.findById(req.session.businessId).lean();
    return ok(res, { business });
  })
);

router.patch(
  "/business",
  requireAuth,
  requireRole(ROLES.ADMIN),
  asyncHandler(async (req, res) => {
    const data = businessSettingsSchema.parse(req.body);
    const business = await Business.findById(req.session.businessId);
    if (!business) return ok(res, { business: null });

    if (data.name) business.name = data.name;
    if (data.industry !== undefined) business.industry = data.industry;
    if (data.settings) {
      business.settings = {
        ...business.settings?.toObject?.(),
        ...data.settings,
        ragConfig: {
          ...business.settings?.ragConfig?.toObject?.(),
          ...(data.settings.ragConfig || {}),
        },
      };
    }
    await business.save();

    await logAudit({
      businessId: req.session.businessId,
      userId: req.session.userId,
      action: "UPDATE_BUSINESS_SETTINGS",
      resourceType: "Business",
      resourceId: business._id,
      details: { updatedFields: Object.keys(data) },
    });

    return ok(res, { business });
  })
);

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

router.patch(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = profileSchema.parse(req.body);
    const user = await User.findById(req.session.userId).select("+passwordHash");
    if (!user) throw new BadRequestError("User not found");

    if (data.name) user.name = data.name;
    if (data.newPassword) {
      if (!data.currentPassword) {
        throw new BadRequestError("Current password is required to set a new password.");
      }
      const valid = await verifyPassword(data.currentPassword, user.passwordHash);
      if (!valid) throw new BadRequestError("Current password is incorrect.");
      user.passwordHash = await hashPassword(data.newPassword);
    }
    await user.save();

    return ok(res, {
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  })
);

export default router;
