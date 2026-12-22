import { Router } from "express";
import { asyncHandler, ok, created } from "../lib/api-response.js";
import { registerSchema, loginSchema } from "../lib/validation.js";
import {
  hashPassword,
  verifyPassword,
  signJwtToken,
  setAuthCookie,
  clearAuthCookie,
  requireAuth,
  ROLES,
} from "../middleware/auth.js";
import { ConflictError, UnauthorizedError } from "../lib/errors.js";
import User from "../models/User.js";
import Business from "../models/Business.js";
import Warehouse from "../models/Warehouse.js";

const router = Router();

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const existing = await User.findOne({ email: data.email.toLowerCase() }).lean();
    if (existing) {
      throw new ConflictError("An account with this email already exists.");
    }

    const business = await Business.create({
      name: data.businessName,
      industry: data.industry || "Retail & Wholesale",
    });

    const passwordHash = await hashPassword(data.password);
    const user = await User.create({
      name: data.name,
      email: data.email.toLowerCase(),
      passwordHash,
      role: ROLES.ADMIN,
      businessId: business._id,
      lastLoginAt: new Date(),
    });

    business.ownerId = user._id;
    await business.save();

    await Warehouse.create({
      businessId: business._id,
      name: "Main Warehouse",
      code: "MAIN-01",
      location: "Primary Facility",
      managerName: data.name,
      capacity: 10000,
    });

    const token = signJwtToken({
      userId: user._id,
      businessId: business._id,
      role: user.role,
      email: user.email,
    });
    setAuthCookie(res, token);

    return created(res, {
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        businessId: String(business._id),
        businessName: business.name,
        businessSettings: business.settings || {},
      },
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const user = await User.findOne({ email: data.email.toLowerCase() }).select(
      "+passwordHash"
    );
    if (!user || !user.passwordHash || user.isActive === false) {
      throw new UnauthorizedError("Invalid email or password.");
    }
    const valid = await verifyPassword(data.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("Invalid email or password.");
    }

    user.lastLoginAt = new Date();
    await user.save();

    const business = await Business.findById(user.businessId).lean();
    const token = signJwtToken({
      userId: user._id,
      businessId: user.businessId,
      role: user.role,
      email: user.email,
    });
    setAuthCookie(res, token);

    return ok(res, {
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        businessId: String(user.businessId),
        businessName: business?.name || "",
        businessSettings: business?.settings || {},
      },
    });
  })
);

router.post(
  "/logout",
  asyncHandler(async (_req, res) => {
    clearAuthCookie(res);
    return ok(res, { message: "Signed out successfully." });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const s = req.session;
    return ok(res, {
      user: {
        id: s.userId,
        name: s.name,
        email: s.email,
        role: s.role,
        businessId: s.businessId,
        businessName: s.businessName,
        businessSettings: s.businessSettings,
        avatarUrl: s.avatarUrl,
      },
    });
  })
);

router.post(
  "/verify-password",
  requireAuth,
  asyncHandler(async (req, res) => {
    const password = String(req.body?.password || "");
    if (!password) {
      throw new UnauthorizedError("Please enter your password.");
    }
    const user = await User.findById(req.session.userId).select("+passwordHash");
    if (!user || !user.passwordHash || user.isActive === false) {
      throw new UnauthorizedError("Account not found.");
    }
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedError("Incorrect password. Please try again.");
    }
    return ok(res, { verified: true });
  })
);

export default router;
