import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";
import { badRequest } from "../../../lib/http";

const addressSchema = z.object({
  label: z.string().max(40).optional(), line1: z.string().min(3).max(160), line2: z.string().max(160).optional(),
  city: z.string().min(2).max(80), state: z.string().min(2).max(80), country: z.string().min(2).max(80).default("Nigeria"),
  lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional(), isDefault: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req, ["Customer"]);
    const addresses = await prisma.address.findMany({ where: { userId: String(user.sub) }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] });
    return NextResponse.json({ addresses });
  } catch (e) { return authError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req, ["Customer"]);
    const parsed = addressSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return badRequest("Invalid address", parsed.error.flatten());
    const userId = String(user.sub);
    const result = await prisma.$transaction(async (tx) => {
      if (parsed.data.isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      const address = await tx.address.create({ data: { ...parsed.data, userId } });
      if (parsed.data.isDefault) {
        const profile = await tx.customerProfile.findUnique({ where: { userId } });
        if (profile) await tx.customerProfile.update({ where: { userId }, data: { defaultAddressId: address.id } });
      }
      return address;
    });
    return NextResponse.json({ address: result }, { status: 201 });
  } catch (e) { return authError(e); }
}
