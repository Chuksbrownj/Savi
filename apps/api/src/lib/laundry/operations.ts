import { OrderStatus, UserType } from "@prisma/client";
import { prisma } from "../prisma";
import { transitionOrder, OrderTransitionError } from "../orders/transition";

export const LAUNDRY_STAGES: OrderStatus[] = [
  OrderStatus.LaundryReceived, OrderStatus.Sorting, OrderStatus.Washing,
  OrderStatus.Drying, OrderStatus.Ironing, OrderStatus.Packaging, OrderStatus.ReadyForDelivery,
];

export class LaundryOperationError extends Error {
  constructor(public code: "NOT_FOUND" | "FORBIDDEN" | "INVALID_STAGE", message: string) { super(message); }
}

export async function accessibleBusinessIds(userId: string, actor: UserType) {
  if (actor === UserType.Admin) return null;
  const [owned, staff] = await Promise.all([
    prisma.business.findMany({ where: { ownerUserId: userId, deletedAt: null }, select: { id: true } }),
    prisma.staffProfile.findUnique({ where: { userId }, select: { businessId: true, isActive: true } }),
  ]);
  return [...new Set([...owned.map(x => x.id), ...(staff?.isActive ? [staff.businessId] : [])])];
}

async function assertAccess(orderId: string, userId: string, actor: UserType) {
  const ids = await accessibleBusinessIds(userId, actor);
  const order = await prisma.order.findFirst({ where: { id: orderId, deletedAt: null, ...(ids ? { businessId: { in: ids } } : {}) }, select: { id: true, status: true } });
  if (!order) throw new LaundryOperationError("NOT_FOUND", "Order not found or unavailable to this business user.");
  return order;
}

export async function advanceLaundry(input: { orderId: string; to: OrderStatus; userId: string; actor: UserType; notes?: string }) {
  const order = await assertAccess(input.orderId, input.userId, input.actor);
  if (!LAUNDRY_STAGES.includes(order.status) || !LAUNDRY_STAGES.includes(input.to)) throw new LaundryOperationError("INVALID_STAGE", "This endpoint only manages laundry-processing stages.");
  try {
    const updated = await transitionOrder({ orderId: input.orderId, to: input.to, userId: input.userId, actor: input.actor, notes: input.notes });
    await prisma.$transaction(async tx => {
      await tx.laundryOperationLog.updateMany({ where: { orderId: input.orderId, stage: order.status, completedAt: null }, data: { completedAt: new Date() } });
      await tx.laundryOperationLog.create({ data: { orderId: input.orderId, stage: input.to, actorUserId: input.userId, notes: input.notes } });
    });
    return updated;
  } catch (e) {
    if (e instanceof OrderTransitionError) throw e;
    throw e;
  }
}

export async function addLaundryNote(input: { orderId: string; userId: string; actor: UserType; notes: string }) {
  const order = await assertAccess(input.orderId, input.userId, input.actor);
  if (!LAUNDRY_STAGES.includes(order.status)) throw new LaundryOperationError("INVALID_STAGE", "Operational notes can only be added while laundry is being processed.");
  return prisma.laundryOperationLog.create({ data: { orderId: input.orderId, stage: order.status, actorUserId: input.userId, notes: input.notes, completedAt: new Date() }, include: { actor: { select: { id: true, fullName: true, userType: true } } } });
}
