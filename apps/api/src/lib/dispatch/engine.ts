import { DispatchTaskStatus, DispatchTaskType, OrderStatus, RiderAvailability, UserType } from "@prisma/client";
import { prisma } from "../prisma";
import { transitionOrder } from "../orders/transition";
import { notifyUser, notifyBusinessUsers } from "../notifications/service";

export class DispatchError extends Error {
  constructor(public code: "NOT_FOUND"|"FORBIDDEN"|"CONFLICT"|"PRECONDITION_FAILED"|"BAD_REQUEST", message: string){ super(message); }
}

export async function businessIdsForUser(userId:string, type:UserType){
  if(type===UserType.Admin) return null;
  const owned=await prisma.business.findMany({where:{ownerUserId:userId,deletedAt:null},select:{id:true}});
  const staff=await prisma.staffProfile.findUnique({where:{userId},select:{businessId:true}});
  return [...new Set([...owned.map(x=>x.id), ...(staff?[staff.businessId]:[])])];
}

async function assertBusinessAccess(userId:string,type:UserType,businessId:string){
  const ids=await businessIdsForUser(userId,type);
  if(ids && !ids.includes(businessId)) throw new DispatchError("FORBIDDEN","You cannot manage dispatch for this business.");
}

function requiredTypeForOrder(type:DispatchTaskType, mode:string){
  if(mode==="CustomerArranged") return false;
  if(type===DispatchTaskType.Pickup) return mode==="RoundTrip" || mode==="PickupOnly";
  return mode==="RoundTrip" || mode==="DeliveryOnly";
}

export async function assignRider(input:{orderId:string;riderId:string;taskType:DispatchTaskType;actorUserId:string;actorType:UserType}){
  const order=await prisma.order.findFirst({where:{id:input.orderId,deletedAt:null},select:{id:true,businessId:true,status:true,deliveryMode:true,paymentStatus:true,pickupDispatchFee:true,returnDispatchFee:true}});
  if(!order) throw new DispatchError("NOT_FOUND","Order not found.");
  await assertBusinessAccess(input.actorUserId,input.actorType,order.businessId);
  if(!requiredTypeForOrder(input.taskType,order.deliveryMode)) throw new DispatchError("PRECONDITION_FAILED",`This order does not use Savi ${input.taskType.toLowerCase()} dispatch.`);
  const allowed = input.taskType===DispatchTaskType.Pickup ? [OrderStatus.AwaitingPickupAssignment] : [OrderStatus.ReadyForDelivery];
  if(!allowed.includes(order.status)) throw new DispatchError("PRECONDITION_FAILED",`Order is ${order.status}; it is not ready for ${input.taskType.toLowerCase()} assignment.`);
  const rider=await prisma.dispatchRiderProfile.findFirst({where:{id:input.riderId,businessId:order.businessId,isActive:true},select:{id:true,availability:true}});
  if(!rider) throw new DispatchError("NOT_FOUND","Active rider not found for this business.");
  if(rider.availability!==RiderAvailability.Online) throw new DispatchError("PRECONDITION_FAILED","Rider must be online and available.");
  const existing=await prisma.dispatchTask.findFirst({where:{orderId:order.id,type:input.taskType,status:{in:["Assigned","Accepted","InProgress"]}}});
  if(existing) throw new DispatchError("CONFLICT","This dispatch leg already has an active assignment. Reassign or cancel it first.");
  const task=await prisma.dispatchTask.create({data:{orderId:order.id,businessId:order.businessId,riderId:rider.id,type:input.taskType,status:DispatchTaskStatus.Assigned,assignedAt:new Date()}});
  await transitionOrder({orderId:order.id,to:input.taskType===DispatchTaskType.Pickup?OrderStatus.PickupAssigned:OrderStatus.DeliveryAssigned,userId:input.actorUserId,actor:input.actorType,notes:`${input.taskType} rider assigned.`});
  const riderUser = await prisma.dispatchRiderProfile.findUnique({ where: { id: rider.id }, select: { userId: true } });
  if (riderUser) await notifyUser(riderUser.userId, "Dispatch", { title: `New ${input.taskType.toLowerCase()} assignment`, body: "A new dispatch job has been assigned to you.", data: { taskId: task.id, orderId: order.id, taskType: input.taskType } }).catch(() => undefined);
  return task;
}

export async function reassignRider(input:{taskId:string;riderId:string;actorUserId:string;actorType:UserType}){
  const task=await prisma.dispatchTask.findUnique({where:{id:input.taskId},include:{order:{select:{id:true,businessId:true,status:true}}}});
  if(!task) throw new DispatchError("NOT_FOUND","Dispatch task not found.");
  await assertBusinessAccess(input.actorUserId,input.actorType,task.businessId);
  if(![DispatchTaskStatus.Assigned,DispatchTaskStatus.Rejected].includes(task.status)) throw new DispatchError("PRECONDITION_FAILED","Only an unstarted or rejected task can be reassigned.");
  const rider=await prisma.dispatchRiderProfile.findFirst({where:{id:input.riderId,businessId:task.businessId,isActive:true,availability:RiderAvailability.Online}});
  if(!rider) throw new DispatchError("PRECONDITION_FAILED","New rider must be active, online, and belong to this business.");
  return prisma.dispatchTask.update({where:{id:task.id},data:{riderId:rider.id,status:DispatchTaskStatus.Assigned,assignedAt:new Date(),acceptedAt:null,rejectedAt:null,rejectionReason:null}});
}

