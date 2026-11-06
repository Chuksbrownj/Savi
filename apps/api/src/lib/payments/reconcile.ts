import { OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "../prisma";
import { VerifiedPayment } from "./types";
import { notifyUser, notifyBusinessUsers } from "../notifications/service";
import { NotificationChannel } from "@prisma/client";

export async function reconcileVerifiedPayment(paymentId: string, verified: VerifiedPayment) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId }, include: { order: true } });
  if (!payment) throw new Error("Payment not found");
  const expected = Number(payment.amount);
  const valid = verified.status === "successful" && verified.reference === payment.providerReference && verified.currency === payment.currency && verified.amount >= expected;
  if (!valid) {
    await prisma.paymentDiscrepancy.create({ data: { paymentId, providerReference: verified.reference, expectedAmount: expected, actualAmount: verified.amount, description: `Verification mismatch: status=${verified.status}, currency=${verified.currency}, reference=${verified.reference}` } });
    return { ok: false as const, payment };
  }
  const result = await prisma.$transaction(async tx => {
    const current = await tx.payment.findUnique({ where: { id: paymentId } });
    if (!current) throw new Error("Payment not found");
    if (current.status === PaymentStatus.Paid) return { ok: true as const, payment: current, duplicate: true };
    const updated = await tx.payment.update({ where: { id: paymentId }, data: { status: PaymentStatus.Paid, paidAt: new Date(), providerTransactionId: verified.transactionId, rawPayload: verified.raw as any } });
    const all = await tx.payment.findMany({ where: { orderId: payment.orderId, status: PaymentStatus.Paid } });
    const paidTotal = all.reduce((sum, p) => sum + Number(p.amount), 0);
    const orderTotal = Number(payment.order.total);
    const dispatchRequired = Number(payment.order.pickupDispatchFee) + Number(payment.order.returnDispatchFee);
    const upfrontSatisfied = paidTotal + 0.0001 >= dispatchRequired;
    const fullyPaid = paidTotal + 0.0001 >= orderTotal;
    const paymentStatus = fullyPaid ? PaymentStatus.Paid : paidTotal > 0 ? PaymentStatus.PartiallyPaid : PaymentStatus.Pending;
    const orderData: any = { paymentStatus };
    // Required dispatch fees unlock pickup even for Part / PayOnDelivery. The remaining laundry balance stays visible.
    if (upfrontSatisfied && payment.order.status === OrderStatus.AwaitingPayment) orderData.status = OrderStatus.PaymentConfirmed;
    await tx.order.update({ where: { id: payment.orderId }, data: orderData });
    if (orderData.status) {
      await tx.orderTimeline.create({ data: { orderId: payment.orderId, status: OrderStatus.PaymentConfirmed, notes: fullyPaid ? "Payment verified in full." : "Required upfront payment verified; balance remains due." } });
      await tx.orderStatusHistory.create({ data: { orderId: payment.orderId, fromStatus: OrderStatus.AwaitingPayment, toStatus: OrderStatus.PaymentConfirmed, actorType: "System", notes: "Verified by payment provider." } });
    }
    return { ok: true as const, payment: updated, paidTotal, balance: Math.max(0, orderTotal - paidTotal), fullyPaid };
  });
  const audience = await prisma.order.findUnique({ where: { id: payment.orderId }, select: { businessId: true, orderNumber: true, customer: { select: { userId: true } } } });
  if (audience) await Promise.all([
    notifyUser(audience.customer.userId, "Payment", { title: "Payment received", body: result.fullyPaid ? "Your order has been paid in full." : `Payment received. Remaining balance: ${result.balance.toFixed(2)} ${payment.currency}.`, data: { orderId: payment.orderId, paymentId } }, [NotificationChannel.InApp, NotificationChannel.Push, NotificationChannel.Email]),
    notifyBusinessUsers(audience.businessId, "Payment", { title: "Customer payment received", body: `A verified payment was received for ${audience.orderNumber}.`, data: { orderId: payment.orderId, paymentId } }),
  ]).catch(() => undefined);
  return result;
}
