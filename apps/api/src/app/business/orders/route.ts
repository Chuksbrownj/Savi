import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req, ["BusinessOwner", "Staff", "Admin"]);
    const userId = String(user.sub);
    const owned = await prisma.business.findMany({ where: { ownerUserId: userId, deletedAt: null }, select: { id: true } });
    const staff = await prisma.staffProfile.findUnique({ where: { userId }, select: { businessId: true } });
    const ids = [...new Set([...owned.map(b => b.id), ...(staff ? [staff.businessId] : [])])];
    if (!ids.length && String(user.userType) !== "Admin") return NextResponse.json({ orders: [] });
    const status = req.nextUrl.searchParams.get("status") || undefined;
    const orders = await prisma.order.findMany({ where: { ...(ids.length ? { businessId: { in: ids } } : {}), deletedAt:null, ...(status ? { status: status as never } : {}) }, include: { customer: { include: { user: { select: { id:true, fullName:true, email:true, phone:true } } } }, items: { include: { laundryService:true } }, pickupAddress:true, deliveryAddress:true, payments:true, dispatchTasks:true }, orderBy:{createdAt:"desc"} });
    return NextResponse.json({ orders });
  } catch (e) { return authError(e); }
}
