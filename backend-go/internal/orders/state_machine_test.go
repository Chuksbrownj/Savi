package orders

import "testing"

func TestCoreTransitions(t *testing.T) {
	cases := []struct {
		from, to Status
		actor    Actor
		ok       bool
	}{{AwaitingPayment, PaymentConfirmed, System, true}, {Washing, Drying, Staff, true}, {Washing, ReadyForDelivery, Staff, false}, {PickupAssigned, PickupInProgress, Customer, false}, {Completed, Cancelled, Admin, false}, {Delivered, Completed, Customer, true}}
	for _, c := range cases {
		if got := CanTransition(c.from, c.to, c.actor); got != c.ok {
			t.Fatalf("%s -> %s actor %s got %v", c.from, c.to, c.actor, got)
		}
	}
}
