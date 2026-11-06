import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../lib/auth/session";
import { authError } from "../../lib/auth/errors";
import { prisma } from "../../lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const u = await requireUser(req);
    const unreadOnly = req.nextUrl.searchParams.get("unread") === "true";
    const limit = Math.min(Number(req.nextUrl.searchParams.get("limit") || 50), 100);
    const after = req.nextUrl.searchParams.get("after");
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({ where: { userId: String(u.sub), ...(unreadOnly ? { isRead: false } : {}), ...(after ? { createdAt: { gt: new Date(after) } } : {}) }, orderBy: { createdAt: "desc" }, take: limit }),
      prisma.notification.count({ where: { userId: String(u.sub), isRead: false } }),
    ]);
    return NextResponse.json({ notifications, unreadCount });
  } catch (e) { return authError(e); }
}

export async function PATCH(req: NextRequest) {
  try {
    const u = await requireUser(req);
    await prisma.notification.updateMany({ where: { userId: String(u.sub), isRead: false }, data: { isRead: true } });
    return NextResponse.json({ ok: true });
  } catch (e) { return authError(e); }
}
