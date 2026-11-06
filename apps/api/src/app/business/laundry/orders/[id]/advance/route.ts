import { NextRequest, NextResponse } from "next/server";
import { OrderStatus, UserType } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "../../../../../../lib/auth/session";
import { authError } from "../../../../../../lib/auth/errors";
import { advanceLaundry, LaundryOperationError, LAUNDRY_STAGES } from "../../../../../../lib/laundry/operations";
import { OrderTransitionError } from "../../../../../../lib/orders/transition";
const schema=z.object({to:z.nativeEnum(OrderStatus),notes:z.string().trim().min(1).max(1000).optional()});
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{const u=await requireUser(req,["BusinessOwner","Staff","Admin"]);const {id}=await params;const p=schema.safeParse(await req.json());if(!p.success||!LAUNDRY_STAGES.includes(p.success?p.data.to:OrderStatus.Draft))return NextResponse.json({error:"Invalid laundry stage",details:p.success?undefined:p.error.flatten()},{status:400});const order=await advanceLaundry({orderId:id,to:p.data.to,userId:String(u.sub),actor:String(u.userType) as UserType,notes:p.data.notes});return NextResponse.json({order});}catch(e){if(e instanceof LaundryOperationError||e instanceof OrderTransitionError)return NextResponse.json({error:e.message,code:e.code},{status:e.code==="NOT_FOUND"?404:e.code==="FORBIDDEN"?403:409});return authError(e)}}
