package orders

type Status string
type Actor string

const (
	Draft                    Status = "Draft"
	AwaitingPayment          Status = "AwaitingPayment"
	PaymentConfirmed         Status = "PaymentConfirmed"
	AwaitingPickupAssignment Status = "AwaitingPickupAssignment"
	PickupAssigned           Status = "PickupAssigned"
	PickupInProgress         Status = "PickupInProgress"
	LaundryReceived          Status = "LaundryReceived"
	Sorting                  Status = "Sorting"
	Washing                  Status = "Washing"
	Drying                   Status = "Drying"
	Ironing                  Status = "Ironing"
	Packaging                Status = "Packaging"
	ReadyForDelivery         Status = "ReadyForDelivery"
	DeliveryAssigned         Status = "DeliveryAssigned"
	OutForDelivery           Status = "OutForDelivery"
	Delivered                Status = "Delivered"
	Completed                Status = "Completed"
	Cancelled                Status = "Cancelled"
	Customer                 Actor  = "Customer"
	BusinessOwner            Actor  = "BusinessOwner"
	Staff                    Actor  = "Staff"
	DispatchRider            Actor  = "DispatchRider"
	Admin                    Actor  = "Admin"
	System                   Actor  = "System"
)

type rule struct {
	to     Status
	actors []Actor
}

var business = []Actor{BusinessOwner, Staff, Admin}
var rider = []Actor{DispatchRider, Admin}

func r(to Status, a ...Actor) rule { return rule{to, a} }

var transitions = map[Status][]rule{
	Draft:                    {r(AwaitingPayment, Customer, BusinessOwner, Staff, Admin), r(Cancelled, Customer, BusinessOwner, Staff, Admin)},
	AwaitingPayment:          {r(PaymentConfirmed, BusinessOwner, Staff, Admin, System), r(Cancelled, Customer, BusinessOwner, Staff, Admin)},
	PaymentConfirmed:         {r(AwaitingPickupAssignment, BusinessOwner, Staff, Admin, System), r(Cancelled, business...)},
	AwaitingPickupAssignment: {r(PickupAssigned, business...), r(Cancelled, business...)},
	PickupAssigned:           {r(PickupInProgress, rider...), r(AwaitingPickupAssignment, business...), r(Cancelled, business...)},
	PickupInProgress:         {r(LaundryReceived, DispatchRider, Admin, BusinessOwner, Staff)},
	LaundryReceived:          {r(Sorting, business...)}, Sorting: {r(Washing, business...)}, Washing: {r(Drying, business...)}, Drying: {r(Ironing, business...)}, Ironing: {r(Packaging, business...)}, Packaging: {r(ReadyForDelivery, business...)}, ReadyForDelivery: {r(DeliveryAssigned, business...)}, DeliveryAssigned: {r(OutForDelivery, rider...), r(ReadyForDelivery, business...)}, OutForDelivery: {r(Delivered, rider...)}, Delivered: {r(Completed, Customer, BusinessOwner, Staff, Admin, System)}, Completed: {}, Cancelled: {},
}

func CanTransition(from, to Status, actor Actor) bool {
	for _, x := range transitions[from] {
		if x.to == to {
			for _, a := range x.actors {
				if a == actor {
					return true
				}
			}
		}
	}
	return false
}
func AllowedTransitions(from Status, actor Actor) []Status {
	out := []Status{}
	for _, x := range transitions[from] {
		for _, a := range x.actors {
			if a == actor {
				out = append(out, x.to)
				break
			}
		}
	}
	return out
}
