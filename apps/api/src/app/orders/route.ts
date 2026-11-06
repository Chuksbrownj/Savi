import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../lib/prisma";
import { requireUser } from "../../lib/auth/session";
import { authError } from "../../lib/auth/errors";
import { badRequest } from "../../lib/http";
import { notifyBusinessUsers, notifyUser } from "../../lib/notifications/service";
import { NotificationChannel } from "@prisma/client";

const createOrderSchema = z.object({
  businessId: z.string().uuid(), branchId: z.string().uuid(), pickupAddressId: z.string().uuid(), deliveryAddressId: z.string().uuid(),
  paymentMethod: z.enum(["Full", "Part", "PayOnDelivery"]), deliveryMode: z.enum(["RoundTrip", "PickupOnly", "DeliveryOnly", "CustomerArranged"]),
  scheduledPickupAt: z.coerce.date(), scheduledDeliveryAt: z.coerce.date(), notes: z.string().max(1000).optional(), isExpress: z.boolean().default(false),
  items: z.array(z.object({ laundryServiceId: z.string().uuid(), pricingId: z.string().uuid(), quantity: z.number().int().min(1).max(100), description: z.string().max(160).optional(), garmentNotes: z.string().max(500).optional() })).min(1).max(100),
});

function orderNumber() { return `SAV-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0,4).toUpperCase()}`; }

export async function GET(req: NextRequest) {
  try {
    const user = await requireUser(req, ["Customer"]);
    const customer = await prisma.customerProfile.findUnique({ where: { userId: String(user.sub) } });
    if (!customer) return NextResponse.json({ error: "Customer profile not found" }, { status: 404 });
    const orders = await prisma.order.findMany({ where: { customerId: customer.id, deletedAt: null }, include: { items: { include: { laundryService: true } }, pickupAddress: true, deliveryAddress: true, timeline: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "desc" } });
    return NextResponse.json({ orders });
  } catch (e) { return authError(e); }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req, ["Customer"]);
    const parsed = createOrderSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return badRequest("Invalid order", parsed.error.flatten());
    const data = parsed.data;
    if (data.scheduledDeliveryAt <= data.scheduledPickupAt) return badRequest("Delivery must be after pickup");
    const customer = await prisma.customerProfile.findUnique({ where: { userId: String(user.sub) } });
    if (!customer) return NextResponse.json({ error: "Customer profile not found" }, { status: 404 });
    const [branch, addresses, prices, feeConfig] = await Promise.all([
      prisma.branch.findFirst({ where: { id: data.branchId, businessId: data.businessId, isActive: true, deletedAt: null } }),
      prisma.address.findMany({ where: { id: { in: [data.pickupAddressId, data.deliveryAddressId] }, userId: String(user.sub) } }),
      prisma.pricing.findMany({ where: { id: { in: data.items.map(i => i.pricingId) }, businessId: data.businessId, deletedAt: null }, include: { laundryService: true } }),
      prisma.dispatchFeeConfig.findUnique({ where: { businessId: data.businessId } }),
    ]);
    if (!branch) return badRequest("Invalid branch for business");
    if (addresses.length !== new Set([data.pickupAddressId, data.deliveryAddressId]).size) return badRequest("Address does not belong to customer");
    const priceMap = new Map(prices.map(p => [p.id, p]));
    let subtotal = 0;
    const items = [] as Array<{laundryServiceId:string;description?:string;quantity:number;unit:string;unitPrice:number;lineTotal:number;garmentNotes?:string}>;
    for (const item of data.items) {
      const p = priceMap.get(item.pricingId);
      if (!p || p.laundryServiceId !== item.laundryServiceId || !p.laundryService.isActive) return badRequest("Invalid service pricing");
      const base = Number(p.basePrice); const surcharge = data.isExpress ? Number(p.expressSurchargePercent) / 100 : 0;
      const unitPrice = Math.round(base * (1 + surcharge) * 100) / 100; const lineTotal = Math.round(unitPrice * item.quantity * 100) / 100;
      subtotal += lineTotal; items.push({ laundryServiceId:item.laundryServiceId, description:item.description, quantity:item.quantity, unit:p.unit, unitPrice, lineTotal, garmentNotes:item.garmentNotes });
    }
    // Fee config is authoritative; customer-arranged transport has no platform dispatch fee.
    const baseFee = feeConfig ? Number(feeConfig.flatFeePerJob) : 0;
    const pickupDispatchFee = ["RoundTrip","PickupOnly"].includes(data.deliveryMode) ? baseFee : 0;
    const returnDispatchFee = ["RoundTrip","DeliveryOnly"].includes(data.deliveryMode) ? baseFee : 0;
    const deliveryFee = pickupDispatchFee + returnDispatchFee;
    const total = Math.round((subtotal + deliveryFee) * 100) / 100;
    const noUpfrontRequired = data.paymentMethod === "PayOnDelivery" && deliveryFee === 0;
    const initialStatus = noUpfrontRequired ? "PaymentConfirmed" : "AwaitingPayment";
    const order = await prisma.order.create({ data: {
      orderNumber: orderNumber(), customerId: customer.id, businessId:data.businessId, branchId:data.branchId,
      pickupAddressId:data.pickupAddressId, deliveryAddressId:data.deliveryAddressId, paymentMethod:data.paymentMethod,
      deliveryMode:data.deliveryMode, subtotal, deliveryFee, pickupDispatchFee, returnDispatchFee, discount:0, total,
      scheduledPickupAt:data.scheduledPickupAt, scheduledDeliveryAt:data.scheduledDeliveryAt, notes:data.notes, isExpress:data.isExpress,
      status:initialStatus, paymentStatus:"Pending", items:{create:items}, timeline:{create:{status:initialStatus,notes:noUpfrontRequired?"No upfront payment required; balance payable after service.":"Order created; awaiting required upfront payment."}}
    }, include:{items:true,timeline:true} });
    await Promise.all([
      notifyBusinessUsers(data.businessId, "System", { title: "New laundry order", body: `Order ${order.orderNumber} has been placed.`, data: { orderId: order.id, orderNumber: order.orderNumber } }),
      notifyUser(String(user.sub), "OrderStatus", { title: "Order created", body: `Order ${order.orderNumber} was created successfully.`, data: { orderId: order.id, status: initialStatus } }, [NotificationChannel.InApp, NotificationChannel.Push]),
    ]).catch(() => undefined);
    return NextResponse.json({ order }, { status: 201 });
  } catch (e) { return authError(e); }
}
