import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";
import { prisma } from "../../../lib/prisma";
import { validCoordinate } from "../../../lib/location/geo";

const schema = z.object({
  taskId: z.string().uuid().optional(), lat: z.number(), lng: z.number(), accuracyMeters: z.number().min(0).max(5000).optional(),
  heading: z.number().min(0).max(360).optional(), speedMps: z.number().min(0).max(100).optional(), capturedAt: z.coerce.date().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser(req, ["DispatchRider"]);
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !validCoordinate(parsed.data as {lat:number;lng:number})) return NextResponse.json({ error: "Invalid location update" }, { status: 400 });
    const rider = await prisma.dispatchRiderProfile.findUnique({ where: { userId: String(user.sub) } });
    if (!rider || !rider.isActive) return NextResponse.json({ error: "Active rider profile not found" }, { status: 403 });
    let taskId: string | undefined;
    if (parsed.data.taskId) {
      const task = await prisma.dispatchTask.findFirst({ where: { id: parsed.data.taskId, riderId: rider.id, status: { in: ["Accepted", "InProgress"] } } });
      if (!task) return NextResponse.json({ error: "Location can only be attached to your accepted or active dispatch job" }, { status: 403 });
      taskId = task.id;
    }
    const capturedAt = parsed.data.capturedAt ?? new Date();
    if (capturedAt.getTime() > Date.now() + 60_000 || capturedAt.getTime() < Date.now() - 30 * 60_000) return NextResponse.json({ error: "Location timestamp is outside the accepted window" }, { status: 400 });
    const ping = await prisma.$transaction(async tx => {
      await tx.dispatchRiderProfile.update({ where: { id: rider.id }, data: { currentLat: parsed.data.lat, currentLng: parsed.data.lng } });
      return tx.riderLocationPing.create({ data: { riderId: rider.id, dispatchTaskId: taskId, lat: parsed.data.lat, lng: parsed.data.lng, accuracyMeters: parsed.data.accuracyMeters, heading: parsed.data.heading, speedMps: parsed.data.speedMps, capturedAt } });
    });
    return NextResponse.json({ location: ping });
  } catch (e) { return authError(e); }
}
