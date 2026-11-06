import { OrderStatus, UserType } from "@prisma/client";

export type TransitionActor = UserType | "System";

type Rule = { to: OrderStatus; actors: TransitionActor[] };

const BUSINESS: TransitionActor[] = [UserType.BusinessOwner, UserType.Staff, UserType.Admin];
const RIDER: TransitionActor[] = [UserType.DispatchRider, UserType.Admin];

export const ORDER_TRANSITIONS: Record<OrderStatus, Rule[]> = {
  Draft: [
    { to: OrderStatus.AwaitingPayment, actors: [UserType.Customer, ...BUSINESS] },
    { to: OrderStatus.Cancelled, actors: [UserType.Customer, ...BUSINESS] },
  ],
  AwaitingPayment: [
    { to: OrderStatus.PaymentConfirmed, actors: [...BUSINESS, "System"] },
    { to: OrderStatus.Cancelled, actors: [UserType.Customer, ...BUSINESS] },
  ],
  PaymentConfirmed: [
    { to: OrderStatus.AwaitingPickupAssignment, actors: [...BUSINESS, "System"] },
    { to: OrderStatus.Cancelled, actors: BUSINESS },
  ],
  AwaitingPickupAssignment: [
    { to: OrderStatus.PickupAssigned, actors: BUSINESS },
    { to: OrderStatus.Cancelled, actors: BUSINESS },
  ],
  PickupAssigned: [
    { to: OrderStatus.PickupInProgress, actors: RIDER },
    { to: OrderStatus.AwaitingPickupAssignment, actors: BUSINESS },
    { to: OrderStatus.Cancelled, actors: BUSINESS },
  ],
  PickupInProgress: [
    { to: OrderStatus.LaundryReceived, actors: [...RIDER, ...BUSINESS] },
  ],
  LaundryReceived: [
    { to: OrderStatus.Sorting, actors: BUSINESS },
  ],
  Sorting: [
    { to: OrderStatus.Washing, actors: BUSINESS },
  ],
  Washing: [
    { to: OrderStatus.Drying, actors: BUSINESS },
  ],
  Drying: [
    { to: OrderStatus.Ironing, actors: BUSINESS },
  ],
  Ironing: [
    { to: OrderStatus.Packaging, actors: BUSINESS },
  ],
  Packaging: [
    { to: OrderStatus.ReadyForDelivery, actors: BUSINESS },
  ],
  ReadyForDelivery: [
    { to: OrderStatus.DeliveryAssigned, actors: BUSINESS },
  ],
  DeliveryAssigned: [
    { to: OrderStatus.OutForDelivery, actors: RIDER },
    { to: OrderStatus.ReadyForDelivery, actors: BUSINESS },
  ],
  OutForDelivery: [
    { to: OrderStatus.Delivered, actors: RIDER },
  ],
  Delivered: [
    { to: OrderStatus.Completed, actors: [UserType.Customer, ...BUSINESS, "System"] },
  ],
  Completed: [],
  Cancelled: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus, actor: TransitionActor) {
  return ORDER_TRANSITIONS[from].some((rule) => rule.to === to && rule.actors.includes(actor));
}

export function allowedTransitions(from: OrderStatus, actor: TransitionActor) {
  return ORDER_TRANSITIONS[from].filter((rule) => rule.actors.includes(actor)).map((rule) => rule.to);
}
