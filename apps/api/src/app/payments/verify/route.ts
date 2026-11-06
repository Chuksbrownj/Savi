import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { requireUser } from "../../../lib/auth/session";
import { adapterFor } from "../../../lib/payments/provider-registry";
import { reconcileVerifiedPayment } from "../../../lib/payments/reconcile";
const schema=z.object({reference:z.string().min(5),transactionId:z.union([z.string(),z.number()]).transform(String)});
export async function POST(req:NextRequest){try{const user=await requireUser(req,["Customer"]);const parsed=schema.safeParse(await req.json().catch(()=>null));if(!parsed.success)return NextResponse.json({error:"Invalid verification request"},{status:400});const customer=await prisma.customerProfile.findUnique({where:{userId:String(user.sub)}});const payment=await prisma.payment.findFirst({where:{providerReference:parsed.data.reference,order:{customerId:customer?.id}},include:{providerConfig:true}});if(!payment||!payment.providerConfig)return NextResponse.json({error:"Payment not found"},{status:404});const verified=await adapterFor(payment.providerConfig).verify(parsed.data.transactionId);const result=await reconcileVerifiedPayment(payment.id,verified);return NextResponse.json(result);}catch(e){const m=e instanceof Error?e.message:"Verification failed";if(m==="UNAUTHORIZED")return NextResponse.json({error:"Unauthorized"},{status:401});return NextResponse.json({error:m},{status:500})}}
