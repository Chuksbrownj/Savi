import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { requireUser } from "../../../../lib/auth/session";
import { authError } from "../../../../lib/auth/errors";
import { transitionOrder } from "../../../../lib/orders/transition";
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{const u=await requireUser(req,["Customer"]);const {id}=await params;const c=await prisma.customerProfile.findUnique({where:{userId:String(u.sub)}});const o=c?await prisma.order.findFirst({where:{id,customerId:c.id,status:"Delivered"}}):null;if(!o)return NextResponse.json({error:"Delivered order not found"},{status:404});const order=await transitionOrder({orderId:id,to:"Completed",actorType:"Customer",actorUserId:String(u.sub),notes:"Receipt confirmed by customer"});return NextResponse.json({order});}catch(e){return authError(e)}}
