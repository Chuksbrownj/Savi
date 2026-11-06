import { OrderStatus, UserType } from '@prisma/client';
import { allowedTransitions, canTransition } from '../state-machine';

describe('order state machine', () => {
  it('allows a customer to submit a draft for payment', () => {
    expect(canTransition(OrderStatus.Draft, OrderStatus.AwaitingPayment, UserType.Customer)).toBe(true);
  });

  it('does not allow customers to jump into laundry processing', () => {
    expect(canTransition(OrderStatus.PaymentConfirmed, OrderStatus.Washing, UserType.Customer)).toBe(false);
    expect(canTransition(OrderStatus.LaundryReceived, OrderStatus.Sorting, UserType.Customer)).toBe(false);
  });

  it('allows business operations to move laundry one stage at a time', () => {
    expect(canTransition(OrderStatus.LaundryReceived, OrderStatus.Sorting, UserType.BusinessOwner)).toBe(true);
    expect(canTransition(OrderStatus.Sorting, OrderStatus.Washing, UserType.Staff)).toBe(true);
    expect(canTransition(OrderStatus.Washing, OrderStatus.Ironing, UserType.Staff)).toBe(false);
  });

  it('restricts rider transitions to dispatch legs', () => {
    expect(canTransition(OrderStatus.PickupAssigned, OrderStatus.PickupInProgress, UserType.DispatchRider)).toBe(true);
    expect(canTransition(OrderStatus.PickupInProgress, OrderStatus.LaundryReceived, UserType.DispatchRider)).toBe(true);
    expect(canTransition(OrderStatus.ReadyForDelivery, OrderStatus.DeliveryAssigned, UserType.DispatchRider)).toBe(false);
  });

  it('treats completed and cancelled orders as terminal', () => {
    expect(allowedTransitions(OrderStatus.Completed, UserType.Admin)).toEqual([]);
    expect(allowedTransitions(OrderStatus.Cancelled, UserType.Admin)).toEqual([]);
  });

  it('allows customer receipt confirmation after delivery', () => {
    expect(canTransition(OrderStatus.Delivered, OrderStatus.Completed, UserType.Customer)).toBe(true);
  });
});
