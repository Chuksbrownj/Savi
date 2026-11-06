import { NotificationChannel, OrderStatus } from "@prisma/client";
import { prisma } from "../prisma";

type Category = "OrderStatus" | "Dispatch" | "Payment" | "System";
type Message = { title: string; body: string; data?: Record<string, unknown> };

const statusCopy: Partial<Record<OrderStatus, Message>> = {
  PaymentConfirmed: { title: "Payment confirmed", body: "Your required payment has been confirmed." },
  PickupAssigned: { title: "Pickup rider assigned", body: "A rider has been assigned to collect your laundry." },
  PickupInProgress: { title: "Pickup in progress", body: "Your rider is on the pickup job." },
  LaundryReceived: { title: "Laundry received", body: "Your laundry has arrived at the business." },
  Sorting: { title: "Sorting started", body: "Your laundry is being sorted for processing." },
  Washing: { title: "Washing started", body: "Your laundry is now being washed." },
  Drying: { title: "Drying started", body: "Your laundry is now being dried." },
  Ironing: { title: "Ironing started", body: "Your laundry is now being ironed." },
  Packaging: { title: "Packaging", body: "Your clean laundry is being packaged." },
  ReadyForDelivery: { title: "Ready for delivery", body: "Your laundry is clean, packaged, and ready for delivery." },
  DeliveryAssigned: { title: "Delivery rider assigned", body: "A rider has been assigned to return your laundry." },
  OutForDelivery: { title: "Out for delivery", body: "Your clean laundry is on the way." },
  Delivered: { title: "Delivered", body: "Your laundry has been delivered." },
  Completed: { title: "Order completed", body: "Your laundry order is complete. Thank you for using Savi." },
  Cancelled: { title: "Order cancelled", body: "Your laundry order has been cancelled." },
};

async function optedOut(userId: string, category: Category, channel: NotificationChannel) {
  const pref = await prisma.notificationPreference.findUnique({ where: { userId_category_channel: { userId, category, channel } } });
  return pref?.isOptedOut ?? false;
}

async function sendEmail(userId: string, message: Message) {
  if (!process.env.BREVO_API_KEY || !process.env.NOTIFICATION_FROM_EMAIL) return { skipped: true };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, fullName: true } });
  if (!user?.email) return { skipped: true };
  const res = await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "content-type": "application/json", "api-key": process.env.BREVO_API_KEY }, body: JSON.stringify({ sender: { email: process.env.NOTIFICATION_FROM_EMAIL, name: process.env.NOTIFICATION_FROM_NAME || "Savi" }, to: [{ email: user.email, name: user.fullName || undefined }], subject: message.title, htmlContent: `<p>${message.body}</p>` }) });
  return res.ok ? { sent: true } : { error: `Brevo ${res.status}` };
}

async function sendSms(userId: string, message: Message) {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_FROM_NUMBER) return { skipped: true };
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true } });
  if (!user?.phone) return { skipped: true };
  try {
    const twilio = (await import("twilio")).default;
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    const sent = await client.messages.create({ to: user.phone, from: process.env.TWILIO_FROM_NUMBER, body: `${message.title}: ${message.body}` });
    return { sent: true, id: sent.sid };
  } catch (error) { return { error: error instanceof Error ? error.message : "SMS failed" }; }
}

export async function notifyUser(userId: string, category: Category, message: Message, channels: NotificationChannel[] = [NotificationChannel.InApp]) {
  const data = message.data || {};
  const results: Record<string, unknown> = {};
  for (const channel of channels) {
    if (await optedOut(userId, category, channel)) { results[channel] = { optedOut: true }; continue; }
    if (channel === NotificationChannel.InApp) {
      results[channel] = await prisma.notification.create({ data: { userId, channel, category, title: message.title, body: message.body, data: data as any, sentAt: new Date() } });
    } else if (channel === NotificationChannel.Push) results[channel] = { skipped: true, reason: "Native/browser push provider is not configured in the Cloudflare-first MVP" };
    else if (channel === NotificationChannel.Email) results[channel] = await sendEmail(userId, message);
    else if (channel === NotificationChannel.SMS) results[channel] = await sendSms(userId, message);
  }
  return results;
}

export async function notifyOrderStatus(orderId: string, status: OrderStatus) {
  const copy = statusCopy[status];
  if (!copy) return;
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { orderNumber: true, customer: { select: { userId: true } } } });
  if (!order) return;
  return notifyUser(order.customer.userId, "OrderStatus", { ...copy, data: { orderId, orderNumber: order.orderNumber, status } }, [NotificationChannel.InApp]);
}

export async function notifyBusinessUsers(businessId: string, category: Category, message: Message) {
  const business = await prisma.business.findUnique({ where: { id: businessId }, select: { ownerUserId: true, staff: { where: { isActive: true }, select: { userId: true } } } });
  if (!business) return;
  const ids = [...new Set([business.ownerUserId, ...business.staff.map(s => s.userId)])];
  await Promise.all(ids.map(id => notifyUser(id, category, message, [NotificationChannel.InApp])));
}
