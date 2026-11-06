import { NextRequest, NextResponse } from "next/server";
import { UserType } from "@prisma/client";
import { z } from "zod";
import { requireUser } from "../../../../../../lib/auth/session";
import { authError } from "../../../../../../lib/auth/errors";
import { addLaundryNote, LaundryOperationError } from "../../../../../../lib/laundry/operations";
const schema=z.object({notes:z.string().trim().min(1).max(1000)});
export async function POST(req:NextRequest,{params}:{params:Promise<{id:string}>}){try{const u=await requireUser(req,["BusinessOwner","Staff","Admin"]);const {id}=await params;const p=schema.safeParse(await req.json());if(!p.success)return NextResponse.json({error:"A note between 1 and 1000 characters is required"},{status:400});const log=await addLaundryNote({orderId:id,userId:String(u.sub),actor:String(u.userType) as UserType,notes:p.data.notes});return NextResponse.json({log},{status:201});}catch(e){if(e instanceof LaundryOperationError)return NextResponse.json({error:e.message,code:e.code},{status:e.code==="NOT_FOUND"?404:e.code==="FORBIDDEN"?403:409});return authError(e)}}
