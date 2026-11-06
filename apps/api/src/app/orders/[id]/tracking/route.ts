import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../../../lib/auth/session";
import { authError } from "../../../../lib/auth/errors";
import { prisma } from "../../../../lib/prisma";
import { approximateEtaMinutes, distanceKm } from "../../../../lib/location/geo";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser(req, ["Customer"]); const { id } = await params;
    const customer = await prisma.customerProfile.findUnique({ where: { userId: String(user.sub) } });
    if (!customer) return NextResponse.json({ error: "Customer profile not found" }, { status: 404 });
    const order = await prisma.order.findFirst({ where: { id, customerId: customer.id, deletedAt: null }, include: { pickupAddress: true, deliveryAddress: true, branch: { include: { address: true } }, timeline: { orderBy: { createdAt: "asc" } }, dispatchTasks: { where: { status: { not: "Cancelled" } }, include: { rider: { include: { user: { select: { fullName: true } }, vehicle: true } } }, orderBy: { createdAt: "desc" } } } });
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    const liveStatuses = ["PickupInProgress", "OutForDelivery"];
    const activeTask = order.dispatchTasks.find(t => t.status === "InProgress");
    let liveLocation: null | {lat:number;lng:number;capturedAt:Date;accuracyMeters:number|null;distanceKm:number|null;etaMinutes:number|null} = null;
    if (activeTask && liveStatuses.includes(order.status)) {
      const latest = await prisma.riderLocationPing.findFirst({ where: { dispatchTaskId: activeTask.id }, orderBy: { capturedAt: "desc" } });
      if (latest && Date.now() - latest.capturedAt.getTime() <= 10 * 60_000) {
        const destination = activeTask.type === "Pickup" ? order.pickupAddress : order.deliveryAddress;
        const d = destination.lat != null && destination.lng != null ? distanceKm({lat:latest.lat,lng:latest.lng},{lat:destination.lat,lng:destination.lng}) : null;
        liveLocation = { lat: latest.lat, lng: latest.lng, capturedAt: latest.capturedAt, accuracyMeters: latest.accuracyMeters, distanceKm: d == null ? null : Math.round(d*100)/100, etaMinutes: d == null ? null : approximateEtaMinutes(d) };
      }
    }
    const task = activeTask ?? order.dispatchTasks[0];
    return NextResponse.json({ order: { id: order.id, orderNumber: order.orderNumber, status: order.status, scheduledPickupAt: order.scheduledPickupAt, scheduledDeliveryAt: order.scheduledDeliveryAt }, route: { pickup: order.pickupAddress, branch: order.branch.address, delivery: order.deliveryAddress }, dispatch: task ? { type: task.type, status: task.status, rider: task.rider ? { name: task.rider.user.fullName, vehicle: task.rider.vehicle ? { type: task.rider.vehicle.type, model: task.rider.vehicle.model, plateNumber: task.rider.vehicle.plateNumber } : null } : null } : null, liveLocation, timeline: order.timeline });
  } catch (e) { return authError(e); }
}
