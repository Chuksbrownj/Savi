import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { adapterFor } from "../../../lib/payments/provider-registry";
import { reconcileVerifiedPayment } from "../../../lib/payments/reconcile";
function safe(a:string,b:string){const aa=Buffer.from(a);const bb=Buffer.from(b);return aa.length===bb.length&&crypto.timingSafeEqual(aa,bb)}
export async function POST(req:NextRequest){
  const raw=await req.text(); const secret=process.env.FLUTTERWAVE_SECRET_HASH||"";
  const signature=req.headers.get("flutterwave-signature"); const legacy=req.headers.get("verif-hash");
  const hmac=secret?crypto.createHmac("sha256",secret).update(raw).digest("base64"):"";
  const valid=!!secret&&((signature&&safe(signature,hmac))||(legacy&&safe(legacy,secret)));
  if(!valid)return NextResponse.json({error:"Invalid webhook signature"},{status:401});
  let payload:any;try{payload=JSON.parse(raw)}catch{return NextResponse.json({error:"Invalid JSON"},{status:400})}
  const data=payload.data||payload; const transactionId=String(data.id||""); const eventType=String(payload.event||"unknown"); const status=String(data.status||"");
  if(!transactionId)return NextResponse.json({received:true});
  const eventKey=`flutterwave:${eventType}:${transactionId}:${status}`;
  try{await prisma.paymentWebhookEvent.create({data:{provider:"Flutterwave",eventKey,providerTransactionId:transactionId,eventType,status,payload}})}catch(e:any){if(String(e?.code)==="P2002")return NextResponse.json({received:true,duplicate:true});throw e}
  // Acknowledge irrelevant/non-success events after recording them.
  if(status!=="successful"){await prisma.paymentWebhookEvent.update({where:{eventKey},data:{processedAt:new Date()}});return NextResponse.json({received:true});}
  const reference=String(data.tx_ref||""); const payment=await prisma.payment.findUnique({where:{providerReference:reference},include:{providerConfig:true}});
  if(!payment||!payment.providerConfig)return NextResponse.json({received:true,unmatched:true});
  try{const verified=await adapterFor(payment.providerConfig).verify(transactionId);await reconcileVerifiedPayment(payment.id,verified);await prisma.paymentWebhookEvent.update({where:{eventKey},data:{processedAt:new Date()}});return NextResponse.json({received:true});}catch(e){return NextResponse.json({error:"Webhook verification failed"},{status:500})}
}
