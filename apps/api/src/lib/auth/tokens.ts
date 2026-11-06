import { SignJWT, jwtVerify } from "jose";
import { createHash, randomBytes } from "node:crypto";

const secret = () => {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
  return new TextEncoder().encode(value);
};

export type AccessClaims = { sub: string; userType: string; email?: string | null };

export async function createAccessToken(claims: AccessClaims) {
  return new SignJWT({ userType: claims.userType, email: claims.email })
    .setProtectedHeader({ alg: "HS256" }).setSubject(claims.sub).setIssuedAt().setExpirationTime("15m").sign(secret());
}
export async function verifyAccessToken(token: string) {
  const { payload } = await jwtVerify(token, secret());
  return payload;
}
export function newRefreshToken() { return randomBytes(48).toString("base64url"); }
export function hashRefreshToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
export function refreshExpiry() { const d = new Date(); d.setDate(d.getDate()+30); return d; }
