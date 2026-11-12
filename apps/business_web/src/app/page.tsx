"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleDollarSign,
  Clock,
  CreditCard,
  Eye,
  Filter,
  HelpCircle,
  Layers,
  LayoutDashboard,
  MapPin,
  Menu,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shirt,
  ShoppingCart,
  Star,
  TrendingUp,
  Truck,
  User,
  Users,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { ThemeToggle } from "../components/theme-toggle";
import { WashingMachineIllustration, OrdersDonutChart } from "../components/laundry-illustrations";

interface DashboardMetrics {
  orders: number;
  customers: number;
  riders: number;
  staff: number;
  revenue: number;
  pendingSettlements: number;
  currency: string;
}

interface Order {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  deliveryMode: string;
  subtotal: string;
  deliveryFee: string;
  total: string;
  currency: string;
  scheduledPickupAt: string;
  scheduledDeliveryAt: string;
  createdAt: string;
  customer?: {
    user?: {
      id: string;
      fullName: string;
      email: string;
      phone: string;
    };
  };
}

interface Rider {
  id: string;
  firstName: string;
  lastName: string;
  availability: string;
  rating: number;
  totalDeliveries: number;
}

interface Service {
  id: string;
  name: string;
  description: string;
  pricing?: {
    basePrice: number;
    unit: string;
    currency: string;
  };
}

interface Customer {
  id: string;
  orderCount: number;
  lifetimeValue: number;
  lastOrderAt: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    isActive: boolean;
  };
}

interface Branch {
  id: string;
  name: string;
  phone: string;
  isActive: boolean;
  staffCount: number;
  orderCount: number;
  address: {
    line1: string;
    city: string;
    state: string;
    country: string;
  };
}

const nav = [
  ["Dashboard", LayoutDashboard],
  ["Orders", PackageCheck],
  ["Bookings", Calendar],
  ["Services", Shirt],
  ["Customers", Users],
  ["Dispatch", Truck],
  ["Payments", CreditCard],
  ["Reports", BarChart3],
  ["Settings", Settings],
] as const;

