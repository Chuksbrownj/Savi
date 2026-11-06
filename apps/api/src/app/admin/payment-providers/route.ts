import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { requireUser } from "../../../lib/auth/session";
import { authError } from "../../../lib/auth/errors";
import { encryptProviderConfig } from "../../../lib/payments/crypto";

const schema = z.object({
  name: z.string().min(2).max(80), type: z.enum(["Flutterwave","Paystack","Stripe","Custom"]),
  environment: z.enum(["Test","Live"]).default("Test"), supportedCurrencies: z.array(z.string().length(3)).min(1).default(["NGN"]),
  isEnabled: z.boolean().default(false), isDefault: z.boolean().default(false),
  credentials: z.record(z.string(), z.string()).refine(v => Object.keys(v).length > 0, "Credentials are required")
});
const publicSelect = { id:true,name:true,type:true,environment:true,supportedCurrencies:true,isEnabled:true,isDefault:true,createdAt:true,updatedAt:true } as const;
export async function GET(req: NextRequest) {
  try { await requireUser(req,["Admin"]); return NextResponse.json({ providers: await prisma.paymentProvider.findMany({ select:publicSelect, orderBy:{createdAt:"desc"} }) }); }
  catch(e){ return authError(e); }
}
export async function POST(req: NextRequest) {
  try {
    const user=await requireUser(req,["Admin"]); const parsed=schema.safeParse(await req.json().catch(()=>null));
    if(!parsed.success) return NextResponse.json({error:"Invalid provider",details:parsed.error.flatten()},{status:400});
    const d=parsed.data;
    if(d.isEnabled && d.type!=="Flutterwave") return NextResponse.json({error:`${d.type} adapter is not implemented yet. Save it disabled until an adapter is added.`},{status:400});
    const provider=await prisma.$transaction(async tx=>{
      if(d.isDefault) await tx.paymentProvider.updateMany({data:{isDefault:false}});
      return tx.paymentProvider.create({data:{name:d.name,type:d.type,environment:d.environment,supportedCurrencies:d.supportedCurrencies.map(x=>x.toUpperCase()),isEnabled:d.isEnabled,isDefault:d.isDefault,encryptedConfig:encryptProviderConfig(d.credentials),createdByUserId:String(user.sub)},select:publicSelect});
    });
    return NextResponse.json({provider},{status:201});
  } catch(e){ const m=e instanceof Error?e.message:"Request failed"; if(m==="UNAUTHORIZED"||m==="FORBIDDEN") return authError(e); return NextResponse.json({error:m},{status:500}); }
}
