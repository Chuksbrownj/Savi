import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { requireUser } from "../../../../lib/auth/session";
import { authError } from "../../../../lib/auth/errors";
import { badRequest } from "../../../../lib/http";
import { transitionOrder } from "../../../../lib/orders/transition";
const schema=z.object({reason:z.string().min(3).max(300).optional()});
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{const u=await requireUser(req,["Customer"]);const {id}=await params;const p=schema.safeParse(await req.json().catch(()=>({})));if(!p.success)return badRequest("Invalid cancellation",p.error.flatten());const c=await prisma.customerProfile.findUnique({where:{userId:String(u.sub)}});const o=c?await prisma.order.findFirst({where:{id,customerId:c.id,deletedAt:null}}):null;if(!o)return NextResponse.json({error:"Order not found"},{status:404});if(!["Draft","AwaitingPayment"].includes(o.status))return NextResponse.json({error:"Customer cancellation is only available before payment confirmation. Contact support for later cancellations."},{status:409});const order=await transitionOrder({orderId:id,to:"Cancelled",actorType:"Customer",actorUserId:String(u.sub),notes:p.data.reason||"Cancelled by customer"});return NextResponse.json({order});}catch(e){return authError(e)}}