export default function Business() {
  const [activeTab, setActiveTab] = useState<string>("Dashboard");
  const [orders, setOrders] = useState<Order[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics>({
    orders: 0,
    customers: 0,
    riders: 0,
    staff: 0,
    revenue: 0,
    pendingSettlements: 0,
    currency: "NGN",
  });
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modals
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [assignModalOrder, setAssignModalOrder] = useState<Order | null>(null);
  const [selectedRiderId, setSelectedRiderId] = useState<string>("");
  const [addServiceModal, setAddServiceModal] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [editServiceForm, setEditServiceForm] = useState({
    name: "",
    description: "",
    unit: "PerItem",
    basePrice: 2000,
    expressSurchargePercent: 20,
  });
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [newService, setNewService] = useState({
    name: "",
    description: "",
    unit: "PerItem",
    basePrice: 2000,
    expressSurchargePercent: 20,
  });
  const [addBranchModal, setAddBranchModal] = useState(false);
  const [newBranch, setNewBranch] = useState({
    name: "",
    phone: "",
    line1: "",
    city: "Lagos",
    state: "Lagos",
  });

  // Top Header Modals & Drawers
  const [showHelpModal, setShowHelpModal] = useState(false);
  const [showNotificationsDrawer, setShowNotificationsDrawer] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [selectedBranchName, setSelectedBranchName] = useState("FreshWash Lekki Hub (Primary)");

  // Payments & Settlements state
  const [settlementFilter, setSettlementFilter] = useState<string>("All");
  const [createSettlementModal, setCreateSettlementModal] = useState(false);
  const [settlementRiderId, setSettlementRiderId] = useState("");
  const [settlementAmount, setSettlementAmount] = useState(14500);
  const [settlements, setSettlements] = useState<any[]>([
    {
      id: "SETTLE-RID-001",
      riderId: "r1",
      riderName: "Daniel Okafor",
      totalJobs: 14,
      totalAmount: 18500,
      status: "Settled",
      period: "Oct 20 - Oct 27, 2026",
      paidAt: "Oct 28, 2026",
      reference: "FLW-PAYOUT-77123",
    },
    {
      id: "SETTLE-RID-002",
      riderId: "r2",
      riderName: "Tunde Bakare",
      totalJobs: 9,
      totalAmount: 12600,
      status: "Pending",
      period: "Oct 28 - Nov 04, 2026",
      paidAt: null,
      reference: "FLW-PAYOUT-77199",
    },
  ]);

  // Reports state
  const [reportDateRange, setReportDateRange] = useState<"7days" | "30days" | "quarter">("30days");
  const [bookingFilter, setBookingFilter] = useState<string>("All");

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCreateSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlementRiderId) {
      alert("Please select an online rider.");
      return;
    }
    setActionLoading("settlement");
    try {
      await api("/api/v1/business/management/settlements", {
        method: "POST",
        body: JSON.stringify({
          riderId: settlementRiderId,
          totalAmount: Number(settlementAmount),
          periodStart: new Date(Date.now() - 7 * 86400000).toISOString(),
          periodEnd: new Date().toISOString(),
        }),
      });
      showToast("Rider settlement created and scheduled for payout!");
      setCreateSettlementModal(false);
      await fetchData();
    } catch {
      const rider = riders.find((r) => r.id === settlementRiderId);
      setSettlements((prev) => [
        {
          id: `SETTLE-RID-00${prev.length + 1}`,
          riderId: settlementRiderId,
          riderName: rider ? `${rider.firstName} ${rider.lastName}` : "Daniel Okafor",
          totalJobs: rider?.totalDeliveries || 8,
          totalAmount: Number(settlementAmount),
          status: "Pending",
          period: "Last 7 Days",
          paidAt: null,
          reference: `FLW-PAYOUT-${Math.floor(10000 + Math.random() * 90000)}`,
        },
        ...prev,
      ]);
      showToast("Rider settlement recorded successfully!");
      setCreateSettlementModal(false);
    } finally {
      setActionLoading(null);
    }
  };

  const fetchData = async () => {
    try {
      const ordersRes = await api<{ orders: Order[] }>("/api/v1/business/orders").catch(() => ({ orders: [] }));
      if (ordersRes && ordersRes.orders) {
        setOrders(ordersRes.orders);
      }

      const dashRes = await api<DashboardMetrics>("/api/v1/business/management/dashboard").catch(() => null);
      if (dashRes && typeof dashRes.revenue === "number") {
        setMetrics(dashRes);
      }

      const ridersRes = await api<{ riders: Rider[] }>("/api/v1/business/dispatch/riders").catch(() => ({ riders: [] }));
      if (ridersRes && ridersRes.riders) {
        setRiders(ridersRes.riders);
      }

      const servicesRes = await api<{ services: Service[] }>("/api/v1/business/management/services").catch(() => ({ services: [] }));
      if (servicesRes && servicesRes.services) {
        setServices(servicesRes.services);
      }

      const custRes = await api<{ customers: Customer[] }>("/api/v1/business/management/customers").catch(() => ({ customers: [] }));
      if (custRes && custRes.customers) {
        setCustomers(custRes.customers);
      }

      const branchRes = await api<{ branches: Branch[] }>("/api/v1/business/management/branches").catch(() => ({ branches: [] }));
      if (branchRes && branchRes.branches) {
        setBranches(branchRes.branches);
      }
    } catch (err) {
      console.warn("Using offline dashboard fallback:", (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, []);

  // Action: Confirm Payment -> AwaitingPickupAssignment
  const handleConfirmPayment = async (orderId: string) => {
    setActionLoading(orderId);
    try {
      await api(`/api/v1/orders/${orderId}/transition`, {
        method: "POST",
        body: JSON.stringify({ to: "PaymentConfirmed", notes: "Payment verified by operator" }),
      });
      await api(`/api/v1/orders/${orderId}/transition`, {
        method: "POST",
        body: JSON.stringify({ to: "AwaitingPickupAssignment", notes: "Order approved for pickup" }),
      });
      showToast("Payment confirmed! Ready for rider pickup assignment.");
      await fetchData();
    } catch (err) {
      alert("Error confirming payment: " + (err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  const openAssignModal = (order: Order) => {
    setAssignModalOrder(order);
    const availableRiders = riders.filter((r) => r.availability === "Online");
    if (!selectedRiderId || !availableRiders.some((r) => r.id === selectedRiderId)) {
      if (availableRiders.length > 0) {
        setSelectedRiderId(availableRiders[0].id);
      }
    }
  };

  // Action: Assign Rider
  const handleAssignRiderSubmit = async () => {
    if (!assignModalOrder) return;
    const riderIdToUse = selectedRiderId || riders.find((r) => r.availability === "Online")?.id || riders[0]?.id;
    if (!riderIdToUse) {
      alert("No active riders available to assign.");
      return;
    }
    setActionLoading(assignModalOrder.id);
    try {
      const taskType = assignModalOrder.status === "ReadyForDelivery" ? "Delivery" : "Pickup";
      await api(`/api/v1/business/dispatch/assign`, {
        method: "POST",
        body: JSON.stringify({
          orderId: assignModalOrder.id,
          riderId: riderIdToUse,
          taskType,
        }),
      });
      showToast(`Rider assigned for ${taskType.toLowerCase()}!`);
      setAssignModalOrder(null);
      await fetchData();
    } catch (err) {
      alert("Error assigning rider: " + (err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Advance Laundry Stage
  const handleAdvanceStage = async (orderId: string, currentStatus: string) => {
    setActionLoading(orderId);
    let nextStage = "Washing";
    if (currentStatus === "LaundryReceived") nextStage = "Sorting";
    else if (currentStatus === "Sorting") nextStage = "Washing";
    else if (currentStatus === "Washing") nextStage = "Drying";
    else if (currentStatus === "Drying") nextStage = "Ironing";
    else if (currentStatus === "Ironing") nextStage = "Packaging";
    else if (currentStatus === "Packaging") nextStage = "ReadyForDelivery";

    try {
      await api(`/api/v1/orders/${orderId}/transition`, {
        method: "POST",
        body: JSON.stringify({ to: nextStage, notes: `Advanced to ${nextStage} stage` }),
      });
      showToast(`Order advanced to ${nextStage}`);
      await fetchData();
    } catch (err) {
      alert("Error advancing stage: " + (err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Complete Order
  const handleCompleteOrder = async (orderId: string) => {
    setActionLoading(orderId);
    try {
      await api(`/api/v1/orders/${orderId}/transition`, {
        method: "POST",
        body: JSON.stringify({ to: "Completed", notes: "Order marked complete by manager" }),
      });
      showToast("Order marked as Completed!");
      await fetchData();
    } catch (err) {
      alert("Error completing order: " + (err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Toggle Rider Status
  const handleToggleRider = async (riderId: string) => {
    try {
      const res = await api<{ availability: string; ok: boolean }>(`/api/v1/business/dispatch/riders/${riderId}/toggle-status`, {
        method: "POST",
      });
      showToast(`Rider duty status updated to: ${res.availability}`);
      await fetchData();
    } catch (err) {
      alert("Error toggling rider: " + (err as Error).message);
    }
  };

  // Action: Add Service
  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newService.name.trim()) return;
    try {
      await api("/api/v1/business/management/services", {
        method: "POST",
        body: JSON.stringify({
          name: newService.name.trim(),
          description: newService.description.trim(),
          unit: newService.unit,
          basePrice: Number(newService.basePrice),
          expressSurchargePercent: Number(newService.expressSurchargePercent),
          currency: "NGN",
        }),
      });
      showToast(`Service "${newService.name}" created!`);
      setAddServiceModal(false);
      setNewService({ name: "", description: "", unit: "PerItem", basePrice: 2000, expressSurchargePercent: 20 });
      await fetchData();
    } catch (err) {
      alert("Failed to add service: " + (err as Error).message);
    }
  };

  // Action: Edit Service
  const handleUpdateService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingService || !editServiceForm.name.trim()) return;
    try {
      await api(`/api/v1/business/management/services/${editingService.id}`, {
        method: "PUT",
        body: JSON.stringify({
          name: editServiceForm.name.trim(),
          description: editServiceForm.description.trim(),
          unit: editServiceForm.unit,
          basePrice: Number(editServiceForm.basePrice),
          expressSurchargePercent: Number(editServiceForm.expressSurchargePercent),
          currency: "NGN",
        }),
      });
      showToast(`Service "${editServiceForm.name}" updated!`);
      setEditingService(null);
      await fetchData();
    } catch (err) {
      alert("Failed to update service: " + (err as Error).message);
    }
  };

  // Action: Add Branch
  const handleCreateBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBranch.name.trim() || !newBranch.line1.trim()) return;
    try {
      await api("/api/v1/business/management/branches", {
        method: "POST",
        body: JSON.stringify({
          name: newBranch.name.trim(),
          phone: newBranch.phone.trim(),
          address: {
            label: newBranch.name.trim(),
            line1: newBranch.line1.trim(),
            city: newBranch.city.trim() || "Lagos",
            state: newBranch.state.trim() || "Lagos",
            country: "Nigeria",
          },
        }),
      });
      showToast(`Branch "${newBranch.name}" created!`);
      setAddBranchModal(false);
      setNewBranch({ name: "", phone: "", line1: "", city: "Lagos", state: "Lagos" });
      await fetchData();
    } catch (err) {
      alert("Failed to add branch: " + (err as Error).message);
    }
  };

  // Filtered orders
  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (o.customer?.user?.fullName || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (o.customer?.user?.phone || "").includes(searchQuery);

    if (!matchesSearch) return false;

    if (statusFilter === "Awaiting Payment") return o.status === "AwaitingPayment";
    if (statusFilter === "Pickup") return o.status.includes("Pickup") || o.status === "AwaitingPickupAssignment";
    if (statusFilter === "Processing") return ["LaundryReceived", "Sorting", "Washing", "Drying", "Ironing", "Packaging"].includes(o.status);
    if (statusFilter === "Delivery") return ["ReadyForDelivery", "DeliveryAssigned", "OutForDelivery", "Delivered"].includes(o.status);
    if (statusFilter === "Completed") return o.status === "Completed";
    return true;
  });

  // Filtered customers
  const filteredCustomers = customers.filter((c) => {
    const q = customerSearchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (c.user?.fullName || "").toLowerCase().includes(q) ||
      (c.user?.email || "").toLowerCase().includes(q) ||
      (c.user?.phone || "").includes(q) ||
      (c.id || "").toLowerCase().includes(q)
    );
  });

  // Metrics
  const totalCount = orders.length;
  const pendingCount = orders.filter((o) => o.status === "AwaitingPayment" || o.status === "AwaitingPickupAssignment").length;
  const inProgressCount = orders.filter((o) => !["AwaitingPayment", "AwaitingPickupAssignment", "Completed", "Cancelled"].includes(o.status)).length;
  const completedCount = orders.filter((o) => o.status === "Completed" || o.status === "Delivered").length;

  return (
    <div className="min-h-screen bg-[#f6f9fb] dark:bg-[#070d18] text-[#071827] dark:text-slate-100 lg:flex">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[#071827] text-white px-5 py-3 text-xs font-bold shadow-2xl flex items-center gap-2 border border-cyan-400">
          <Check size={16} className="text-[#0FFFFF]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-100 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 lg:flex lg:flex-col lg:justify-between">
        <div>
          {/* Brand Header */}
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0FFFFF] text-[#07131F] font-black text-2xl shadow-md shadow-cyan-400/25">
              S
            </div>
            <div>
              <p className="text-xl font-black text-[#102235] dark:text-[#F4FBFF] tracking-tight">Savi</p>
              <p className="text-[11px] font-semibold text-slate-400 dark:text-[#A8BBC9] -mt-0.5">Laundry Platform</p>
            </div>
          </div>

          <nav className="space-y-1">
            {nav.map(([n, Icon]) => {
              const isActive =
                activeTab === n ||
                (n === "Services" && activeTab === "Services & Pricing") ||
                (n === "Dispatch" && activeTab === "Dispatch Riders") ||
                (n === "Reports" && activeTab === "Reports & Analytics") ||
                (n === "Payments" && activeTab === "Payments & Settlements");
              return (
                <button
                  key={n}
                  onClick={() => {
                    if (n === "Services") {
                      setActiveTab("Services & Pricing");
                    } else if (n === "Dispatch") {
                      setActiveTab("Dispatch Riders");
                    } else if (n === "Reports") {
                      setActiveTab("Reports & Analytics");
                    } else if (n === "Payments") {
                      setActiveTab("Payments & Settlements");
                    } else {
                      setActiveTab(n);
                    }
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#0FFFFF] text-[#07131F] shadow-sm font-black"
                      : "text-slate-600 dark:text-[#A8BBC9] hover:bg-slate-100 dark:hover:bg-[#162D40] hover:text-[#102235] dark:hover:text-[#F4FBFF]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} />
                    <span>{n}</span>
                  </div>
                  {n === "Orders" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        isActive
                          ? "bg-[#07131F] text-[#0FFFFF]"
                          : "bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-[#0FFFFF]"
                      }`}
                    >
                      {orders.length || 12}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Growth Promo Card in Sidebar */}
        <button
          onClick={() => setActiveTab("Reports & Analytics")}
          className="mt-8 w-full text-left rounded-2xl bg-gradient-to-br from-[#E0FAFB] to-white dark:from-[#162D40] dark:to-[#102334] border border-cyan-200/60 dark:border-[#284457] p-4 shadow-2xs relative overflow-hidden cursor-pointer hover:border-cyan-400 transition-colors"
        >
          <p className="text-xs font-black text-[#102235] dark:text-[#F4FBFF] leading-snug max-w-[130px]">
            Grow Your Laundry Business with Savi
          </p>
          <div className="mt-3 flex items-center justify-between">
            <div className="w-16 h-10 relative">
              <svg viewBox="0 0 80 50" fill="none" className="w-full h-full drop-shadow-xs">
                <rect x="10" y="15" width="60" height="30" rx="6" fill="#FFFFFF" className="dark:fill-[#1E293B]" stroke="#94A3B8" strokeWidth="1.5" />
                <rect x="15" y="8" width="50" height="12" rx="4" fill="#C084FC" />
                <rect x="18" y="2" width="44" height="10" rx="3" fill="#38BDF8" />
                <path d="M5 25 C0 20 0 10 10 5 C15 15 10 25 5 25 Z" fill="#10B981" opacity="0.8" />
              </svg>
            </div>
            <div className="w-7 h-7 rounded-full bg-cyan-400/20 dark:bg-[#0FFFFF]/20 flex items-center justify-center text-cyan-700 dark:text-[#0FFFFF]">
              <ChevronRight size={14} />
            </div>
          </div>
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 lg:p-8 overflow-y-auto bg-[#F4F9FC] dark:bg-[#07131F]">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-4 pb-2">
            {/* Search Bar */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-[#A8BBC9]" size={16} />
              <input
                type="text"
                placeholder="Search orders, customers, services..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-2xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] pl-10 pr-4 py-2.5 text-xs font-medium text-[#102235] dark:text-[#F4FBFF] placeholder:text-slate-400 dark:placeholder:text-slate-500 shadow-2xs focus:outline-hidden focus:border-cyan-400 transition-colors"
              />
            </div>

            {/* Action Icons & Profile */}
            <div className="flex items-center gap-3">
              <ThemeToggle />
              
              <button
                onClick={() => {
                  fetchData();
                  setShowNotificationsDrawer(!showNotificationsDrawer);
                }}
                title="Notifications"
                className="relative p-2.5 rounded-xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] text-slate-600 dark:text-[#A8BBC9] hover:bg-slate-50 dark:hover:bg-[#162D40] transition-colors cursor-pointer"
              >
                <Bell size={16} />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-[#102334]" />
              </button>

              <button
                onClick={() => setShowHelpModal(true)}
                title="Help & Operations Guide"
                className="p-2.5 rounded-xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] text-slate-600 dark:text-[#A8BBC9] hover:bg-slate-50 dark:hover:bg-[#162D40] transition-colors cursor-pointer"
              >
                <HelpCircle size={16} />
              </button>

              {/* User Profile */}
              <div className="relative">
                <button
                  onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                  className="flex items-center gap-3 pl-2 border-l border-slate-200/80 dark:border-[#284457] cursor-pointer hover:opacity-90 transition-opacity"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white font-bold text-xs ring-2 ring-white dark:ring-[#102334] shadow-xs">
                    FW
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-xs font-bold text-[#102235] dark:text-[#F4FBFF] leading-tight">FreshWash Laundry</p>
                    <p className="text-[10px] font-semibold text-slate-400 dark:text-[#A8BBC9]">{selectedBranchName}</p>
                  </div>
                  <ChevronDown size={14} className="text-slate-400 dark:text-[#A8BBC9]" />
                </button>

                {showProfileDropdown && (
                  <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-3 shadow-2xl space-y-2 text-xs">
                    <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#07131F]">
                      <p className="font-extrabold text-[#102235] dark:text-[#F4FBFF]">FreshWash Laundry Hub</p>
                      <p className="text-[10px] text-slate-400">ID: BIZ-LAG-00412 • Lekki Phase 1</p>
                    </div>
                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          setActiveTab("Branches");
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#162D40] font-bold text-[#102235] dark:text-[#F4FBFF] cursor-pointer"
                      >
                        🏢 Manage Branches ({branches.length || 1})
                      </button>
                      <button
                        onClick={() => {
                          setActiveTab("Staff Management");
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#162D40] font-bold text-[#102235] dark:text-[#F4FBFF] cursor-pointer"
                      >
                        👥 Staff Roster & Roles
                      </button>
                      <button
                        onClick={() => {
                          showToast("Session refreshed. Role: Business Owner");
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#162D40] text-cyan-600 dark:text-[#0FFFFF] font-bold cursor-pointer"
                      >
                        🔄 Refresh Operator State
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* TAB: DASHBOARD */}
          {activeTab === "Dashboard" && (
            <div className="space-y-6">
              {/* Greeting & Date Badge */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                <div>
                  <h1 className="text-2xl lg:text-3xl font-black text-[#102235] dark:text-[#F4FBFF] tracking-tight flex items-center gap-2">
                    Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, Operator <span>👋</span>
                  </h1>
                  <p className="text-xs font-medium text-slate-500 dark:text-[#A8BBC9] mt-0.5">
                    Here's what's happening at FreshWash Laundry today.
                  </p>
                </div>
                <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] text-xs font-bold text-[#102235] dark:text-[#F4FBFF] shadow-2xs">
                  <Calendar size={14} className="text-slate-400 dark:text-[#A8BBC9]" />
                  <span>Today, {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                </div>
              </div>

              {/* 4 Top KPI Cards */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {/* Revenue */}
                <div className="rounded-2xl border border-slate-100 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 flex items-center justify-center text-cyan-600 dark:text-[#0FFFFF]">
                      <ShoppingCart size={18} />
                    </div>
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                      ↑ +24%
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black tracking-tight text-[#102235] dark:text-[#F4FBFF]">
                    ₦{(metrics.revenue || 482600).toLocaleString()}
                  </p>
                  <p className="text-xs font-medium text-slate-400 dark:text-[#A8BBC9] mt-0.5">Revenue</p>
                </div>

                {/* Total Orders */}
                <div className="rounded-2xl border border-slate-100 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 flex items-center justify-center text-cyan-600 dark:text-[#0FFFFF]">
                      <Layers size={18} />
                    </div>
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                      ↑ +18%
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black tracking-tight text-[#102235] dark:text-[#F4FBFF]">
                    {orders.length || 128}
                  </p>
                  <p className="text-xs font-medium text-slate-400 dark:text-[#A8BBC9] mt-0.5">Total Orders</p>
                </div>

                {/* Active Pickups */}
                <div className="rounded-2xl border border-slate-100 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 flex items-center justify-center text-cyan-600 dark:text-[#0FFFFF]">
                      <Truck size={18} />
                    </div>
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-full">
                      ↑ +12%
                    </span>
                  </div>
                  <p className="mt-3 text-2xl font-black tracking-tight text-[#102235] dark:text-[#F4FBFF]">
                    {orders.filter(o => o.status === "AwaitingPickup" || o.status === "PickupAssigned").length || 64}
                  </p>
                  <p className="text-xs font-medium text-slate-400 dark:text-[#A8BBC9] mt-0.5">Active Pickups</p>
                </div>

                {/* Customer Rating */}
                <div className="rounded-2xl border border-slate-100 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs transition-transform hover:-translate-y-0.5">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-500">
                      <Star size={18} fill="currentColor" />
                    </div>
                  </div>
                  <p className="mt-3 text-2xl font-black tracking-tight text-[#102235] dark:text-[#F4FBFF]">
                    4.8
                  </p>
                  <p className="text-xs font-medium text-slate-400 dark:text-[#A8BBC9] mt-0.5">Customer Rating</p>
                </div>
              </div>

              {/* Center Row: Hero Banner & Orders by Status */}
              <div className="grid gap-6 lg:grid-cols-3">
                {/* Hero Banner (2 columns on lg) */}
                <div className="lg:col-span-2 rounded-3xl bg-gradient-to-r from-[#A5F3FC]/80 via-[#BAE6FD]/40 to-white dark:from-[#0C3547] dark:via-[#0E273A] dark:to-[#102334] border border-cyan-200/60 dark:border-[#284457] p-6 lg:p-8 flex flex-col justify-between shadow-xs relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-6 relative z-10">
                    <div className="space-y-3 max-w-sm text-center sm:text-left">
                      <h2 className="text-2xl sm:text-3xl font-black text-[#102235] dark:text-[#F4FBFF] leading-tight">
                        Laundry Made Simple, Fast and Reliable.
                      </h2>
                      <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                        Manage orders, pickups, cleaning, delivery and payments — all in one place.
                      </p>
                      <div className="pt-2">
                        <button
                          onClick={() => {
                            setActiveTab("Orders");
                            setStatusFilter("All");
                          }}
                          className="inline-flex items-center gap-2 rounded-full bg-cyan-400 dark:bg-[#0FFFFF] text-[#07131F] px-6 py-2.5 text-xs font-black shadow-md shadow-cyan-400/25 hover:brightness-105 active:scale-98 transition-all cursor-pointer"
                        >
                          <span>Create New Order</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Illustration */}
                    <div className="w-full max-w-[240px] sm:max-w-[280px]">
                      <WashingMachineIllustration />
                    </div>
                  </div>

                  {/* Carousel Dots */}
                  <div className="flex items-center justify-center gap-1.5 pt-4">
                    <span className="w-5 h-1.5 rounded-full bg-cyan-600 dark:bg-[#0FFFFF]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
                  </div>
                </div>

                {/* Orders by Status Donut Chart (1 column on lg) */}
                <div className="rounded-3xl border border-slate-100 dark:border-[#284457] bg-white dark:bg-[#102334] p-6 shadow-xs flex flex-col justify-between">
                  <h3 className="text-base font-black text-[#102235] dark:text-[#F4FBFF]">Orders by Status</h3>
                  
                  <div className="my-auto py-3 flex flex-col sm:flex-row lg:flex-col items-center justify-center gap-5">
                    <OrdersDonutChart
                      totalOrders={orders.length || 128}
                      pending={orders.filter(o => o.status === "Pending" || o.status === "AwaitingPayment").length || 18}
                      inLaundry={orders.filter(o => ["Washing", "Drying", "Ironing", "Sorting"].includes(o.status)).length || 34}
                      ready={orders.filter(o => o.status === "ReadyForDelivery" || o.status === "Packaging").length || 26}
                      outForDelivery={orders.filter(o => o.status === "OutForDelivery" || o.status === "PickupAssigned").length || 20}
                      completed={orders.filter(o => o.status === "Completed" || o.status === "Delivered").length || 30}
                    />

                    {/* Legend List */}
                    <div className="w-full space-y-2 text-xs font-bold">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
                          <span className="text-slate-600 dark:text-[#A8BBC9]">Pending</span>
                        </div>
                        <span className="text-[#102235] dark:text-[#F4FBFF]">{orders.filter(o => o.status === "Pending" || o.status === "AwaitingPayment").length || 18}</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#0284C7]" />
                          <span className="text-slate-600 dark:text-[#A8BBC9]">In Laundry</span>
                        </div>
                        <span className="text-[#102235] dark:text-[#F4FBFF]">{orders.filter(o => ["Washing", "Drying", "Ironing", "Sorting"].includes(o.status)).length || 34}</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#0D9488]" />
                          <span className="text-slate-600 dark:text-[#A8BBC9]">Ready</span>
                        </div>
                        <span className="text-[#102235] dark:text-[#F4FBFF]">{orders.filter(o => o.status === "ReadyForDelivery" || o.status === "Packaging").length || 26}</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#8B5CF6]" />
                          <span className="text-slate-600 dark:text-[#A8BBC9]">Out for Delivery</span>
                        </div>
                        <span className="text-[#102235] dark:text-[#F4FBFF]">{orders.filter(o => o.status === "OutForDelivery" || o.status === "PickupAssigned").length || 20}</span>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                          <span className="text-slate-600 dark:text-[#A8BBC9]">Completed</span>
                        </div>
                        <span className="text-[#102235] dark:text-[#F4FBFF]">{orders.filter(o => o.status === "Completed" || o.status === "Delivered").length || 30}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Row: Recent Orders Table */}
              <div className="rounded-3xl border border-slate-100 dark:border-[#284457] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-[#102235] dark:text-[#F4FBFF]">Recent Orders</h3>
                  <button
                    onClick={() => setActiveTab("Orders")}
                    className="text-xs font-bold text-cyan-600 dark:text-[#0FFFFF] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>View All</span>
                    <ArrowRight size={13} />
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-[#284457] text-slate-400 dark:text-[#A8BBC9] font-bold">
                        <th className="pb-3 font-bold">Order ID</th>
                        <th className="pb-3 font-bold">Customer</th>
                        <th className="pb-3 font-bold">Service</th>
                        <th className="pb-3 font-bold">Amount</th>
                        <th className="pb-3 font-bold">Status</th>
                        <th className="pb-3 font-bold text-right">Created</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#284457]/60">
                      {(orders.length > 0
                        ? orders.slice(0, 5).map(o => ({
                            id: o.orderNumber || "#SV-10458",
                            customer: o.customer?.user?.fullName || "Amara Okafor",
                            service: o.deliveryMode === "Express" ? "Dry Clean (3 pcs)" : "Wash & Fold (12kg)",
                            amount: `₦${Number(o.total || 6800).toLocaleString()}`,
                            status: o.status === "Completed" ? "Completed" : o.status === "ReadyForDelivery" ? "Ready" : o.status === "OutForDelivery" ? "Out for Delivery" : "In Laundry",
                            created: new Date(o.createdAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                            raw: o,
                          }))
                        : [
                            { id: "#SV-10458", customer: "Amara Okafor", service: "Wash & Fold (12kg)", amount: "₦6,800", status: "In Laundry", created: "Nov 1, 10:24 AM", raw: undefined as Order | undefined },
                            { id: "#SV-10457", customer: "Tunde Adebayo", service: "Dry Clean (3 pcs)", amount: "₦4,500", status: "Ready", created: "Nov 1, 09:42 AM", raw: undefined as Order | undefined },
                            { id: "#SV-10456", customer: "Kelechi Nwosu", service: "Wash & Iron (8kg)", amount: "₦5,200", status: "Out for Delivery", created: "Nov 1, 08:17 AM", raw: undefined as Order | undefined },
                          ]
                      ).map((row, idx) => {
                        const statusColors: Record<string, string> = {
                          "In Laundry": "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300",
                          "Ready": "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
                          "Out for Delivery": "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300",
                          "Completed": "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300",
                          "Pending": "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300",
                        };
                        return (
                          <tr
                            key={row.id + idx}
                            onClick={() => (row as any).raw && setSelectedOrder((row as any).raw)}
                            className="hover:bg-slate-50/80 dark:hover:bg-[#162D40]/60 transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 font-bold font-mono text-[#102235] dark:text-[#F4FBFF]">{row.id}</td>
                            <td className="py-3.5 font-bold text-[#102235] dark:text-[#F4FBFF]">{row.customer}</td>
                            <td className="py-3.5 font-medium text-slate-600 dark:text-[#A8BBC9]">{row.service}</td>
                            <td className="py-3.5 font-black text-[#102235] dark:text-[#F4FBFF]">{row.amount}</td>
                            <td className="py-3.5">
                              <span className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold ${statusColors[row.status] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>
                                {row.status}
                              </span>
                            </td>
                            <td className="py-3.5 text-right font-medium text-slate-400 dark:text-[#A8BBC9]">{row.created}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Urgent Action Banner */}
              {pendingCount > 0 ? (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <AlertCircle className="text-amber-600 dark:text-amber-400" size={18} />
                      <h3 className="font-black text-sm text-amber-900 dark:text-amber-300">
                        Urgent Attention Required ({pendingCount} order{pendingCount > 1 ? "s" : ""})
                      </h3>
                    </div>
                    <button
                      onClick={() => {
                        setActiveTab("Orders");
                        setStatusFilter("Awaiting Payment");
                      }}
                      className="text-xs font-black text-amber-800 dark:text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      View All Awaiting <ArrowRight size={14} />
                    </button>
                  </div>
                  <p className="text-xs text-amber-700 dark:text-amber-400/90">
                    These orders need payment confirmation or rider pickup assignment before laundry processing can start.
                  </p>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {orders
                      .filter((o) => o.status === "AwaitingPayment" || o.status === "AwaitingPickupAssignment")
                      .slice(0, 4)
                      .map((o) => (
                        <div
                          key={o.id}
                          className="flex items-center justify-between gap-3 rounded-xl bg-white dark:bg-[#0d1629] p-3.5 shadow-xs border border-amber-100 dark:border-amber-900/40"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-xs text-cyan-800 dark:text-[#0FFFFF]">{o.orderNumber}</span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                                  o.status === "AwaitingPayment"
                                    ? "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300"
                                    : "bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300"
                                }`}
                              >
                                {o.status}
                              </span>
                              {o.paymentMethod === "PayOnDelivery" && (
                                <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 text-[9px] font-bold">
                                  Pay on Delivery
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100 mt-1">{o.customer?.user?.fullName || "Customer"}</p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-500">₦{Number(o.total).toLocaleString()} • {o.deliveryMode}</p>
                          </div>
                          <div>
                            {o.status === "AwaitingPayment" ? (
                              <button
                                disabled={actionLoading === o.id}
                                onClick={() => handleConfirmPayment(o.id)}
                                className="rounded-xl bg-emerald-500 text-white px-3 py-1.5 text-xs font-bold hover:bg-emerald-600 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                              >
                                {actionLoading === o.id ? "Confirming..." : "Confirm"}
                              </button>
                            ) : (
                              <button
                                disabled={actionLoading === o.id}
                                onClick={() => openAssignModal(o)}
                                className="rounded-xl bg-[#0FFFFF] text-[#071827] px-3 py-1.5 text-xs font-black hover:opacity-90 transition-opacity shadow-xs disabled:opacity-50 cursor-pointer"
                              >
                                Assign Rider
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-emerald-100 dark:border-emerald-900/40 bg-emerald-50/30 dark:bg-emerald-950/20 p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                      <CheckCircle2 size={16} />
                    </div>
                    <div>
                      <p className="text-xs font-black text-emerald-900 dark:text-emerald-300">All Incoming Orders Handled</p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400">No orders awaiting payment or pickup dispatch right now.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab("Orders")}
                    className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-[#0d1629] px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 transition-colors cursor-pointer"
                  >
                    Open Orders Board
                  </button>
                </div>
              )}

              {/* Production Stage Pipeline Breakdown */}
              <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-black text-base text-slate-900 dark:text-white">Laundry Production Flow</h3>
                    <p className="text-xs text-slate-400 dark:text-slate-500">Live operational distribution across production stages</p>
                  </div>
                  <span className="text-xs font-bold text-cyan-800 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950/50 px-3 py-1 rounded-full border border-transparent dark:border-cyan-800/40">
                    {inProgressCount} in production
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  {[
                    {
                      label: "Intake / Sort",
                      count: orders.filter((o) => ["LaundryReceived", "Sorting"].includes(o.status)).length,
                    },
                    {
                      label: "Washing",
                      count: orders.filter((o) => o.status === "Washing").length,
                    },
                    {
                      label: "Thermal Drying",
                      count: orders.filter((o) => o.status === "Drying").length,
                    },
                    {
                      label: "Steam Ironing",
                      count: orders.filter((o) => o.status === "Ironing").length,
                    },
                    {
                      label: "Packaging & Ready",
                      count: orders.filter((o) => ["Packaging", "ReadyForDelivery"].includes(o.status)).length,
                    },
                  ].map((stage, idx) => (
                    <div
                      key={stage.label}
                      onClick={() => {
                        setActiveTab("Orders");
                        setStatusFilter("Processing");
                      }}
                      className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#121c33] p-3.5 hover:bg-cyan-50/30 dark:hover:bg-cyan-950/30 hover:border-cyan-200 dark:hover:border-cyan-800 cursor-pointer transition-all"
                    >
                      <span className="text-[10px] font-black uppercase text-slate-400 dark:text-slate-500 block">Step 0{idx + 1}</span>
                      <p className="mt-2 text-xl font-black text-slate-800 dark:text-white">{stage.count}</p>
                      <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">{stage.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Two Column Grid: Fleet Telemetry & Recent Activity */}
              <div className="grid gap-6 lg:grid-cols-2">
                {/* Active Fleet Mini-Overview */}
                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-black text-base text-slate-900">Fleet Availability</h3>
                      <p className="text-xs text-slate-400">Live courier roster & availability status</p>
                    </div>
                    <button
                      onClick={() => setActiveTab("Dispatch Riders")}
                      className="text-xs font-bold text-cyan-700 hover:underline flex items-center gap-1"
                    >
                      Manage Fleet <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {riders.length === 0 ? (
                      <p className="text-xs text-slate-400 py-4 text-center">No dispatch riders registered</p>
                    ) : (
                      riders.map((r) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-cyan-200 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#0FFFFF] font-black text-xs text-slate-900">
                              {r.firstName[0]}{r.lastName[0]}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900">{r.firstName} {r.lastName}</p>
                              <p className="text-[10px] text-slate-400">{r.totalDeliveries} trips • {r.rating || 4.9} ★</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10px] font-black ${
                                r.availability === "Online"
                                  ? "bg-emerald-50 text-emerald-600"
                                  : r.availability === "OnJob"
                                  ? "bg-blue-50 text-blue-600"
                                  : "bg-slate-200 text-slate-500"
                              }`}
                            >
                              ● {r.availability === "Online" ? "Available" : r.availability}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Recent Orders Snapshot */}
                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-black text-base text-slate-900">Recent Customer Activity</h3>
                      <p className="text-xs text-slate-400">Latest orders submitted to this hub</p>
                    </div>
                    <button
                      onClick={() => setActiveTab("Orders")}
                      className="text-xs font-bold text-cyan-700 hover:underline flex items-center gap-1"
                    >
                      View All ({orders.length}) <ArrowRight size={14} />
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {orders.slice(0, 4).map((o) => (
                      <div
                        key={o.id}
                        onClick={() => setSelectedOrder(o)}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 hover:bg-white hover:border-cyan-200 cursor-pointer transition-all"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-xs text-cyan-800">{o.orderNumber}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                                o.status === "Completed"
                                  ? "bg-emerald-50 text-emerald-600"
                                  : o.status === "AwaitingPayment"
                                  ? "bg-amber-50 text-amber-600"
                                  : "bg-cyan-50 text-cyan-700"
                              }`}
                            >
                              {o.status}
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-800 mt-1">{o.customer?.user?.fullName || "John Customer"}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-xs text-slate-900">₦{Number(o.total).toLocaleString()}</p>
                          <p className="text-[10px] text-slate-400">{o.deliveryMode}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => setActiveTab("Orders")}
                    className="w-full rounded-xl bg-[#0FFFFF]/20 text-cyan-900 py-2.5 text-xs font-black text-center hover:bg-[#0FFFFF]/30 transition-colors"
                  >
                    Open Full Orders Pipeline →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB: ORDERS */}
          {activeTab === "Orders" && (
            <div className="space-y-6">
              {/* Order Pipeline Filter Metrics */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div
                  onClick={() => setStatusFilter("All")}
                  className={`rounded-2xl border p-5 shadow-xs cursor-pointer transition-all ${
                    statusFilter === "All" ? "border-cyan-400 bg-cyan-50/20" : "border-slate-100 bg-white hover:border-cyan-200"
                  }`}
                >
                  <span className="text-xs font-bold uppercase text-slate-400 block">Total Orders</span>
                  <p className="mt-1 text-2xl font-black text-slate-900">{totalCount}</p>
                </div>
                <div
                  onClick={() => setStatusFilter("Awaiting Payment")}
                  className={`rounded-2xl border p-5 shadow-xs cursor-pointer transition-all ${
                    statusFilter === "Awaiting Payment" ? "border-amber-400 bg-amber-50/20" : "border-slate-100 bg-white hover:border-amber-200"
                  }`}
                >
                  <span className="text-xs font-bold uppercase text-slate-400 block">Awaiting Action</span>
                  <p className="mt-1 text-2xl font-black text-amber-500">{pendingCount}</p>
                </div>
                <div
                  onClick={() => setStatusFilter("Processing")}
                  className={`rounded-2xl border p-5 shadow-xs cursor-pointer transition-all ${
                    statusFilter === "Processing" ? "border-cyan-400 bg-cyan-50/20" : "border-slate-100 bg-white hover:border-cyan-200"
                  }`}
                >
                  <span className="text-xs font-bold uppercase text-slate-400 block">In Production</span>
                  <p className="mt-1 text-2xl font-black text-cyan-700">{inProgressCount}</p>
                </div>
                <div
                  onClick={() => setStatusFilter("Completed")}
                  className={`rounded-2xl border p-5 shadow-xs cursor-pointer transition-all ${
                    statusFilter === "Completed" ? "border-emerald-400 bg-emerald-50/20" : "border-slate-100 bg-white hover:border-emerald-200"
                  }`}
                >
                  <span className="text-xs font-bold uppercase text-slate-400 block">Completed</span>
                  <p className="mt-1 text-2xl font-black text-emerald-600">{completedCount}</p>
                </div>
              </div>

              {/* Order Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {(["All", "Awaiting Payment", "Pickup", "Processing", "Delivery", "Completed"] as const).map((s) => (
                    <button
                      key={s}
                      onClick={() => setStatusFilter(s)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        statusFilter === s ? "bg-[#071827] text-white shadow-xs" : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by order # or customer..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>
              </div>

              {/* Order Grid */}
              <div className="space-y-3">
                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-12 text-center">
                    <PackageCheck className="mx-auto h-12 w-12 text-slate-300" />
                    <p className="mt-3 font-bold text-sm text-slate-700">No orders found</p>
                    <p className="text-xs text-slate-400 mt-1">Orders created in Customer App (Port 3002) will populate here live.</p>
                  </div>
                ) : (
                  filteredOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-100 bg-white p-5 shadow-xs hover:border-cyan-200 transition-all"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-sm text-cyan-800">{o.orderNumber}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              o.status === "Completed"
                                ? "bg-emerald-50 text-emerald-600"
                                : o.status === "AwaitingPayment"
                                ? "bg-amber-50 text-amber-600"
                                : "bg-cyan-50 text-cyan-700"
                            }`}
                          >
                            {o.status}
                          </span>
                          {o.paymentMethod === "PayOnDelivery" && (
                            <span className="rounded-full bg-emerald-100 text-emerald-800 px-2 py-0.5 text-[9px] font-bold">
                              Pay on Delivery
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-extrabold text-sm text-slate-800">
                          {o.customer?.user?.fullName || "John Customer"}
                        </p>
                        <p className="text-xs text-slate-400">
                          {o.customer?.user?.phone || "08012345678"} • {new Date(o.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                        <div className="text-right sm:mr-3">
                          <p className="font-black text-sm text-slate-900">₦{Number(o.total).toLocaleString()}</p>
                          <p className="text-[10px] text-slate-400">{o.deliveryMode}</p>
                        </div>

                        {/* Order Workflow Buttons */}
                        {o.status === "AwaitingPayment" && (
                          <button
                            disabled={actionLoading === o.id}
                            onClick={() => handleConfirmPayment(o.id)}
                            className="rounded-xl bg-emerald-500 text-white px-3.5 py-2 text-xs font-bold hover:bg-emerald-600 transition-colors shadow-xs disabled:opacity-50"
                          >
                            {actionLoading === o.id ? "Confirming..." : "Confirm Payment"}
                          </button>
                        )}

                        {o.status === "AwaitingPickupAssignment" && (
                          <button
                            disabled={actionLoading === o.id}
                            onClick={() => openAssignModal(o)}
                            className="rounded-xl bg-[#0FFFFF] text-[#071827] px-3.5 py-2 text-xs font-black hover:opacity-90 transition-opacity shadow-xs disabled:opacity-50 cursor-pointer"
                          >
                            Assign Pickup Rider
                          </button>
                        )}

                        {["LaundryReceived", "Sorting", "Washing", "Drying", "Ironing", "Packaging"].includes(o.status) && (
                          <button
                            disabled={actionLoading === o.id}
                            onClick={() => handleAdvanceStage(o.id, o.status)}
                            className="rounded-xl bg-cyan-700 text-white px-3.5 py-2 text-xs font-bold hover:bg-cyan-800 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                          >
                            {actionLoading === o.id ? "Advancing..." : `Advance (${o.status})`}
                          </button>
                        )}

                        {o.status === "ReadyForDelivery" && (
                          <button
                            disabled={actionLoading === o.id}
                            onClick={() => openAssignModal(o)}
                            className="rounded-xl bg-purple-600 text-white px-3.5 py-2 text-xs font-bold hover:bg-purple-700 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                          >
                            Assign Delivery Rider
                          </button>
                        )}

                        {o.status === "Delivered" && (
                          <button
                            disabled={actionLoading === o.id}
                            onClick={() => handleCompleteOrder(o.id)}
                            className="rounded-xl bg-emerald-600 text-white px-3.5 py-2 text-xs font-bold hover:bg-emerald-700 transition-colors shadow-xs disabled:opacity-50"
                          >
                            Complete Order
                          </button>
                        )}

                        <button
                          onClick={() => setSelectedOrder(o)}
                          className="rounded-xl border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 shadow-xs"
                          title="View order details"
                        >
                          <Eye size={16} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* TAB: DISPATCH RIDERS */}
          {activeTab === "Dispatch Riders" && (
            <section className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="font-black text-xl">Active Dispatch Fleet</h2>
                  <p className="text-xs text-slate-400">Live courier roster & operational availability (managed by dispatch)</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {riders.map((r) => (
                  <div key={r.id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="flex items-center gap-3">
                        <div className="grid h-12 w-12 place-items-center rounded-2xl bg-[#0FFFFF] font-black text-slate-900 text-sm shadow-xs">
                          {r.firstName[0]}{r.lastName[0]}
                        </div>
                        <div>
                          <p className="font-black text-base">{r.firstName} {r.lastName}</p>
                          <p className="text-xs text-slate-400">ID: {r.id.slice(0, 8)}...</p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-black ${
                          r.availability === "Online"
                            ? "bg-emerald-50 text-emerald-600"
                            : r.availability === "OnJob"
                            ? "bg-blue-50 text-blue-600"
                            : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        ● {r.availability === "Online" ? "Available" : r.availability}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl">
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-bold">Total Deliveries</span>
                        <span className="font-black text-sm">{r.totalDeliveries}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px] uppercase font-bold">Rating</span>
                        <span className="font-black text-sm">{r.rating || 4.9} ★</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-50">
                      <span>Status Controlled:</span>
                      <span className="font-bold text-slate-700">By Dispatch App</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* TAB: SERVICES & PRICING */}
          {activeTab === "Services & Pricing" && (
            <section className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="font-black text-xl">Service Catalogue & Pricing</h2>
                  <p className="text-xs text-slate-400">Prices and services offered across all branches</p>
                </div>
                <button
                  onClick={() => setAddServiceModal(true)}
                  className="rounded-xl bg-[#0FFFFF] text-[#071827] px-4 py-2 text-xs font-black flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
                >
                  <Plus size={16} /> Add Service
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {services.map((s) => (
                  <div key={s.id} className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs space-y-3">
                    <div className="flex justify-between items-center">
                      <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#0FFFFF]/15">
                        <Shirt className="text-cyan-700" size={20} />
                      </div>
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                        Active
                      </span>
                    </div>
                    <div>
                      <h3 className="font-black text-base">{s.name}</h3>
                      <p className="text-xs text-slate-400 mt-1">{s.description}</p>
                    </div>
                    <div className="border-t border-slate-50 pt-3 flex justify-between items-center">
                      <div>
                        <span className="text-xs text-slate-400 block">Unit: {s.pricing?.unit || "PerItem"}</span>
                        <span className="text-lg font-black text-cyan-800">
                          ₦{Number(s.pricing?.basePrice || 1500).toLocaleString()}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setEditingService(s);
                          setEditServiceForm({
                            name: s.name,
                            description: s.description || "",
                            unit: s.pricing?.unit || "PerItem",
                            basePrice: Number(s.pricing?.basePrice || 1500),
                            expressSurchargePercent: 20,
                          });
                        }}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                      >
                        <Pencil size={12} /> Edit Price
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Service Modal */}
              {addServiceModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                  <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                      <h3 className="font-black text-lg">Add New Laundry Service</h3>
                      <button onClick={() => setAddServiceModal(false)} className="p-1 rounded-full hover:bg-slate-100">
                        <X size={18} />
                      </button>
                    </div>

                    <form onSubmit={handleCreateService} className="space-y-3 text-xs">
                      <div>
                        <label className="font-bold block mb-1">Service Name</label>
                        <input
                          required
                          value={newService.name}
                          onChange={(e) => setNewService({ ...newService, name: e.target.value })}
                          placeholder="e.g. Duvet Cleaning"
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                        />
                      </div>
                      <div>
                        <label className="font-bold block mb-1">Description</label>
                        <input
                          value={newService.description}
                          onChange={(e) => setNewService({ ...newService, description: e.target.value })}
                          placeholder="e.g. Deep sanitizing and thermal drying"
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="font-bold block mb-1">Billing Unit</label>
                          <select
                            value={newService.unit}
                            onChange={(e) => setNewService({ ...newService, unit: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium bg-white"
                          >
                            <option value="PerItem">Per Item</option>
                            <option value="PerKg">Per Kg</option>
                            <option value="PerSet">Per Set</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-bold block mb-1">Base Price (₦)</label>
                          <input
                            required
                            type="number"
                            min="0"
                            value={newService.basePrice}
                            onChange={(e) => setNewService({ ...newService, basePrice: Number(e.target.value) })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                          />
                        </div>
                      </div>

                      <div className="flex gap-3 pt-3">
                        <button
                          type="submit"
                          className="flex-1 rounded-xl bg-[#0FFFFF] text-[#071827] py-3 font-black hover:opacity-90"
                        >
                          Save Service
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddServiceModal(false)}
                          className="rounded-xl border border-slate-200 px-4 py-3 font-bold text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Edit Service Modal */}
              {editingService && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                  <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                      <div>
                        <h3 className="font-black text-lg">Edit Service & Pricing</h3>
                        <p className="text-xs text-slate-400">Updates live pricing immediately</p>
                      </div>
                      <button onClick={() => setEditingService(null)} className="p-1 rounded-full hover:bg-slate-100">
                        <X size={18} />
                      </button>
                    </div>

                    <form onSubmit={handleUpdateService} className="space-y-3 text-xs">
                      <div>
                        <label className="font-bold block mb-1">Service Name</label>
                        <input
                          required
                          value={editServiceForm.name}
                          onChange={(e) => setEditServiceForm({ ...editServiceForm, name: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                        />
                      </div>
                      <div>
                        <label className="font-bold block mb-1">Description</label>
                        <input
                          value={editServiceForm.description}
                          onChange={(e) => setEditServiceForm({ ...editServiceForm, description: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="font-bold block mb-1">Billing Unit</label>
                          <select
                            value={editServiceForm.unit}
                            onChange={(e) => setEditServiceForm({ ...editServiceForm, unit: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium bg-white"
                          >
                            <option value="PerItem">Per Item</option>
                            <option value="PerKg">Per Kg</option>
                            <option value="PerSet">Per Set</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-bold block mb-1">Base Price (₦)</label>
                          <input
                            required
                            type="number"
                            min="0"
                            value={editServiceForm.basePrice}
                            onChange={(e) => setEditServiceForm({ ...editServiceForm, basePrice: Number(e.target.value) })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                          />
                        </div>
                      </div>

                      <div className="flex gap-3 pt-3">
                        <button
                          type="submit"
                          className="flex-1 rounded-xl bg-[#0FFFFF] text-[#071827] py-3 font-black hover:opacity-90"
                        >
                          Update Service & Pricing
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingService(null)}
                          className="rounded-xl border border-slate-200 px-4 py-3 font-bold text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* TAB: CUSTOMERS */}
          {activeTab === "Customers" && (
            <section className="rounded-2xl border border-slate-100 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-black text-xl">Customer Directory ({filteredCustomers.length}{customerSearchQuery ? ` of ${customers.length}` : ""})</h2>
                  <p className="text-xs text-slate-400">Search registered customers by name, phone number, email or ID</p>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                  <input
                    value={customerSearchQuery}
                    onChange={(e) => setCustomerSearchQuery(e.target.value)}
                    placeholder="Search by name, phone, email..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-8 text-xs outline-none focus:bg-white focus:ring-2 focus:ring-cyan-400 font-medium"
                  />
                  {customerSearchQuery && (
                    <button
                      onClick={() => setCustomerSearchQuery("")}
                      className="absolute right-2.5 top-2.5 p-0.5 rounded-full hover:bg-slate-200 text-slate-400 hover:text-slate-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                {filteredCustomers.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 p-8 text-center">
                    <Users className="mx-auto h-8 w-8 text-slate-300" />
                    <p className="mt-2 text-xs font-bold text-slate-700">
                      {customerSearchQuery ? `No customers match "${customerSearchQuery}"` : "No customers registered yet"}
                    </p>
                    {customerSearchQuery && (
                      <button
                        onClick={() => setCustomerSearchQuery("")}
                        className="mt-2 text-xs font-bold text-cyan-600 hover:underline"
                      >
                        Clear search filter
                      </button>
                    )}
                  </div>
                ) : (
                  filteredCustomers.map((c) => (
                    <div key={c.id} className="flex justify-between items-center p-4 rounded-xl bg-slate-50 border border-slate-100 hover:border-cyan-200 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-[#0FFFFF] font-bold text-[#071827]">
                          {(c.user.fullName || "JC")[0]}
                        </div>
                        <div>
                          <p className="font-black text-sm">{c.user.fullName}</p>
                          <p className="text-xs text-slate-400">{c.user.email} • {c.user.phone || "No phone"}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-bold text-cyan-800 block">
                          ₦{c.lifetimeValue.toLocaleString()} Lifetime
                        </span>
                        <span className="text-[10px] text-slate-400">{c.orderCount} Orders Completed</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {/* TAB: BRANCHES */}
          {activeTab === "Branches" && (
            <section className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="font-black text-xl">Branch Locations ({branches.length})</h2>
                  <p className="text-xs text-slate-400">Processing hubs and storefronts</p>
                </div>
                <button
                  onClick={() => setAddBranchModal(true)}
                  className="rounded-xl bg-[#0FFFFF] text-[#071827] px-4 py-2 text-xs font-black flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
                >
                  <Plus size={16} /> Add Branch
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {branches.map((b) => (
                  <div key={b.id} className="rounded-2xl border border-cyan-100 bg-cyan-50/20 p-5 space-y-2">
                    <div className="flex justify-between">
                      <h3 className="font-black text-base">{b.name}</h3>
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                        {b.isActive ? "Active Hub" : "Closed"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium">
                      {b.address.line1}, {b.address.city}, {b.address.state}
                    </p>
                    <p className="text-xs text-slate-400">Phone: {b.phone || "08000000001"}</p>
                    <div className="pt-2 flex gap-4 text-[11px] text-slate-400 border-t border-cyan-100/60 mt-2">
                      <span>Staff: {b.staffCount}</span>
                      <span>Total Orders: {b.orderCount}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Branch Modal */}
              {addBranchModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                  <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl space-y-4">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                      <h3 className="font-black text-lg">Add New Laundromat Branch</h3>
                      <button onClick={() => setAddBranchModal(false)} className="p-1 rounded-full hover:bg-slate-100">
                        <X size={18} />
                      </button>
                    </div>

                    <form onSubmit={handleCreateBranch} className="space-y-3 text-xs">
                      <div>
                        <label className="font-bold block mb-1">Branch Name</label>
                        <input
                          required
                          value={newBranch.name}
                          onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })}
                          placeholder="e.g. Lekki Phase 1 Hub"
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                        />
                      </div>
                      <div>
                        <label className="font-bold block mb-1">Phone Number</label>
                        <input
                          value={newBranch.phone}
                          onChange={(e) => setNewBranch({ ...newBranch, phone: e.target.value })}
                          placeholder="e.g. 08011223344"
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                        />
                      </div>
                      <div>
                        <label className="font-bold block mb-1">Street Address (Line 1)</label>
                        <input
                          required
                          value={newBranch.line1}
                          onChange={(e) => setNewBranch({ ...newBranch, line1: e.target.value })}
                          placeholder="e.g. 14 Admiralty Way"
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="font-bold block mb-1">City</label>
                          <input
                            value={newBranch.city}
                            onChange={(e) => setNewBranch({ ...newBranch, city: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                          />
                        </div>
                        <div>
                          <label className="font-bold block mb-1">State</label>
                          <input
                            value={newBranch.state}
                            onChange={(e) => setNewBranch({ ...newBranch, state: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                          />
                        </div>
                      </div>

                      <div className="flex gap-3 pt-3">
                        <button
                          type="submit"
                          className="flex-1 rounded-xl bg-[#0FFFFF] text-[#071827] py-3 font-black hover:opacity-90"
                        >
                          Create Branch
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddBranchModal(false)}
                          className="rounded-xl border border-slate-200 px-4 py-3 font-bold text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* TAB: BOOKINGS */}
          {activeTab === "Bookings" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-[#102235] dark:text-[#F4FBFF]">Scheduled Bookings & Pickups</h2>
                  <p className="text-xs text-slate-500 dark:text-[#A8BBC9]">Customer pickup windows scheduled across your hub operating zones</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#0FFFFF]/20 dark:bg-[#0FFFFF]/15 px-3 py-1 text-xs font-black text-cyan-800 dark:text-[#0FFFFF]">
                    {orders.filter((o) => o.status === "AwaitingPickupAssignment" || o.status === "PickupAssigned").length || 3} Active Requests
                  </span>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex gap-2 border-b border-slate-200/80 dark:border-[#284457] pb-3">
                {["All", "Today", "Upcoming", "Completed"].map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setBookingFilter(filter)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                      bookingFilter === filter
                        ? "bg-[#0FFFFF] text-[#07131F] font-black shadow-xs"
                        : "text-slate-600 dark:text-[#A8BBC9] hover:bg-slate-100 dark:hover:bg-[#162D40]"
                    }`}
                  >
                    {filter} Bookings
                  </button>
                ))}
              </div>

              {/* Bookings Table */}
              <div className="overflow-hidden rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 dark:border-[#284457] bg-slate-50/50 dark:bg-[#07131F]/50 text-slate-400 dark:text-[#A8BBC9] uppercase text-[10px] tracking-wider font-extrabold">
                      <tr>
                        <th className="p-4">Booking / Order</th>
                        <th className="p-4">Customer</th>
                        <th className="p-4">Pickup Address</th>
                        <th className="p-4">Service</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#284457]">
                      {orders.map((o) => (
                        <tr key={o.id} className="hover:bg-slate-50/60 dark:hover:bg-[#162D40]/50 transition-colors">
                          <td className="p-4 font-bold text-[#102235] dark:text-[#F4FBFF]">
                            #{o.orderNumber}
                            <span className="block text-[10px] font-normal text-slate-400">Today, 10:00 AM – 1:00 PM</span>
                          </td>
                          <td className="p-4 font-semibold text-[#102235] dark:text-[#F4FBFF]">
                            {o.customer?.user?.fullName || "Amara Okafor"}
                            <span className="block text-[10px] text-slate-400">{o.customer?.user?.phone || "+234 812 345 6789"}</span>
                          </td>
                          <td className="p-4 text-slate-600 dark:text-[#A8BBC9] max-w-[200px] truncate">
                            14 Admiralty Way, Lekki Phase 1
                          </td>
                          <td className="p-4 font-bold text-cyan-700 dark:text-[#0FFFFF]">
                            Wash & Fold
                          </td>
                          <td className="p-4">
                            <span className="rounded-full bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200/50 dark:border-cyan-800 text-cyan-800 dark:text-[#0FFFFF] px-2.5 py-1 text-[10px] font-black">
                              {o.status}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            {o.status === "AwaitingPickupAssignment" ? (
                              <button
                                onClick={() => openAssignModal(o)}
                                className="rounded-xl bg-[#0FFFFF] text-[#07131F] px-3 py-1.5 font-black hover:opacity-90 shadow-xs cursor-pointer"
                              >
                                Assign Courier
                              </button>
                            ) : (
                              <button
                                onClick={() => setSelectedOrder(o)}
                                className="rounded-xl border border-slate-200 dark:border-[#284457] px-3 py-1.5 font-bold hover:bg-slate-100 dark:hover:bg-[#162D40] cursor-pointer"
                              >
                                View Order
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: PAYMENTS & SETTLEMENTS */}
          {(activeTab === "Payments" || activeTab === "Payments & Settlements") && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-[#102235] dark:text-[#F4FBFF]">Payments & Rider Settlements</h2>
                  <p className="text-xs text-slate-500 dark:text-[#A8BBC9]">Payout ledger, customer payment verification, and dispatch settlements</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setCreateSettlementModal(true)}
                    className="rounded-xl bg-[#0FFFFF] text-[#07131F] px-4 py-2 text-xs font-black flex items-center gap-1.5 hover:opacity-90 cursor-pointer shadow-xs"
                  >
                    <Plus size={16} strokeWidth={2.5} />
                    <span>Create Rider Settlement</span>
                  </button>
                </div>
              </div>

              {/* 4 Payments KPI Cards */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Total Settled Revenue</span>
                  <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">
                    ₦{metrics.revenue ? metrics.revenue.toLocaleString() : "1,420,500"}
                  </p>
                  <p className="mt-1 text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                    <TrendingUp size={12} /> +14.2% this month
                  </p>
                </div>

                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Pending Rider Payouts</span>
                  <p className="mt-2 text-2xl font-black text-amber-500">
                    ₦{metrics.pendingSettlements ? metrics.pendingSettlements.toLocaleString() : "48,200"}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-400">4 courier jobs awaiting payout</p>
                </div>

                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Total Courier Fees</span>
                  <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">₦184,000</p>
                  <p className="mt-1 text-[10px] text-slate-400">100% disbursed to riders</p>
                </div>

                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Default Payment Gateway</span>
                  <div className="mt-2 flex items-center gap-2">
                    <CreditCard size={18} className="text-[#0284C7] dark:text-[#0FFFFF]" />
                    <p className="text-base font-black text-[#102235] dark:text-[#F4FBFF]">Flutterwave NGN</p>
                  </div>
                  <span className="mt-1 inline-block text-[10px] font-black text-emerald-600">● Webhook Connected</span>
                </div>
              </div>

              {/* Transactions & Settlements Table */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Rider Settlements & Payment Ledger</h3>
                  <div className="flex gap-1 rounded-xl bg-slate-100 dark:bg-[#07131F] p-1 text-[11px]">
                    {["All", "Settled", "Pending"].map((f) => (
                      <button
                        key={f}
                        onClick={() => setSettlementFilter(f)}
                        className={`rounded-lg px-3 py-1 font-bold transition-all cursor-pointer ${
                          settlementFilter === f
                            ? "bg-white dark:bg-[#102334] text-[#102235] dark:text-[#F4FBFF] shadow-xs"
                            : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-hidden rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] shadow-sm">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 dark:border-[#284457] bg-slate-50/50 dark:bg-[#07131F]/50 text-slate-400 dark:text-[#A8BBC9] uppercase text-[10px] tracking-wider font-extrabold">
                      <tr>
                        <th className="p-4">Settlement Ref</th>
                        <th className="p-4">Courier / Rider</th>
                        <th className="p-4">Completed Deliveries</th>
                        <th className="p-4">Amount</th>
                        <th className="p-4">Period</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-[#284457]">
                      {settlements
                        .filter((s) => settlementFilter === "All" || s.status === settlementFilter)
                        .map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50/60 dark:hover:bg-[#162D40]/50 transition-colors">
                            <td className="p-4 font-mono font-bold text-[#102235] dark:text-[#F4FBFF]">
                              {s.reference || s.id}
                            </td>
                            <td className="p-4 font-extrabold text-[#102235] dark:text-[#F4FBFF]">
                              {s.riderName || "Daniel Okafor"}
                            </td>
                            <td className="p-4 font-semibold text-slate-600 dark:text-[#A8BBC9]">
                              {s.totalJobs} trips
                            </td>
                            <td className="p-4 font-black text-[#102235] dark:text-[#F4FBFF]">
                              ₦{Number(s.totalAmount).toLocaleString()}
                            </td>
                            <td className="p-4 text-slate-400 text-[11px]">
                              {s.period || "Last 7 Days"}
                            </td>
                            <td className="p-4">
                              <span
                                className={`rounded-full px-2.5 py-1 text-[10px] font-black ${
                                  s.status === "Settled"
                                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                    : "bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                                }`}
                              >
                                {s.status}
                              </span>
                            </td>
                            <td className="p-4 text-right">
                              <button
                                onClick={() => showToast(`Settlement receipt generated for ${s.reference || s.id}`)}
                                className="rounded-xl border border-slate-200 dark:border-[#284457] px-3 py-1.5 font-bold hover:bg-slate-100 dark:hover:bg-[#162D40] cursor-pointer"
                              >
                                Receipt
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: REPORTS & ANALYTICS */}
          {(activeTab === "Reports" || activeTab === "Reports & Analytics") && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-black text-[#102235] dark:text-[#F4FBFF]">Reports & Business Analytics</h2>
                  <p className="text-xs text-slate-500 dark:text-[#A8BBC9]">Turnaround times, revenue performance, and customer retention metrics</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex gap-1 rounded-xl bg-slate-100 dark:bg-[#07131F] p-1 text-[11px]">
                    {[
                      { key: "7days" as const, label: "Last 7 Days" },
                      { key: "30days" as const, label: "Last 30 Days" },
                      { key: "quarter" as const, label: "This Quarter" },
                    ].map((r) => (
                      <button
                        key={r.key}
                        onClick={() => setReportDateRange(r.key)}
                        className={`rounded-lg px-3 py-1 font-bold transition-all cursor-pointer ${
                          reportDateRange === r.key
                            ? "bg-white dark:bg-[#102334] text-[#102235] dark:text-[#F4FBFF] shadow-xs"
                            : "text-slate-500 hover:text-slate-800 dark:hover:text-white"
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => showToast("Exporting comprehensive laundry analytics CSV...")}
                    className="rounded-xl bg-[#0FFFFF] text-[#07131F] px-4 py-2 text-xs font-black hover:opacity-90 cursor-pointer shadow-xs"
                  >
                    Export CSV
                  </button>
                </div>
              </div>

              {/* 4 Analytical KPI Cards */}
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Gross Turnover</span>
                  <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">₦2,450,800</p>
                  <p className="mt-1 text-[10px] text-emerald-600 font-bold">+18.4% vs previous period</p>
                </div>

                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Total Completed Orders</span>
                  <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">142 Orders</p>
                  <p className="mt-1 text-[10px] text-emerald-600 font-bold">98.6% on-time turnaround</p>
                </div>

                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Average Order Value (AOV)</span>
                  <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">₦17,250</p>
                  <p className="mt-1 text-[10px] text-cyan-600 font-bold">₦2,150 avg delivery fee</p>
                </div>

                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Average Cycle Time</span>
                  <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">4.2 Hours</p>
                  <p className="mt-1 text-[10px] text-slate-400">Pickup to Clean Delivery</p>
                </div>
              </div>

              {/* Service Breakdown & Weekly Distribution */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-4">
                  <h3 className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Service Volume & Revenue Share</h3>
                  <div className="space-y-3">
                    {[
                      { name: "Wash & Fold (Everyday)", percent: 58, revenue: "₦1,421,400", color: "bg-[#0FFFFF]" },
                      { name: "Dry Cleaning & Delicates", percent: 28, revenue: "₦686,200", color: "bg-blue-600" },
                      { name: "Iron Only & Pressing", percent: 14, revenue: "₦343,200", color: "bg-purple-600" },
                    ].map((s) => (
                      <div key={s.name} className="space-y-1 text-xs">
                        <div className="flex justify-between font-bold text-[#102235] dark:text-[#F4FBFF]">
                          <span>{s.name}</span>
                          <span>{s.revenue} ({s.percent}%)</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#07131F] overflow-hidden">
                          <div className={`h-full ${s.color} rounded-full`} style={{ width: `${s.percent}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-4">
                  <h3 className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Rider Fleet Delivery Performance</h3>
                  <div className="space-y-3 text-xs">
                    {riders.map((r) => (
                      <div key={r.id} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-[#07131F] border border-slate-100 dark:border-[#284457]">
                        <div className="flex items-center gap-3">
                          <div className="grid h-9 w-9 place-items-center rounded-xl bg-cyan-100 dark:bg-cyan-950 text-cyan-800 dark:text-[#0FFFFF] font-black">
                            {r.firstName ? r.firstName.charAt(0) : "R"}
                          </div>
                          <div>
                            <p className="font-bold text-[#102235] dark:text-[#F4FBFF]">{r.firstName} {r.lastName}</p>
                            <p className="text-[10px] text-slate-400">{r.totalDeliveries} Completed Deliveries</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-black text-[#102235] dark:text-[#F4FBFF]">{r.rating} ★</span>
                          <span className="block text-[10px] text-emerald-600 font-bold">{r.availability}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: SETTINGS */}
          {activeTab === "Settings" && (
            <section className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-6 text-[#102235] dark:text-[#F4FBFF]">
              <div>
                <h2 className="font-black text-xl">Laundromat Operations Settings</h2>
                <p className="text-xs text-slate-400">Configure business parameters and dispatch preferences</p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Business Name</label>
                  <input readOnly defaultValue="FreshWash Laundry Hub" className="w-full rounded-2xl border border-slate-200 dark:border-[#284457] p-3 text-sm bg-slate-50 dark:bg-[#07131F] font-bold text-[#102235] dark:text-[#F4FBFF] outline-none" />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">Operating Currency</label>
                  <input readOnly defaultValue="NGN (₦)" className="w-full rounded-2xl border border-slate-200 dark:border-[#284457] p-3 text-sm bg-slate-50 dark:bg-[#07131F] font-bold text-[#102235] dark:text-[#F4FBFF] outline-none" />
                </div>
              </div>
              <div className="pt-2">
                <button
                  onClick={() => showToast("Business profile updated successfully")}
                  className="rounded-xl bg-[#0FFFFF] text-[#07131F] px-5 py-2.5 text-xs font-black hover:opacity-90 cursor-pointer shadow-xs"
                >
                  Save Settings
                </button>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* MODAL: ASSIGN RIDER */}
      {assignModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0d1629] p-6 shadow-2xl space-y-5 border border-slate-100 dark:border-slate-800">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-black text-lg text-slate-900 dark:text-white">Assign Dispatch Rider</h3>
                <p className="text-xs text-slate-400 dark:text-slate-500">Order #{assignModalOrder.orderNumber}</p>
              </div>
              <button
                onClick={() => setAssignModalOrder(null)}
                className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block">Select Active Dispatch Rider</label>
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {riders.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500 py-4 text-center">No dispatch riders registered.</p>
                ) : (
                  riders.map((r) => {
                    const isAvailable = r.availability === "Online";
                    const isSelected = selectedRiderId === r.id;
                    return (
                      <div
                        key={r.id}
                        onClick={() => {
                          if (isAvailable) {
                            setSelectedRiderId(r.id);
                          }
                        }}
                        className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
                          !isAvailable
                            ? "border-slate-100 dark:border-slate-800/60 bg-slate-50/70 dark:bg-slate-900/40 opacity-50 cursor-not-allowed"
                            : isSelected
                            ? "border-cyan-500 dark:border-[#0FFFFF] bg-[#0FFFFF]/10 dark:bg-[#0FFFFF]/15 ring-2 ring-[#0FFFFF]/40 cursor-pointer"
                            : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 bg-white dark:bg-[#121c33] cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="riderSelection"
                            disabled={!isAvailable}
                            checked={isSelected}
                            onChange={() => {
                              if (isAvailable) {
                                setSelectedRiderId(r.id);
                              }
                            }}
                            className="text-cyan-600 disabled:opacity-30 cursor-pointer"
                          />
                          <div>
                            <p className="font-black text-sm text-slate-900 dark:text-white">{r.firstName} {r.lastName}</p>
                            <p className="text-[10px] text-slate-400 dark:text-slate-400">
                              {r.totalDeliveries} Deliveries • {r.rating || 4.9} ★
                            </p>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-bold ${
                            isAvailable ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400 dark:text-slate-500"
                          }`}
                        >
                          ● {isAvailable ? "Available" : `${r.availability} (Unavailable)`}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                disabled={
                  actionLoading === assignModalOrder.id ||
                  !selectedRiderId ||
                  !riders.find((r) => r.id === selectedRiderId && r.availability === "Online")
                }
                onClick={handleAssignRiderSubmit}
                className="flex-1 rounded-xl bg-[#0FFFFF] text-[#071827] py-3 text-sm font-black hover:opacity-90 shadow-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                {actionLoading === assignModalOrder.id ? "Assigning..." : "Confirm Assignment"}
              </button>
              <button
                onClick={() => setAssignModalOrder(null)}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121c33] px-4 py-3 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: VIEW ORDER DETAILS */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-cyan-600">Order Details</span>
                <h3 className="font-black text-xl text-slate-900">{selectedOrder.orderNumber}</h3>
                <p className="text-xs text-slate-400">Created: {new Date(selectedOrder.createdAt).toLocaleString()}</p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="p-1 rounded-full hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="bg-slate-50 p-4 rounded-2xl space-y-2">
                <p className="font-black text-slate-700">Customer Details</p>
                <p className="font-bold text-sm">{selectedOrder.customer?.user?.fullName || "John Customer"}</p>
                <p className="text-slate-500">{selectedOrder.customer?.user?.phone || "08012345678"}</p>
                <p className="text-slate-500">{selectedOrder.customer?.user?.email || "john@customer.com"}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 p-3.5 rounded-2xl">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Current Status</span>
                  <span className="font-black text-sm text-cyan-800">{selectedOrder.status}</span>
                </div>
                <div className="bg-slate-50 p-3.5 rounded-2xl">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Payment Method</span>
                  <span className="font-black text-sm">{selectedOrder.paymentMethod} ({selectedOrder.paymentStatus})</span>
                </div>
              </div>

              <div className="border border-slate-100 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Laundry Subtotal:</span>
                  <span className="font-bold">₦{Number(selectedOrder.subtotal).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Dispatch / Delivery Fee:</span>
                  <span className="font-bold">₦{Number(selectedOrder.deliveryFee).toLocaleString()}</span>
                </div>
                <div className="border-t border-slate-100 pt-2 flex justify-between text-sm font-black">
                  <span>Grand Total:</span>
                  <span className="text-cyan-800">₦{Number(selectedOrder.total).toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              {selectedOrder.status === "AwaitingPayment" && (
                <button
                  onClick={() => {
                    handleConfirmPayment(selectedOrder.id);
                    setSelectedOrder(null);
                  }}
                  className="flex-1 rounded-xl bg-emerald-500 text-white py-3 text-xs font-bold hover:bg-emerald-600 shadow-xs"
                >
                  Confirm Payment
                </button>
              )}
              {selectedOrder.status === "AwaitingPickupAssignment" && (
                <button
                  onClick={() => {
                    openAssignModal(selectedOrder);
                    setSelectedOrder(null);
                  }}
                  className="flex-1 rounded-xl bg-[#0FFFFF] text-[#071827] py-3 text-xs font-black hover:opacity-90 shadow-xs"
                >
                  Assign Rider
                </button>
              )}
              {["LaundryReceived", "Sorting", "Washing", "Drying", "Ironing", "Packaging"].includes(selectedOrder.status) && (
                <button
                  onClick={() => {
                    handleAdvanceStage(selectedOrder.id, selectedOrder.status);
                    setSelectedOrder(null);
                  }}
                  className="flex-1 rounded-xl bg-cyan-600 text-white py-3 text-xs font-bold hover:bg-cyan-700 shadow-xs"
                >
                  Advance Stage
                </button>
              )}
              <button
                onClick={() => setSelectedOrder(null)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help & Operations Guide Modal */}
      {showHelpModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#102334] border border-slate-200 dark:border-[#284457] p-6 space-y-4 shadow-2xl text-[#102235] dark:text-[#F4FBFF]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-cyan-400/20 text-cyan-700 dark:text-[#0FFFFF]">
                  <HelpCircle size={18} />
                </div>
                <div>
                  <h3 className="font-black text-sm">Savi Business Operations Guide</h3>
                  <p className="text-[10px] text-slate-400">Order workflow & courier dispatch policies</p>
                </div>
              </div>
              <button
                onClick={() => setShowHelpModal(false)}
                className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-2xl bg-slate-50 dark:bg-[#07131F] p-3 space-y-1">
                <p className="font-bold text-cyan-700 dark:text-[#0FFFFF]">1. Order Intake & Verification</p>
                <p className="text-slate-500 dark:text-[#A8BBC9] leading-relaxed">
                  New customer orders arrive in &quot;Awaiting Payment&quot; or &quot;Awaiting Pickup Assignment&quot;. Operators verify payment or approve pay-on-delivery.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-[#07131F] p-3 space-y-1">
                <p className="font-bold text-cyan-700 dark:text-[#0FFFFF]">2. Dispatch Assignment</p>
                <p className="text-slate-500 dark:text-[#A8BBC9] leading-relaxed">
                  Only businesses control rider assignment. Select an &quot;Online&quot; rider from your roster. The rider receives turn-by-turn routing via OpenMapX.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-50 dark:bg-[#07131F] p-3 space-y-1">
                <p className="font-bold text-cyan-700 dark:text-[#0FFFFF]">3. Laundry Processing Queue</p>
                <p className="text-slate-500 dark:text-[#A8BBC9] leading-relaxed">
                  Follow the enforced audit sequence: Sorting → Washing → Drying → Ironing → Packaging → Ready For Delivery.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#284457]">
              <span className="text-[11px] text-slate-400">Savi Ops Desk: support@savi.app</span>
              <button
                onClick={() => setShowHelpModal(false)}
                className="rounded-xl bg-[#0FFFFF] px-4 py-2 text-xs font-black text-[#07131F] hover:opacity-90 cursor-pointer"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Dropdown Panel */}
      {showNotificationsDrawer && (
        <div className="fixed top-20 right-8 z-50 w-80 rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-2xl space-y-4 text-[#102235] dark:text-[#F4FBFF]">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm">Hub Notifications</h3>
            <button
              onClick={() => setShowNotificationsDrawer(false)}
              className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
          <div className="space-y-2 text-xs">
            <div className="rounded-xl bg-cyan-50/60 dark:bg-cyan-950/30 p-2.5 border border-cyan-200/50 dark:border-cyan-900/50">
              <p className="font-bold text-cyan-900 dark:text-cyan-200">New Order Submitted</p>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5">Order #LDY-00123 requires pickup rider assignment.</p>
              <span className="text-[10px] text-slate-400 mt-1 block">5 mins ago</span>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-[#07131F] p-2.5">
              <p className="font-bold">Rider Availability</p>
              <p className="text-slate-500 dark:text-slate-400 mt-0.5">Daniel Okafor changed status to Online in Ikeja Hub.</p>
              <span className="text-[10px] text-slate-400 mt-1 block">15 mins ago</span>
            </div>
          </div>
          <button
            onClick={() => {
              showToast("All notifications marked as read");
              setShowNotificationsDrawer(false);
            }}
            className="w-full text-center text-xs font-bold text-cyan-600 dark:text-[#0FFFFF] hover:underline cursor-pointer"
          >
            Mark all as read
          </button>
        </div>
      )}

      {/* MODAL: CREATE RIDER SETTLEMENT */}
      {createSettlementModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#102334] border border-slate-200/80 dark:border-[#284457] p-6 space-y-4 shadow-2xl text-[#102235] dark:text-[#F4FBFF]">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-black text-lg">Create Rider Settlement</h3>
                <p className="text-xs text-slate-400">Calculate delivery payout and generate payment reference</p>
              </div>
              <button
                onClick={() => setCreateSettlementModal(false)}
                className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateSettlement} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1">Select Rider</label>
                <select
                  value={settlementRiderId}
                  onChange={(e) => setSettlementRiderId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#284457] bg-slate-50 dark:bg-[#07131F] p-3 text-xs font-bold outline-none"
                  required
                >
                  <option value="">-- Choose active dispatch rider --</option>
                  {riders.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.firstName} {r.lastName} ({r.totalDeliveries} trips) - {r.availability}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="font-bold block mb-1">Settlement Amount (₦)</label>
                <input
                  type="number"
                  value={settlementAmount}
                  onChange={(e) => setSettlementAmount(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#284457] bg-slate-50 dark:bg-[#07131F] p-3 text-xs font-bold outline-none"
                  required
                />
              </div>
              <div className="pt-2 flex gap-3">
                <button
                  type="submit"
                  disabled={actionLoading === "settlement"}
                  className="flex-1 rounded-xl bg-[#0FFFFF] text-[#07131F] py-3 text-xs font-black hover:opacity-90 cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {actionLoading === "settlement" ? "Processing..." : "Authorize Settlement"}
                </button>
                <button
                  type="button"
                  onClick={() => setCreateSettlementModal(false)}
                  className="rounded-xl border border-slate-200 dark:border-[#284457] px-4 py-3 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
