import test from "node:test";
import assert from "node:assert/strict";
import {
  registerSchema,
  loginSchema,
  productSchema,
  knowledgeSearchSchema,
  aiChatSchema,
} from "../src/lib/validation.js";
import { hashPassword, verifyPassword, signJwtToken, verifyJwtToken } from "../src/middleware/auth.js";

test("validation schemas enforce strict constraints", () => {
  assert.throws(() => registerSchema.parse({ name: "A", email: "bad", password: "123", businessName: "B" }));
  assert.throws(() => loginSchema.parse({ email: "not-an-email", password: "" }));
  assert.throws(() => productSchema.parse({ sku: "X", name: "Y", costPrice: -1, sellingPrice: 10 }));
  assert.throws(() => knowledgeSearchSchema.parse({ query: "" }));
  assert.throws(() => aiChatSchema.parse({ message: "hi", mode: "bad_mode" }));

  const valid = aiChatSchema.parse({ message: "What is our MOQ?", mode: "smart" });
  assert.equal(valid.mode, "smart");
});

test("bcrypt password hashing and JWT signing round-trip", async () => {
  const hash = await hashPassword("StrongPass2026!");
  assert.equal(await verifyPassword("StrongPass2026!", hash), true);
  assert.equal(await verifyPassword("WrongPass!", hash), false);

  const token = signJwtToken({
    userId: "u1",
    businessId: "b1",
    role: "ADMIN",
    email: "a@b.com",
  });
  const payload = verifyJwtToken(token);
  assert.equal(payload.sub, "u1");
  assert.equal(payload.businessId, "b1");
  assert.equal(payload.role, "ADMIN");
});
