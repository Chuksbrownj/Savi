import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../../../lib/auth/session";
import { authError } from "../../../../lib/auth/errors";
import { prisma } from "../../../../lib/prisma";
import { businessIdsForUser } from "../../../../lib/dispatch/engine";
import { UserType } from "@prisma/client";

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req, ["BusinessOwner", "Staff", "Admin"]);
    const ids = await businessIdsForUser(String(user.sub), String(user.userType) as UserType);
    const requested = req.nextUrl.searchParams.get("businessId");
    if (ids && requested && !ids.includes(requested)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const businessWhere = requested ? { businessId: requested } : ids ? { businessId: { in: ids } } : {};
    const tasks = await prisma.dispatchTask.findMany({ where: { ...businessWhere, status: { in: ["Accepted", "InProgress"] } }, include: { rider: { include: { user: { select: { fullName: true, phone: true } }, vehicle: true } }, order: { select: { id: true, orderNumber: true, status: true, pickupAddress: true, deliveryAddress: true } } }, orderBy: { updatedAt: "desc" } });
    const riderIds = [...new Set(tasks.flatMap(t => t.riderId ? [t.riderId] : []))];
    const pings = riderIds.length ? await prisma.riderLocationPing.findMany({ where: { riderId: { in: riderIds } }, orderBy: { capturedAt: "desc" }, distinct: ["riderId"] }) : [];
    const latest = new Map(pings.map(p => [p.riderId, p]));
    return NextResponse.json({ activeJobs: tasks.map(t => ({ ...t, latestLocation: t.riderId ? latest.get(t.riderId) ?? null : null })) });
  } catch (e) { return authError(e); }
}
