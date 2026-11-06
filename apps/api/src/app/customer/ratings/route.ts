import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";
import { badRequest } from "../../../lib/http";
const schema=z.object({orderId:z.string().uuid(),score:z.number().int().min(1).max(5),comment:z.string().max(1000).optional()});
export async function POST(req:NextRequest){try{const u=await requireUser(req,["Customer"]);const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)return badRequest("Invalid rating",p.error.flatten());const c=await prisma.customerProfile.findUnique({where:{userId:String(u.sub)}});const o=c?await prisma.order.findFirst({where:{id:p.data.orderId,customerId:c.id,status:"Completed"},include:{dispatchTasks:{where:{type:"Delivery",status:"Completed"},take:1}}}):null;if(!o)return NextResponse.json({error:"Only your completed orders can be rated"},{status:409});const rating=await prisma.rating.upsert({where:{orderId:o.id},create:{orderId:o.id,customerId:c!.id,businessId:o.businessId,riderId:o.dispatchTasks[0]?.riderId,score:p.data.score,comment:p.data.comment},update:{score:p.data.score,comment:p.data.comment,riderId:o.dispatchTasks[0]?.riderId}});return NextResponse.json({rating},{status:201});}catch(e){return authError(e)}}
