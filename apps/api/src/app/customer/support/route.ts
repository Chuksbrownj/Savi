import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";
import { badRequest } from "../../../lib/http";
const schema=z.object({orderId:z.string().uuid().optional(),subject:z.string().min(3).max(120),description:z.string().min(10).max(3000)});
export async function GET(req:NextRequest){try{const u=await requireUser(req,["Customer"]);const tickets=await prisma.supportTicket.findMany({where:{userId:String(u.sub)},orderBy:{createdAt:"desc"}});return NextResponse.json({tickets});}catch(e){return authError(e)}}
export async function POST(req:NextRequest){try{const u=await requireUser(req,["Customer"]);const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)return badRequest("Invalid support request",p.error.flatten());if(p.data.orderId){const c=await prisma.customerProfile.findUnique({where:{userId:String(u.sub)}});const owns=c&&await prisma.order.findFirst({where:{id:p.data.orderId,customerId:c.id},select:{id:true}});if(!owns)return NextResponse.json({error:"Order not found"},{status:404});}const ticket=await prisma.supportTicket.create({data:{userId:String(u.sub),...p.data}});return NextResponse.json({ticket},{status:201});}catch(e){return authError(e)}}
