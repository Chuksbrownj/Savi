import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";
import { badRequest } from "../../../lib/http";

const updateSchema = z.object({ fullName:z.string().min(2).max(120).optional(), phone:z.string().min(7).max(24).optional(), email:z.string().email().optional() }).refine(v=>Object.keys(v).length>0);
export async function GET(req:NextRequest){try{const u=await requireUser(req,["Customer"]);const user=await prisma.user.findUnique({where:{id:String(u.sub)},select:{id:true,fullName:true,email:true,phone:true,isEmailVerified:true,isPhoneVerified:true,createdAt:true,customerProfile:{select:{id:true,defaultAddressId:true}}}});return NextResponse.json({user});}catch(e){return authError(e)}}
export async function PATCH(req:NextRequest){try{const u=await requireUser(req,["Customer"]);const p=updateSchema.safeParse(await req.json().catch(()=>null));if(!p.success)return badRequest("Invalid profile",p.error.flatten());const user=await prisma.user.update({where:{id:String(u.sub)},data:p.data,select:{id:true,fullName:true,email:true,phone:true,isEmailVerified:true,isPhoneVerified:true}});return NextResponse.json({user});}catch(e:any){if(e?.code==="P2002")return badRequest("Email or phone is already in use");return authError(e)}}
