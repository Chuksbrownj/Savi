import { NextRequest,NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { requireUser } from "../../../../lib/auth/session";
import { authError } from "../../../../lib/auth/errors";
import { businessIdsForUser } from "../../../../lib/business/access";
export async function GET(req:NextRequest){try{const u=await requireUser(req,["BusinessOwner","Staff","Admin"]);const ids=await businessIdsForUser(String(u.sub),String(u.userType));const where=ids===null?{}:{businessId:{in:ids}};const [orders,customers,riders,staff,payments,settlements]=await Promise.all([
prisma.order.count({where:{...where,deletedAt:null}}),prisma.order.groupBy({by:["customerId"],where:{...where,deletedAt:null}}).then(x=>x.length),prisma.dispatchRiderProfile.count({where:{...(ids===null?{}:{businessId:{in:ids}}),isActive:true}}),prisma.staffProfile.count({where:{...(ids===null?{}:{businessId:{in:ids}}),isActive:true}}),prisma.payment.aggregate({where:{order:where,status:"Paid"},_sum:{amount:true}}),prisma.settlement.aggregate({where:{...(ids===null?{}:{businessId:{in:ids}}),status:"Pending"},_sum:{totalAmount:true}})]);return NextResponse.json({orders,customers,riders,staff,revenue:payments._sum.amount??0,pendingSettlements:settlements._sum.totalAmount??0});}catch(e){return authError(e)}}
