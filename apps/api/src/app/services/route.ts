import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../lib/prisma";

export async function GET(req: NextRequest) {
  const businessId = req.nextUrl.searchParams.get("businessId") || undefined;
  const services = await prisma.laundryService.findMany({
    where: { isActive: true, deletedAt: null, ...(businessId ? { businessId } : {}) },
    include: { pricing: { where: { deletedAt: null }, orderBy: { basePrice: "asc" } }, business: { select: { id: true, name: true } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({ services });
}
