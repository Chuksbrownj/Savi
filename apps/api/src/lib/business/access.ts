import { prisma } from "../prisma";

export async function businessIdsForUser(userId:string,userType:string){
  if(userType==="Admin") return null;
  const [owned,staff]=await Promise.all([
    prisma.business.findMany({where:{ownerUserId:userId,deletedAt:null},select:{id:true}}),
    prisma.staffProfile.findUnique({where:{userId},select:{businessId:true,isActive:true}})
  ]);
  return [...new Set([...owned.map(x=>x.id),...(staff?.isActive?[staff.businessId]:[])])];
}
export async function requireBusinessAccess(userId:string,userType:string,businessId:string){
  const ids=await businessIdsForUser(userId,userType);
  if(ids!==null&&!ids.includes(businessId)) throw new Error("FORBIDDEN");
}
