import { NextRequest } from "next/server";
import { verifyAccessToken } from "./tokens";

export async function requireUser(request: NextRequest, allowed?: string[]) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) throw new Error("UNAUTHORIZED");
  const payload = await verifyAccessToken(header.slice(7));
  if (!payload.sub || !payload.userType) throw new Error("UNAUTHORIZED");
  if (allowed && !allowed.includes(String(payload.userType))) throw new Error("FORBIDDEN");
  return payload;
}
