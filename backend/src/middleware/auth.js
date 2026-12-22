import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { getEnv } from "../config/env.js";
import { UnauthorizedError, ForbiddenError } from "../lib/errors.js";
import User from "../models/User.js";
import Business from "../models/Business.js";

export const SESSION_COOKIE_NAME = "stocksense_token";

export const ROLES = Object.freeze({
  ADMIN: "ADMIN",
  MANAGER: "MANAGER",
  EMPLOYEE: "EMPLOYEE",
});

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function signJwtToken({ userId, businessId, role, email }) {
  const { JWT_SECRET, JWT_EXPIRES_IN } = getEnv();
  if (!JWT_SECRET) {
    throw new Error("JWT_SECRET must be configured.");
  }
  return jwt.sign(
    {
      sub: String(userId),
      businessId: String(businessId),
      role,
      email,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyJwtToken(token) {
  const { JWT_SECRET } = getEnv();
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

export function setAuthCookie(res, token) {
  const isProd = process.env.NODE_ENV === "production";
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  });
}

export function clearAuthCookie(res) {
  const isProd = process.env.NODE_ENV === "production";
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    path: "/",
  });
}

export async function requireAuth(req, _res, next) {
  try {
    let token = null;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    }
    if (!token && req.cookies?.[SESSION_COOKIE_NAME]) {
      token = req.cookies[SESSION_COOKIE_NAME];
    }
    if (!token) {
      throw new UnauthorizedError("Authentication required. Please sign in.");
    }

    const payload = verifyJwtToken(token);
    if (!payload?.sub || !payload?.businessId) {
      throw new UnauthorizedError("Invalid or expired authentication token.");
    }

    const user = await User.findById(payload.sub)
      .select("_id name email role businessId isActive avatarUrl")
      .lean();
    if (!user || user.isActive === false) {
      throw new UnauthorizedError("User account is inactive or not found.");
    }

    // Always derive businessId from database user record, never trust client payload.
    const business = await Business.findById(user.businessId)
      .select("_id name ownerId settings createdAt")
      .lean();
    if (!business) {
      throw new UnauthorizedError("Associated business workspace not found.");
    }

    req.session = {
      userId: String(user._id),
      businessId: String(business._id),
      role: user.role,
      email: user.email,
      name: user.name,
      businessName: business.name,
      businessSettings: business.settings || {},
      avatarUrl: user.avatarUrl || "",
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.session) {
      return next(new UnauthorizedError("Authentication required."));
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(req.session.role)) {
      return next(
        new ForbiddenError(
          `Role ${req.session.role} is not authorized to perform this action.`
        )
      );
    }
    next();
  };
}

/**
 * Verifies private service-to-service requests from the FastAPI AI/RAG microservice.
 * Uses constant-time comparison to prevent timing attacks.
 */
export function requireInternalServiceKey(req, _res, next) {
  const { AI_SERVICE_KEY } = getEnv();
  const provided = String(req.headers["x-service-key"] || "");
  if (!AI_SERVICE_KEY || !provided) {
    return next(new ForbiddenError("Invalid internal service credentials."));
  }
  const expectedBuf = Buffer.from(AI_SERVICE_KEY);
  const providedBuf = Buffer.from(provided);
  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return next(new ForbiddenError("Invalid internal service credentials."));
  }

  const businessId = String(req.headers["x-business-id"] || "");
  if (!businessId) {
    return next(new ForbiddenError("Missing business context header."));
  }
  req.internalContext = {
    businessId,
    userId: String(req.headers["x-user-id"] || ""),
    role: String(req.headers["x-user-role"] || "EMPLOYEE"),
  };
  next();
}
