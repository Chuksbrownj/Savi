import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";
import { prisma } from "../../../lib/prisma";
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { const u=await requireUser(req); const {id}=await params; const changed=await prisma.notification.updateMany({where:{id,userId:String(u.sub)},data:{isRead:true}}); return changed.count?NextResponse.json({ok:true}):NextResponse.json({error:"Notification not found"},{status:404}); } catch(e){return authError(e)}
}
