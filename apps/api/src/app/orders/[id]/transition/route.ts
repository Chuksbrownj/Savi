import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, UserType } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "../../../../lib/auth/session";
import { authError } from "../../../../lib/auth/errors";
import { OrderTransitionError, transitionOrder } from "../../../../lib/orders/transition";

const bodySchema = z.object({
  to: z.nativeEnum(OrderStatus),
  notes: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req);
    const { id } = await context.params;
    const parsed = bodySchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid transition request", details: parsed.error.flatten() }, { status: 400 });
    const order = await transitionOrder({ orderId: id, to: parsed.data.to, notes: parsed.data.notes, userId: String(user.sub), actor: String(user.userType) as UserType });
    return NextResponse.json({ order });
  } catch (error) {
    if (error instanceof OrderTransitionError) {
      const status = error.code === "NOT_FOUND" ? 404 : error.code === "FORBIDDEN" ? 403 : 409;
      return NextResponse.json({ error: error.message, code: error.code }, { status });
    }
    return authError(error);
  }
}
