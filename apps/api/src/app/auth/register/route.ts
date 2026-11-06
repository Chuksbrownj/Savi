import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { hashPassword } from "../../../lib/auth/password";
import { createAccessToken, hashRefreshToken, newRefreshToken, refreshExpiry } from "../../../lib/auth/tokens";
import { badRequest } from "../../../lib/http";

const schema = z.object({ fullName:z.string().min(2).max(100), email:z.string().email().transform(v=>v.toLowerCase()), phone:z.string().min(7).max(20).optional(), password:z.string().min(8).max(128) });
export async function POST(req: NextRequest) {
  const parsed=schema.safeParse(await req.json().catch(()=>null)); if(!parsed.success) return badRequest("Invalid registration data", parsed.error.flatten());
  const {fullName,email,phone,password}=parsed.data;
  if(await prisma.user.findFirst({where:{OR:[{email}, ...(phone?[{phone}]:[])]}})) return NextResponse.json({error:"Account already exists"},{status:409});
  const user=await prisma.user.create({data:{fullName,email,phone,passwordHash:await hashPassword(password),userType:"Customer",customerProfile:{create:{}}},select:{id:true,fullName:true,email:true,phone:true,userType:true}});
  const refreshToken=newRefreshToken(); await prisma.refreshToken.create({data:{userId:user.id,tokenHash:hashRefreshToken(refreshToken),expiresAt:refreshExpiry()}});
  return NextResponse.json({user,accessToken:await createAccessToken({sub:user.id,userType:user.userType,email:user.email}),refreshToken},{status:201});
}
