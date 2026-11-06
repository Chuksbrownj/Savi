import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, UserType } from "@prisma/client";
import { requireUser } from "../../../../lib/auth/session";
import { authError } from "../../../../lib/auth/errors";
import { prisma } from "../../../../lib/prisma";
import { accessibleBusinessIds, LAUNDRY_STAGES } from "../../../../lib/laundry/operations";

export async function GET(req: NextRequest) {
  try {
    const u = await requireUser(req, ["BusinessOwner", "Staff", "Admin"]);
    const actor = String(u.userType) as UserType;
    const ids = await accessibleBusinessIds(String(u.sub), actor);
    const requested = req.nextUrl.searchParams.get("status") as OrderStatus | null;
    const statuses = requested && LAUNDRY_STAGES.includes(requested) ? [requested] : LAUNDRY_STAGES;
    const orders = await prisma.order.findMany({
      where: { deletedAt: null, status: { in: statuses }, ...(ids ? { businessId: { in: ids } } : {}) },
      include: {
        customer: { include: { user: { select: { fullName: true, phone: true } } } },
        items: { include: { laundryService: true } },
        branch: true,
        operationLogs: { include: { actor: { select: { id: true, fullName: true, userType: true } } }, orderBy: { createdAt: "desc" }, take: 20 },
      },
      orderBy: { updatedAt: "asc" },
    });
    return NextResponse.json({ orders });
  } catch (e) { return authError(e); }
}