export async function cancelTask(input:{taskId:string;reason?:string;actorUserId:string;actorType:UserType}){
  const task=await prisma.dispatchTask.findUnique({where:{id:input.taskId},include:{order:{select:{status:true}}}});
  if(!task) throw new DispatchError("NOT_FOUND","Dispatch task not found.");
  await assertBusinessAccess(input.actorUserId,input.actorType,task.businessId);
  if([DispatchTaskStatus.Completed,DispatchTaskStatus.Cancelled].includes(task.status)) throw new DispatchError("CONFLICT","Task is already closed.");
  await prisma.dispatchTask.update({where:{id:task.id},data:{status:DispatchTaskStatus.Cancelled,cancelledAt:new Date(),cancellationReason:input.reason}});
  if(task.riderId) await prisma.dispatchRiderProfile.updateMany({where:{id:task.riderId,availability:RiderAvailability.OnJob},data:{availability:RiderAvailability.Online}});
  const rollback=task.type===DispatchTaskType.Pickup?OrderStatus.AwaitingPickupAssignment:OrderStatus.ReadyForDelivery;
  const expected=task.type===DispatchTaskType.Pickup?OrderStatus.PickupAssigned:OrderStatus.DeliveryAssigned;
  if(task.order.status===expected) await transitionOrder({orderId:task.orderId,to:rollback,userId:input.actorUserId,actor:input.actorType,notes:`${task.type} assignment cancelled. ${input.reason||""}`});
  return {ok:true};
}

async function riderTask(taskId:string,userId:string){
  const rider=await prisma.dispatchRiderProfile.findUnique({where:{userId}});
  if(!rider) throw new DispatchError("FORBIDDEN","Dispatch rider profile not found.");
  const task=await prisma.dispatchTask.findFirst({where:{id:taskId,riderId:rider.id},include:{order:true}});
  if(!task) throw new DispatchError("NOT_FOUND","Assigned task not found.");
  return {rider,task};
}

export async function riderAction(input:{taskId:string;action:"accept"|"reject"|"start"|"complete";userId:string;reason?:string;proof?:{imageUrl?:string;signatureUrl?:string;recipientName?:string;notes?:string;lat?:number;lng?:number}}){
  const {rider,task}=await riderTask(input.taskId,input.userId);
  if(input.action==="accept"){
    if(task.status!==DispatchTaskStatus.Assigned) throw new DispatchError("CONFLICT","Only an assigned task can be accepted.");
    return prisma.$transaction(async tx=>{await tx.dispatchRiderProfile.update({where:{id:rider.id},data:{availability:RiderAvailability.OnJob}});return tx.dispatchTask.update({where:{id:task.id},data:{status:DispatchTaskStatus.Accepted,acceptedAt:new Date()}})});
  }
  if(input.action==="reject"){
    if(task.status!==DispatchTaskStatus.Assigned) throw new DispatchError("CONFLICT","Only an assigned task can be rejected.");
    const rejected = await prisma.dispatchTask.update({where:{id:task.id},data:{status:DispatchTaskStatus.Rejected,rejectedAt:new Date(),rejectionReason:input.reason||"Rider rejected assignment."}});
    await notifyBusinessUsers(task.businessId, "Dispatch", { title: "Rider rejected assignment", body: `A ${task.type.toLowerCase()} assignment was rejected and needs reassignment.`, data: { taskId: task.id, orderId: task.orderId } }).catch(() => undefined);
    return rejected;
  }
  if(input.action==="start"){
    if(task.status!==DispatchTaskStatus.Accepted) throw new DispatchError("PRECONDITION_FAILED","Accept the assignment before starting it.");
    const target=task.type===DispatchTaskType.Pickup?OrderStatus.PickupInProgress:OrderStatus.OutForDelivery;
    await transitionOrder({orderId:task.orderId,to:target,userId:input.userId,actor:UserType.DispatchRider,notes:`Rider started ${task.type.toLowerCase()}.`});
    return prisma.dispatchTask.update({where:{id:task.id},data:{status:DispatchTaskStatus.InProgress}});
  }
  if(task.status!==DispatchTaskStatus.InProgress) throw new DispatchError("PRECONDITION_FAILED","Start the task before completing it.");
  if(!input.proof?.imageUrl && !input.proof?.signatureUrl && !input.proof?.recipientName) throw new DispatchError("PRECONDITION_FAILED","Proof of handoff is required to complete a dispatch task.");
  const target=task.type===DispatchTaskType.Pickup?OrderStatus.LaundryReceived:OrderStatus.Delivered;
  await transitionOrder({orderId:task.orderId,to:target,userId:input.userId,actor:UserType.DispatchRider,notes:`${task.type} completed with proof of handoff.`});
  return prisma.$transaction(async tx=>{
    await tx.proofOfDelivery.upsert({where:{dispatchTaskId:task.id},create:{dispatchTaskId:task.id,...input.proof},update:{...input.proof,capturedAt:new Date()}});
    const done=await tx.dispatchTask.update({where:{id:task.id},data:{status:DispatchTaskStatus.Completed,completedAt:new Date()}});
    await tx.dispatchRiderProfile.update({where:{id:rider.id},data:{availability:RiderAvailability.Online,totalDeliveries:{increment:1}}});
    return done;
  });
}
