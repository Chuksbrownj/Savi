import { NextRequest, NextResponse } from "next/server";
import { NotificationChannel } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";
import { prisma } from "../../../lib/prisma";
const schema=z.object({category:z.enum(["OrderStatus","Dispatch","Payment","System","Marketing"]),channel:z.nativeEnum(NotificationChannel),isOptedOut:z.boolean()});
export async function GET(req:NextRequest){try{const u=await requireUser(req);return NextResponse.json({preferences:await prisma.notificationPreference.findMany({where:{userId:String(u.sub)},orderBy:[{category:"asc"},{channel:"asc"}]})})}catch(e){return authError(e)}}
export async function PUT(req:NextRequest){try{const u=await requireUser(req);const p=schema.safeParse(await req.json().catch(()=>null));if(!p.success)return NextResponse.json({error:"Invalid preference",details:p.error.flatten()},{status:400});const preference=await prisma.notificationPreference.upsert({where:{userId_category_channel:{userId:String(u.sub),category:p.data.category,channel:p.data.channel}},create:{userId:String(u.sub),...p.data},update:{isOptedOut:p.data.isOptedOut}});return NextResponse.json({preference})}catch(e){return authError(e)}}
