import { OrderStatus, UserType } from "@prisma/client";
import { prisma } from "../prisma";
import { allowedTransitions, canTransition, TransitionActor } from "./state-machine";
import { notifyOrderStatus } from "../notifications/service";

export class OrderTransitionError extends Error {
  constructor(public code: "NOT_FOUND" | "FORBIDDEN" | "INVALID_TRANSITION" | "PRECONDITION_FAILED", message: string) {
    super(message);
  }
}

async function actorCanAccess(order: { customerId: string; businessId: string }, userId: string, actor: UserType) {
  if (actor === UserType.Admin) return true;
  if (actor === UserType.Customer) {
    const customer = await prisma.customerProfile.findUnique({ where: { userId }, select: { id: true } });
    return customer?.id === order.customerId;
  }
  if (actor === UserType.BusinessOwner) {
    return !!(await prisma.business.findFirst({ where: { id: order.businessId, ownerUserId: userId, deletedAt: null }, select: { id: true } }));
  }
  if (actor === UserType.Staff) {
    return !!(await prisma.staffProfile.findFirst({ where: { userId, businessId: order.businessId }, select: { id: true } }));
  }
  if (actor === UserType.DispatchRider) {
    const rider = await prisma.dispatchRiderProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!rider) return false;
    return !!(await prisma.dispatchTask.findFirst({ where: { orderId: (order as any).id, riderId: rider.id, status: { in: ["Assigned", "Accepted", "InProgress"] } }, select: { id: true } }));
  }
  return false;
}

async function assertPreconditions(orderId: string, from: OrderStatus, to: OrderStatus) {
  if (to === OrderStatus.PickupAssigned) {
    const task = await prisma.dispatchTask.findFirst({ where: { orderId, type: "Pickup", riderId: { not: null }, status: { in: ["Assigned", "Accepted", "InProgress"] } } });
    if (!task) throw new OrderTransitionError("PRECONDITION_FAILED", "Assign a pickup rider before moving the order to PickupAssigned.");
  }
  if (to === OrderStatus.DeliveryAssigned) {
    const task = await prisma.dispatchTask.findFirst({ where: { orderId, type: "Delivery", riderId: { not: null }, status: { in: ["Assigned", "Accepted", "InProgress"] } } });
    if (!task) throw new OrderTransitionError("PRECONDITION_FAILED", "Assign a delivery rider before moving the order to DeliveryAssigned.");
  }
  if (from === OrderStatus.AwaitingPayment && to === OrderStatus.PaymentConfirmed) {
    // Manual confirmation is permitted for Business/Admin in Phase 3. Phase 4 will
    // replace/augment this with verified provider webhooks and amount reconciliation.
    return;
  }
}

export async function transitionOrder(input: { orderId: string; to: OrderStatus; userId: string; actor: UserType; notes?: string }) {
  const order = await prisma.order.findFirst({ where: { id: input.orderId, deletedAt: null }, select: { id: true, customerId: true, businessId: true, status: true } });
  if (!order) throw new OrderTransitionError("NOT_FOUND", "Order not found.");
  if (!(await actorCanAccess(order, input.userId, input.actor))) throw new OrderTransitionError("FORBIDDEN", "You cannot update this order.");
  if (!canTransition(order.status, input.to, input.actor as TransitionActor)) {
    throw new OrderTransitionError("INVALID_TRANSITION", `Cannot move order from ${order.status} to ${input.to}. Allowed: ${allowedTransitions(order.status, input.actor as TransitionActor).join(", ") || "none"}.`);
  }
  await assertPreconditions(order.id, order.status, input.to);

  const updated = await prisma.$transaction(async (tx) => {
    // Optimistic state check prevents two concurrent requests from both advancing the same state.
    const changed = await tx.order.updateMany({ where: { id: order.id, status: order.status, deletedAt: null }, data: { status: input.to } });
    if (changed.count !== 1) throw new OrderTransitionError("INVALID_TRANSITION", "Order status changed concurrently. Refresh and try again.");
    await tx.orderTimeline.create({ data: { orderId: order.id, status: input.to, notes: input.notes || `Status changed from ${order.status} to ${input.to}.` } });
    await tx.orderStatusHistory.create({ data: { orderId: order.id, fromStatus: order.status, toStatus: input.to, actorUserId: input.userId, actorType: input.actor, notes: input.notes } });
    return tx.order.findUnique({ where: { id: order.id }, include: { timeline: { orderBy: { createdAt: "desc" } }, statusHistory: { orderBy: { createdAt: "desc" } } } });
  });
  await notifyOrderStatus(order.id, input.to).catch(() => undefined);
  return updated;
}
