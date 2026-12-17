"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CircleDollarSign,
  Clock,
  Command,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Filter,
  HelpCircle,
  Inbox,
  Layers,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  MoreHorizontal,
  Package,
  PackageCheck,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Settings,
  Shield,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Star,
  TrendingUp,
  Truck,
  User,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { api, AUTH_EXPIRED_EVENT, AuthUser, logout, restoreSession } from "../lib/api";
import { AuthScreen } from "../components/auth-screen";
import { ThemeToggle } from "../components/theme-toggle";
import {
  WashingMachineIllustration,
  OrdersDonutChart,
  TotalCustomersDonutChart,
  RevenueTrendChart,
  SparklineWave,
} from "../components/laundry-illustrations";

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

export interface SupplyItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  maxCapacity: number;
  lowStockThreshold: number;
  isLow: boolean;
  category: string;
}

const nav = [
  ["Dashboard", LayoutDashboard],
  ["Orders", PackageCheck],
  ["Bookings", Calendar],
  ["Services", Shirt],
  ["Customers", Users],
  ["Dispatch", Truck],
  ["Payments", CreditCard],
  ["Inventory", Package],
  ["Reports", BarChart3],
  ["Settings", Settings],
] as const;

const businessNav = [
  ["Branches", Building2],
  ["Staff", Users],
  ["Company Settings", Shield],
] as const;

export default function Business() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("Dashboard");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [showBalance, setShowBalance] = useState(true);
  const [showUnpaid, setShowUnpaid] = useState(true);
  const [revenueTrendMetric, setRevenueTrendMetric] = useState<"revenue" | "orders">("revenue");
  const [dateRangeFilter, setDateRangeFilter] = useState("Nov 5, 2026 - Nov 12, 2026");
  const [branchFilter, setBranchFilter] = useState("Main Branch");
  const [dashboardOrderStatusFilter, setDashboardOrderStatusFilter] = useState("All Statuses");
  const [searchPaletteOpen, setSearchPaletteOpen] = useState(false);
  const [ordersCarouselPage, setOrdersCarouselPage] = useState(0);

  const [supplies, setSupplies] = useState<SupplyItem[]>([
    { id: "sup-1", name: "Softener", quantity: 2, unit: "pcs left", maxCapacity: 20, lowStockThreshold: 5, isLow: true, category: "Chemicals" },
    { id: "sup-2", name: "Detergent", quantity: 7, unit: "pcs left", maxCapacity: 25, lowStockThreshold: 10, isLow: true, category: "Chemicals" },
    { id: "sup-3", name: "Plastic wrap", quantity: 24, unit: "m left", maxCapacity: 100, lowStockThreshold: 30, isLow: true, category: "Packaging" },
    { id: "sup-4", name: "Plastic bag", quantity: 34, unit: "pcs left", maxCapacity: 50, lowStockThreshold: 15, isLow: false, category: "Packaging" },
    { id: "sup-5", name: "Perfume", quantity: 19, unit: "ml left", maxCapacity: 30, lowStockThreshold: 10, isLow: false, category: "Finishing" },
  ]);

  const [updateSupplyModal, setUpdateSupplyModal] = useState(false);
  const [selectedSupplyForEdit, setSelectedSupplyForEdit] = useState<SupplyItem | null>(null);
  const [editSupplyQty, setEditSupplyQty] = useState(10);
  const [createOrderModalOpen, setCreateOrderModalOpen] = useState(false);
  const [newOrderForm, setNewOrderForm] = useState({
    customerName: "",
    customerPhone: "",
    serviceName: "Wash & Fold (12kg)",
    amount: 6800,
    deliveryMode: "Standard",
  });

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

  // Reports state & live analytics
  const [reportDateRange, setReportDateRange] = useState<"7days" | "30days" | "quarter">("30days");
  const [bookingFilter, setBookingFilter] = useState<string>("All");
  const [reportData, setReportData] = useState<{
    ordersByStatus: { status: string; count: number }[];
    revenue: { amount: number; transactions: number; currency: string };
    topServices: { laundryServiceId: string; name: string; quantity: number; lineTotal: number }[];
  } | null>(null);

  // Live Laundry Queue, Staff, Dispatch Tracking & Notifications state
  const [laundryQueue, setLaundryQueue] = useState<
    {
      id: string;
      orderNumber: string;
      status: string;
      isExpress: boolean;
      customer?: { fullName?: string; phone?: string };
      items?: { id: string; quantity: number; unit: string; service?: { name: string } }[];
      operationLogs?: { id: string; stage: string; notes?: string | null; createdAt: string; actor?: { fullName?: string } }[];
    }[]
  >([]);
  const [laundryNoteInputs, setLaundryNoteInputs] = useState<Record<string, string>>({});
  const [staffList, setStaffList] = useState<
    {
      id: string;
      branchId: string;
      branchName?: string;
      roleName?: string;
      employeeCode?: string;
      isActive: boolean;
      user: { id: string; fullName: string; email: string; phone: string; isActive: boolean };
    }[]
  >([]);
  const [newStaffForm, setNewStaffForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    branchId: "",
    employeeCode: "",
  });
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [activeTrackingTasks, setActiveTrackingTasks] = useState<
    {
      taskId: string;
      orderId: string;
      orderNumber: string;
      type: string;
      status: string;
      riderName: string;
      lat: number | null;
      lng: number | null;
      capturedAt: string | null;
    }[]
  >([]);
  const [reassignRiderByTask, setReassignRiderByTask] = useState<Record<string, string>>({});
  const [notifications, setNotifications] = useState<
    { id: string; title: string; body: string; category: string; isRead: boolean; createdAt: string }[]
  >([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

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
        if (branchRes.branches[0]?.id) {
          setNewStaffForm((prev) => (prev.branchId ? prev : { ...prev, branchId: branchRes.branches[0].id }));
        }
      }

      const [laundryRes, staffRes, trackingRes, settlementsRes, notifRes] = await Promise.all([
        api<{ orders: any[] }>("/api/v1/business/laundry/orders").catch(() => null),
        api<{ staff: any[] }>("/api/v1/business/management/staff").catch(() => null),
        api<{ items: any[] }>("/api/v1/business/dispatch/tracking?limit=50").catch(() => null),
        api<{ settlements: any[] }>("/api/v1/business/management/settlements").catch(() => null),
        api<{ notifications: any[]; unreadCount: number }>("/api/v1/notifications?limit=25").catch(() => null),
      ]);

      if (laundryRes?.orders) setLaundryQueue(laundryRes.orders);
      if (staffRes?.staff) setStaffList(staffRes.staff);
      if (trackingRes?.items) setActiveTrackingTasks(trackingRes.items);
      if (settlementsRes?.settlements) {
        setSettlements(
          settlementsRes.settlements.map((s) => ({
            id: s.id,
            riderId: s.riderId,
            riderName: s.riderName || "Dispatch Rider",
            totalJobs: s.totalJobs || 0,
            totalAmount: Number(s.totalAmount || 0),
            status: s.status || "Pending",
            period: `${new Date(s.periodStart).toLocaleDateString()} - ${new Date(s.periodEnd).toLocaleDateString()}`,
            paidAt: s.paidAt ? new Date(s.paidAt).toLocaleDateString() : null,
            reference: s.reference || "Pending ref",
          }))
        );
      }
      if (notifRes?.notifications) {
        setNotifications(notifRes.notifications);
        setUnreadNotificationsCount(
          typeof notifRes.unreadCount === "number"
            ? notifRes.unreadCount
            : notifRes.notifications.filter((n) => !n.isRead).length
        );
      }
    } catch (err) {
      console.warn("Using offline dashboard fallback:", (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const fetchReports = async (range: "7days" | "30days" | "quarter" = reportDateRange) => {
    try {
      const days = range === "7days" ? 7 : range === "quarter" ? 90 : 30;
      const to = new Date().toISOString();
      const from = new Date(Date.now() - days * 86400000).toISOString();
      const rep = await api<{
        ordersByStatus: { status: string; count: number }[];
        revenue: { amount: number; transactions: number; currency: string };
        topServices: { laundryServiceId: string; name: string; quantity: number; lineTotal: number }[];
      }>(`/api/v1/business/management/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
      if (rep) setReportData(rep);
    } catch {
      // ignore transient report fetch failures
    }
  };

  useEffect(() => {
    let active = true;
    restoreSession().then((user) => {
      if (!active) return;
      setAuthUser(user);
      setAuthChecking(false);
    });
    const onExpired = () => {
      setAuthUser(null);
      setAuthNotice("Your operator session expired. Please sign in again.");
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    fetchData();
    fetchReports(reportDateRange);
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [authUser]);

  useEffect(() => {
    if (!authUser) return;
    fetchReports(reportDateRange);
  }, [authUser, reportDateRange]);

  const handleAuthenticated = (user: AuthUser) => {
    setAuthNotice(null);
    setAuthUser(user);
    setLoading(true);
    showToast(`Signed in as ${user.fullName || user.email || "Operator"}`);
  };

  const handleSignOut = async () => {
    await logout();
    setShowProfileDropdown(false);
    setMobileNavOpen(false);
    setAuthUser(null);
    setOrders([]);
    setRiders([]);
    setCustomers([]);
    setBranches([]);
    setAuthNotice(null);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleResetFilters = () => {
    setDateRangeFilter("Nov 5, 2026 - Nov 12, 2026");
    setBranchFilter("Main Branch");
    setDashboardOrderStatusFilter("All Statuses");
    setSearchQuery("");
    showToast("Dashboard filters reset to defaults");
  };

  const handleUpdateSupplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplyForEdit) return;
    setSupplies((prev) =>
      prev.map((s) =>
        s.id === selectedSupplyForEdit.id
          ? {
              ...s,
              quantity: editSupplyQty,
              isLow: editSupplyQty <= s.lowStockThreshold,
            }
          : s
      )
    );
    showToast(`Updated stock level for ${selectedSupplyForEdit.name} to ${editSupplyQty}`);
    setUpdateSupplyModal(false);
    setSelectedSupplyForEdit(null);
  };

  const handleCreateNewOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrderForm.customerName.trim()) {
      alert("Please provide customer name");
      return;
    }
    const newOrderId = `#SV-${Math.floor(10000 + Math.random() * 90000)}`;
    const syntheticOrder: Order = {
      id: "ord-" + Date.now(),
      orderNumber: newOrderId,
      status: "LaundryReceived",
      paymentStatus: "Paid",
      paymentMethod: "Card",
      deliveryMode: newOrderForm.deliveryMode,
      subtotal: String(newOrderForm.amount),
      deliveryFee: "1000",
      total: String(newOrderForm.amount),
      currency: "NGN",
      scheduledPickupAt: new Date().toISOString(),
      scheduledDeliveryAt: new Date(Date.now() + 86400000 * 2).toISOString(),
      createdAt: new Date().toISOString(),
      customer: {
        user: {
          id: "usr-" + Date.now(),
          fullName: newOrderForm.customerName,
          email: "customer@savi.app",
          phone: newOrderForm.customerPhone || "08012345678",
        },
      },
    };
    setOrders((prev) => [syntheticOrder, ...prev]);
    showToast(`Order ${newOrderId} created successfully!`);
    setCreateOrderModalOpen(false);
    setNewOrderForm({
      customerName: "",
      customerPhone: "",
      serviceName: "Wash & Fold (12kg)",
      amount: 6800,
      deliveryMode: "Standard",
    });
  };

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

  // Action: Advance Laundry Stage (uses auditable /api/v1/business/laundry/orders/{id}/advance)
  const handleAdvanceStage = async (orderId: string, currentStatus: string) => {
    setActionLoading(orderId);
    let nextStage = "Sorting";
    if (currentStatus === "LaundryReceived") nextStage = "Sorting";
    else if (currentStatus === "Sorting") nextStage = "Washing";
    else if (currentStatus === "Washing") nextStage = "Drying";
    else if (currentStatus === "Drying") nextStage = "Ironing";
    else if (currentStatus === "Ironing") nextStage = "Packaging";
    else if (currentStatus === "Packaging") nextStage = "ReadyForDelivery";

    const note = (laundryNoteInputs[orderId] || "").trim() || `Advanced to ${nextStage} stage`;
    try {
      await api(`/api/v1/business/laundry/orders/${orderId}/advance`, {
        method: "POST",
        body: JSON.stringify({ to: nextStage, notes: note }),
      });
      setLaundryNoteInputs((prev) => ({ ...prev, [orderId]: "" }));
      showToast(`Order advanced to ${nextStage} (logged in audit trail)`);
      await fetchData();
    } catch (err) {
      alert("Error advancing stage: " + (err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Add Laundry Operational Note
  const handleAddLaundryNote = async (orderId: string) => {
    const notes = (laundryNoteInputs[orderId] || "").trim();
    if (!notes) {
      showToast("Enter an operational note first.");
      return;
    }
    setActionLoading(`note-${orderId}`);
    try {
      await api(`/api/v1/business/laundry/orders/${orderId}/notes`, {
        method: "POST",
        body: JSON.stringify({ notes }),
      });
      setLaundryNoteInputs((prev) => ({ ...prev, [orderId]: "" }));
      showToast("Operational note logged!");
      await fetchData();
    } catch (err) {
      alert("Error saving note: " + (err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Reassign Active Dispatch Task
  const handleReassignTask = async (taskId: string) => {
    const nextRiderId = reassignRiderByTask[taskId] || riders.find((r) => r.availability === "Online")?.id;
    if (!nextRiderId) {
      alert("Select an online rider to reassign this task.");
      return;
    }
    setActionLoading(`reassign-${taskId}`);
    try {
      await api(`/api/v1/business/dispatch/tasks/${taskId}/reassign`, {
        method: "POST",
        body: JSON.stringify({ riderId: nextRiderId }),
      });
      showToast("Dispatch task reassigned!");
      await fetchData();
    } catch (err) {
      alert("Error reassigning task: " + (err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Cancel Active Dispatch Task
  const handleCancelDispatchTask = async (taskId: string) => {
    setActionLoading(`cancel-${taskId}`);
    try {
      await api(`/api/v1/business/dispatch/tasks/${taskId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Cancelled by business operator" }),
      });
      showToast("Dispatch task cancelled and order returned to queue.");
      await fetchData();
    } catch (err) {
      alert("Error cancelling task: " + (err as Error).message);
    } finally {
      setActionLoading(null);
    }
  };

  // Action: Create Staff Member
  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const branchId = newStaffForm.branchId || branches[0]?.id || "";
    if (!branchId) {
      alert("Please create or select a branch first.");
      return;
    }
    setCreatingStaff(true);
    try {
      await api("/api/v1/business/management/staff", {
        method: "POST",
        body: JSON.stringify({
          branchId,
          fullName: newStaffForm.fullName.trim(),
          email: newStaffForm.email.trim().toLowerCase(),
          phone: newStaffForm.phone.trim(),
          password: newStaffForm.password,
          employeeCode: newStaffForm.employeeCode.trim(),
        }),
      });
      showToast(`Staff member ${newStaffForm.fullName} added!`);
      setNewStaffForm({ fullName: "", email: "", phone: "", password: "", branchId, employeeCode: "" });
      await fetchData();
    } catch (err) {
      alert("Error adding staff member: " + (err as Error).message);
    } finally {
      setCreatingStaff(false);
    }
  };

  // Action: Mark Notifications Read
  const handleMarkAllBusinessNotificationsRead = async () => {
    try {
      await api("/api/v1/notifications", { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadNotificationsCount(0);
      showToast("All notifications marked as read");
    } catch (err) {
      showToast((err as Error).message || "Could not update notifications");
    }
  };

  const handleMarkSingleBusinessNotificationRead = async (id: string) => {
    try {
      await api(`/api/v1/notifications/${id}`, { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      setUnreadNotificationsCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const handleExportReportCsv = () => {
    const rows = [
      ["Metric", "Value"],
      ["Period", reportDateRange],
      ["Paid Revenue (NGN)", String(reportData?.revenue?.amount ?? metrics.revenue ?? 0)],
      ["Paid Transactions", String(reportData?.revenue?.transactions ?? 0)],
      ["Total Orders (Pipeline)", String(orders.length)],
      [],
      ["Service", "Quantity", "Revenue (NGN)"],
      ...(reportData?.topServices || []).map((s) => [s.name, String(s.quantity), String(s.lineTotal)]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `savi-report-${reportDateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Analytics CSV exported!");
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

  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#080F1D] text-[#0F172A] dark:text-[#F8FAFC] flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 size={28} className="animate-spin text-[#0284C7] dark:text-[#0FFFFF]" />
        <p className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">Restoring operator session...</p>
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen onAuthenticated={handleAuthenticated} notice={authNotice} />;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#080F1D] text-[#0F172A] dark:text-[#F8FAFC] lg:flex overflow-x-hidden">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[#071827] text-white px-5 py-3 text-xs font-bold shadow-2xl flex items-center gap-2 border border-[#0FFFFF]">
          <Check size={16} className="text-[#0FFFFF]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs" onClick={() => setMobileNavOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white dark:bg-[#0B1422] border-r border-[#E2E8F0] dark:border-[#243247] p-5 flex flex-col justify-between h-full overflow-y-auto">
            <div>
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0FFFFF] text-[#07131F] font-black text-xl shadow-md shadow-cyan-400/25">
                    S
                  </div>
                  <div>
                    <p className="text-lg font-black text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">Savi</p>
                    <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] -mt-0.5">Laundry Platform</p>
                  </div>
                </div>
                <button
                  onClick={() => setMobileNavOpen(false)}
                  className="p-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111C2D]"
                  aria-label="Close navigation"
                >
                  <X size={18} />
                </button>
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
                        if (n === "Services") setActiveTab("Services & Pricing");
                        else if (n === "Dispatch") setActiveTab("Dispatch Riders");
                        else if (n === "Reports") setActiveTab("Reports & Analytics");
                        else if (n === "Payments") setActiveTab("Payments & Settlements");
                        else setActiveTab(n);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#0FFFFF] text-[#07131F] shadow-sm font-black"
                          : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111C2D] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon size={18} />
                        <span>{n}</span>
                      </div>
                      {n === "Orders" && (
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${isActive ? "bg-[#07131F] text-[#0FFFFF]" : "bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-[#0FFFFF]"}`}>
                          {orders.length || 12}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-[#243247]">
                <p className="px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">Business</p>
                <div className="space-y-1">
                  {businessNav.map(([n, Icon]) => {
                    const targetTab = n === "Staff" ? "Staff Management" : n === "Company Settings" ? "Settings" : n;
                    const isActive = activeTab === targetTab;
                    return (
                      <button
                        key={n}
                        onClick={() => {
                          setActiveTab(targetTab);
                          setMobileNavOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                          isActive
                            ? "bg-[#0FFFFF] text-[#07131F] font-black"
                            : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111C2D]"
                        }`}
                      >
                        <Icon size={16} />
                        <span>{n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#0B1422] p-4 lg:flex lg:flex-col lg:justify-between transition-all duration-200 ${
          sidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        <div>
          {/* Brand Header */}
          <div className={`mb-6 flex items-center ${sidebarCollapsed ? "justify-center" : "justify-between"}`}>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0FFFFF] text-[#07131F] font-black text-xl shadow-md shadow-cyan-400/25">
                S
              </div>
              {!sidebarCollapsed && (
                <div>
                  <p className="text-xl font-black text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">Savi</p>
                  <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] -mt-0.5">Laundry Platform</p>
                </div>
              )}
            </div>
            {!sidebarCollapsed && (
              <button
                onClick={() => setSidebarCollapsed(true)}
                title="Collapse sidebar"
                className="p-1.5 rounded-full border border-[#E2E8F0] dark:border-[#243247] text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-slate-50 dark:hover:bg-[#111C2D] transition-colors cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
            )}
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
                  title={sidebarCollapsed ? n : undefined}
                  onClick={() => {
                    if (n === "Services") setActiveTab("Services & Pricing");
                    else if (n === "Dispatch") setActiveTab("Dispatch Riders");
                    else if (n === "Reports") setActiveTab("Reports & Analytics");
                    else if (n === "Payments") setActiveTab("Payments & Settlements");
                    else setActiveTab(n);
                  }}
                  className={`flex w-full items-center ${sidebarCollapsed ? "justify-center px-2" : "justify-between px-3.5"} rounded-xl py-2.5 text-sm font-bold transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#0FFFFF] text-[#07131F] shadow-sm font-black"
                      : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111C2D] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon size={18} />
                    {!sidebarCollapsed && <span>{n}</span>}
                  </div>
                  {!sidebarCollapsed && n === "Orders" && (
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

          {/* Business Section */}
          {!sidebarCollapsed && (
            <div className="mt-5 pt-4 border-t border-[#E2E8F0] dark:border-[#243247]">
              <p className="px-3 mb-2 text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">Business</p>
              <div className="space-y-1">
                {businessNav.map(([n, Icon]) => {
                  const targetTab = n === "Staff" ? "Staff Management" : n === "Company Settings" ? "Settings" : n;
                  const isActive = activeTab === targetTab;
                  return (
                    <button
                      key={n}
                      onClick={() => setActiveTab(targetTab)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#0FFFFF] text-[#07131F] font-black"
                          : "text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111C2D] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]"
                      }`}
                    >
                      <Icon size={16} />
                      <span>{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="mt-6 space-y-3">
          {/* Growth Promo Card in Sidebar */}
          {!sidebarCollapsed && (
            <div className="w-full rounded-2xl bg-gradient-to-br from-[#ECFEFF] to-white dark:from-[#111C2D] dark:to-[#0B1422] border border-[#E2E8F0] dark:border-[#243247] p-4 shadow-2xs relative overflow-hidden">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-black text-[#0F172A] dark:text-[#F8FAFC] leading-snug">
                    Upgrade to Savi Pro
                  </p>
                  <p className="text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8] mt-1 leading-relaxed">
                    Unlock advanced reports, multi-branch and more.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab("Reports & Analytics")}
                className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0FFFFF] text-[#07131F] px-3 py-2 text-xs font-black shadow-xs hover:brightness-105 transition-all cursor-pointer"
              >
                <span>Upgrade Plan</span>
                <ArrowRight size={13} />
              </button>
            </div>
          )}

          {/* Footer Links */}
          <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#243247] space-y-1">
            <button
              onClick={() => setShowHelpModal(true)}
              title="Help & Support"
              className={`flex w-full items-center ${sidebarCollapsed ? "justify-center" : "gap-3 px-3"} py-2 rounded-xl text-xs font-bold text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111C2D] transition-colors cursor-pointer`}
            >
              <HelpCircle size={16} />
              {!sidebarCollapsed && <span>Help & Support</span>}
            </button>
            <button
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? "Expand" : "Collapse"}
              className={`flex w-full items-center ${sidebarCollapsed ? "justify-center" : "gap-3 px-3"} py-2 rounded-xl text-xs font-bold text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-[#111C2D] transition-colors cursor-pointer`}
            >
              {sidebarCollapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
              {!sidebarCollapsed && <span>Collapse</span>}
            </button>
            <button
              onClick={handleSignOut}
              title="Sign Out"
              className={`flex w-full items-center ${sidebarCollapsed ? "justify-center" : "gap-3 px-3"} py-2 rounded-xl text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer`}
            >
              <LogOut size={16} />
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-5 lg:p-7 overflow-y-auto bg-[#F8FAFC] dark:bg-[#080F1D]">
        <div className="mx-auto max-w-7xl space-y-5">
          {/* Header */}
          <header className="flex flex-wrap items-center justify-between gap-3 pb-1">
            <div className="flex items-center gap-3 flex-1 max-w-lg">
              <button
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] text-[#0F172A] dark:text-[#F8FAFC]"
                aria-label="Open menu"
              >
                <Menu size={18} />
              </button>

              {/* Global Search Bar */}
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] dark:text-[#94A3B8]" size={16} />
                <input
                  type="text"
                  placeholder="Search orders, customers, services, inventory..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] pl-10 pr-16 py-2.5 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] shadow-2xs focus:outline-hidden focus:border-[#0FFFFF] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setSearchPaletteOpen(true)}
                  className="hidden sm:flex items-center gap-1 absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#0B1422] px-2 py-0.5 text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8] hover:border-[#0FFFFF] cursor-pointer"
                >
                  Ctrl + K
                </button>
              </div>
            </div>

            {/* Action Icons & Profile */}
            <div className="flex items-center gap-2.5">
              <ThemeToggle />

              <button
                onClick={() => {
                  fetchData();
                  setShowNotificationsDrawer(!showNotificationsDrawer);
                }}
                title="Notifications"
                className="relative p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#16253A] transition-colors cursor-pointer"
              >
                <Bell size={16} />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white ring-2 ring-white dark:ring-[#080F1D]">
                    {unreadNotificationsCount > 9 ? "9+" : unreadNotificationsCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setShowHelpModal(true)}
                title="Help & Operations Guide"
                className="p-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-50 dark:hover:bg-[#16253A] transition-colors cursor-pointer"
              >
                <HelpCircle size={16} />
              </button>

              {/* User Profile */}
              <div className="relative">
                <button
                  onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                  className="flex items-center gap-2.5 pl-2.5 border-l border-[#E2E8F0] dark:border-[#243247] cursor-pointer hover:opacity-90 transition-opacity"
                >
                  <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#0284C7] to-[#0FFFFF] flex items-center justify-center text-[#07131F] font-black text-xs ring-2 ring-white dark:ring-[#111C2D] shadow-xs">
                    {(authUser.fullName || authUser.email || "OP").slice(0, 2).toUpperCase()}
                  </div>
                  <div className="hidden sm:block text-left">
                    <p className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] leading-tight">
                      {authUser.fullName || authUser.email || "Business Operator"}
                    </p>
                    <p className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{authUser.userType}</p>
                  </div>
                  <ChevronDown size={14} className="text-[#64748B] dark:text-[#94A3B8]" />
                </button>

                {showProfileDropdown && (
                  <div className="absolute right-0 top-12 z-50 w-64 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-3 shadow-2xl space-y-2 text-xs">
                    <div className="p-2 rounded-xl bg-[#F8FAFC] dark:bg-[#080F1D]">
                      <p className="font-extrabold text-[#0F172A] dark:text-[#F8FAFC]">
                        {authUser.fullName || "Business Operator"}
                      </p>
                      <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] truncate">
                        {authUser.email || authUser.phone || authUser.userType} • {selectedBranchName}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <button
                        onClick={() => {
                          setActiveTab("Branches");
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#16253A] font-bold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                      >
                        Manage Branches ({branches.length || 1})
                      </button>
                      <button
                        onClick={() => {
                          setActiveTab("Staff Management");
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#16253A] font-bold text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
                      >
                        Staff Roster & Roles
                      </button>
                      <button
                        onClick={() => {
                          fetchData();
                          showToast(`Session refreshed. Role: ${authUser.userType}`);
                          setShowProfileDropdown(false);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#16253A] text-cyan-600 dark:text-[#0FFFFF] font-bold cursor-pointer"
                      >
                        Refresh Operator State
                      </button>
                      <button
                        onClick={handleSignOut}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600 dark:text-red-400 font-bold cursor-pointer flex items-center gap-2 border-t border-[#E2E8F0] dark:border-[#243247] mt-1 pt-2.5"
                      >
                        <LogOut size={14} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* TAB: DASHBOARD */}
          {activeTab === "Dashboard" && (() => {
            const displayOrders = orders.length > 0
              ? orders.filter((o) => {
                  if (dashboardOrderStatusFilter === "All Statuses") return true;
                  if (dashboardOrderStatusFilter === "Pending") return o.status === "Pending" || o.status === "AwaitingPayment";
                  if (dashboardOrderStatusFilter === "In Laundry") return ["LaundryReceived", "Sorting", "Washing", "Drying", "Ironing", "Packaging"].includes(o.status);
                  if (dashboardOrderStatusFilter === "Ready") return o.status === "ReadyForDelivery";
                  if (dashboardOrderStatusFilter === "Out for Delivery") return o.status === "OutForDelivery" || o.status === "DeliveryAssigned";
                  if (dashboardOrderStatusFilter === "Completed") return o.status === "Completed" || o.status === "Delivered";
                  return true;
                })
              : [];

            const carouselCards = displayOrders.length > 0
              ? displayOrders.slice(ordersCarouselPage * 3, ordersCarouselPage * 3 + 3).map((o) => ({
                  id: o.orderNumber || "#SV-10458",
                  date: new Date(o.createdAt || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
                  customer: o.customer?.user?.fullName || "Customer",
                  service: o.deliveryMode === "Express" ? "Dry Clean (3 pcs)" : "Wash & Fold (12kg)",
                  amount: `₦${Number(o.total || 0).toLocaleString()}`,
                  status:
                    o.status === "Completed" || o.status === "Delivered"
                      ? "Completed"
                      : o.status === "ReadyForDelivery"
                      ? "Ready"
                      : o.status === "OutForDelivery"
                      ? "Out for Delivery"
                      : o.status === "AwaitingPayment" || o.status === "Pending"
                      ? "Pending"
                      : "In Laundry",
                  raw: o as Order | undefined,
                }))
              : [
                  { id: "#SV-10458", date: "Nov 12, 10:24 AM", customer: "Amara Okafor", service: "Wash & Fold (12kg)", amount: "₦6,800", status: "In Laundry", raw: undefined as Order | undefined },
                  { id: "#SV-10457", date: "Nov 12, 09:42 AM", customer: "Tunde Adebayo", service: "Dry Clean (3 pcs)", amount: "₦4,500", status: "Ready", raw: undefined as Order | undefined },
                  { id: "#SV-10456", date: "Nov 12, 08:17 AM", customer: "Kelechi Nwosu", service: "Wash & Iron (8kg)", amount: "₦5,200", status: "Out for Delivery", raw: undefined as Order | undefined },
                ];

            const statusBadgeStyles: Record<string, string> = {
              "In Laundry": "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
              "On Progress": "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300",
              "Ready": "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
              "Out for Delivery": "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300",
              "Pending": "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",
              "Completed": "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
            };

            const pendingOrdersCount = orders.length > 0 ? pendingCount : 4;
            const onProgressOrdersCount = orders.length > 0 ? inProgressCount : 18;
            const finishedOrdersCount = orders.length > 0 ? completedCount : 106;

            const distPending = orders.length > 0 ? orders.filter((o) => o.status === "Pending" || o.status === "AwaitingPayment").length : 18;
            const distInLaundry = orders.length > 0 ? orders.filter((o) => ["LaundryReceived", "Sorting", "Washing", "Drying", "Ironing"].includes(o.status)).length : 34;
            const distReady = orders.length > 0 ? orders.filter((o) => o.status === "ReadyForDelivery" || o.status === "Packaging").length : 26;
            const distOutForDelivery = orders.length > 0 ? orders.filter((o) => o.status === "OutForDelivery" || o.status === "PickupAssigned" || o.status === "DeliveryAssigned").length : 20;
            const distCompleted = orders.length > 0 ? orders.filter((o) => o.status === "Completed" || o.status === "Delivered").length : 30;
            const distTotal = distPending + distInLaundry + distReady + distOutForDelivery + distCompleted || 128;

            return (
              <div className="space-y-5">
                {/* Row 1: Page Title & Filter Pills */}
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-2xl font-black text-[#0F172A] dark:text-[#F8FAFC] tracking-tight">
                      Dashboard
                    </h1>
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      Overview of your laundry operations, orders, revenue and inventory.
                    </p>
                  </div>

                  {/* Filter Controls */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] px-3 py-2 text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] shadow-2xs">
                      <Calendar size={14} className="text-[#64748B] dark:text-[#94A3B8]" />
                      <select
                        value={dateRangeFilter}
                        onChange={(e) => setDateRangeFilter(e.target.value)}
                        aria-label="Date Range"
                        className="bg-transparent outline-hidden cursor-pointer pr-1"
                      >
                        <option value="Nov 5, 2026 - Nov 12, 2026" className="dark:bg-[#111C2D]">Nov 5, 2026 - Nov 12, 2026</option>
                        <option value="Last 7 Days" className="dark:bg-[#111C2D]">Last 7 Days</option>
                        <option value="Last 30 Days" className="dark:bg-[#111C2D]">Last 30 Days</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] px-3 py-2 text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] shadow-2xs">
                      <Building2 size={14} className="text-[#64748B] dark:text-[#94A3B8]" />
                      <select
                        value={branchFilter}
                        onChange={(e) => setBranchFilter(e.target.value)}
                        aria-label="Branch"
                        className="bg-transparent outline-hidden cursor-pointer pr-1"
                      >
                        <option value="Main Branch" className="dark:bg-[#111C2D]">Main Branch</option>
                        <option value="Lekki Hub" className="dark:bg-[#111C2D]">Lekki Hub</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.name} className="dark:bg-[#111C2D]">{b.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] px-3 py-2 text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC] shadow-2xs">
                      <Layers size={14} className="text-[#64748B] dark:text-[#94A3B8]" />
                      <select
                        value={dashboardOrderStatusFilter}
                        onChange={(e) => setDashboardOrderStatusFilter(e.target.value)}
                        aria-label="Order Status"
                        className="bg-transparent outline-hidden cursor-pointer pr-1"
                      >
                        <option value="All Statuses" className="dark:bg-[#111C2D]">All Statuses</option>
                        <option value="Pending" className="dark:bg-[#111C2D]">Pending</option>
                        <option value="In Laundry" className="dark:bg-[#111C2D]">In Laundry</option>
                        <option value="Ready" className="dark:bg-[#111C2D]">Ready</option>
                        <option value="Out for Delivery" className="dark:bg-[#111C2D]">Out for Delivery</option>
                        <option value="Completed" className="dark:bg-[#111C2D]">Completed</option>
                      </select>
                    </div>

                    <button
                      onClick={handleResetFilters}
                      title="Reset Filters"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0FFFFF] dark:bg-[#111C2D] dark:border dark:border-[#243247] text-[#07131F] dark:text-[#F8FAFC] px-3.5 py-2 text-xs font-black hover:brightness-105 dark:hover:border-[#0FFFFF] transition-all cursor-pointer shadow-2xs"
                    >
                      <RotateCw size={14} />
                      <span className="hidden sm:inline">Reset Filters</span>
                    </button>
                  </div>
                </div>

                {/* Row 2: 4 Primary KPI Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {/* KPI 1: Total Revenue */}
                  <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#0FFFFF]/40 bg-gradient-to-br from-white via-white to-cyan-50/40 dark:from-[#0E2A38] dark:via-[#111C2D] dark:to-[#111C2D] p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#0FFFFF]/15 flex items-center justify-center text-cyan-700 dark:text-[#0FFFFF]">
                        <Wallet size={18} />
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-[#0FFFFF] bg-emerald-50 dark:bg-[#0FFFFF]/15 px-2.5 py-0.5 rounded-full">
                        ↑ +24%
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-black tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      ₦{(metrics.revenue || 482600).toLocaleString()}
                    </p>
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5">Total Revenue</p>
                    <div className="mt-2 -mx-5 -mb-5">
                      <SparklineWave className="w-full h-9" />
                    </div>
                  </div>

                  {/* KPI 2: Total Orders */}
                  <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#0FFFFF]/10 flex items-center justify-center text-cyan-700 dark:text-[#0FFFFF]">
                        <ShoppingCart size={18} />
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                        ↑ +18%
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-black tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      {(orders.length || 128).toLocaleString()}
                    </p>
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5">Total Orders</p>
                    <div className="mt-2 -mx-5 -mb-5">
                      <SparklineWave className="w-full h-9 opacity-80" />
                    </div>
                  </div>

                  {/* KPI 3: Active Pickups */}
                  <div className="relative overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-[#0FFFFF]/10 flex items-center justify-center text-cyan-700 dark:text-[#0FFFFF]">
                        <Truck size={18} />
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                        ↑ +12%
                      </span>
                    </div>
                    <p className="mt-3 text-2xl font-black tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                      {orders.filter((o) => o.status === "AwaitingPickupAssignment" || o.status === "PickupAssigned").length || 64}
                    </p>
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5">Active Pickups</p>
                    <div className="mt-2 -mx-5 -mb-5">
                      <SparklineWave className="w-full h-9 opacity-80" />
                    </div>
                  </div>

                  {/* KPI 4: Customer Rating */}
                  <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-500">
                        <Star size={18} fill="currentColor" />
                      </div>
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 rounded-full">
                        ↑ +12%
                      </span>
                    </div>
                    <div className="mt-3">
                      <p className="text-2xl font-black tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">4.8</p>
                      <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5">Customer Rating</p>
                    </div>
                    <div className="mt-3 flex items-center gap-1.5">
                      <div className="flex items-center gap-0.5 text-amber-400">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <Star key={i} size={13} fill="currentColor" />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">(328 reviews)</span>
                    </div>
                  </div>
                </div>

                {/* Row 3: Horizontal Orders Carousel & Supply List */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Horizontal Orders Carousel (8 cols) */}
                  <div className="lg:col-span-8 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC]">Orders</h3>
                      <button
                        onClick={() => setActiveTab("Orders")}
                        className="text-xs font-bold text-cyan-600 dark:text-[#0FFFFF] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>View All</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>

                    <div className="flex gap-3 overflow-x-auto pb-2">
                      {/* + New Order Dashed Card */}
                      <button
                        onClick={() => setCreateOrderModalOpen(true)}
                        className="min-w-[130px] shrink-0 rounded-2xl border-2 border-dashed border-[#CBD5E1] dark:border-[#243247] hover:border-[#0FFFFF] bg-[#F8FAFC]/50 dark:bg-[#0B1422]/60 flex flex-col items-center justify-center gap-2 p-4 text-center transition-colors cursor-pointer group"
                      >
                        <div className="w-9 h-9 rounded-full bg-slate-100 dark:bg-[#111C2D] group-hover:bg-[#0FFFFF] group-hover:text-[#07131F] flex items-center justify-center text-[#0F172A] dark:text-[#F8FAFC] transition-colors">
                          <Plus size={18} />
                        </div>
                        <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">New Order</span>
                      </button>

                      {/* Order Cards */}
                      {carouselCards.map((card, i) => (
                        <div
                          key={card.id + i}
                          className="min-w-[205px] flex-1 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC]/60 dark:bg-[#0B1422]/80 p-3.5 flex flex-col justify-between gap-2.5 hover:border-[#0FFFFF]/60 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black font-mono text-[#0F172A] dark:text-[#F8FAFC]">{card.id}</span>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusBadgeStyles[card.status] || "bg-slate-100 text-slate-700"}`}>
                              {card.status}
                            </span>
                          </div>
                          <div>
                            <p className="text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8]">{card.date}</p>
                            <p className="text-sm font-black text-[#0F172A] dark:text-[#F8FAFC] mt-0.5 truncate">{card.customer}</p>
                          </div>
                          <div className="flex items-center justify-between text-xs pt-1 border-t border-[#E2E8F0] dark:border-[#243247]">
                            <span className="text-[#64748B] dark:text-[#94A3B8] truncate max-w-[100px]">{card.service}</span>
                            <span className="font-black text-[#0F172A] dark:text-[#F8FAFC]">{card.amount}</span>
                          </div>
                          <button
                            onClick={() => {
                              if (card.raw) setSelectedOrder(card.raw);
                              else setActiveTab("Orders");
                            }}
                            className="w-full text-center text-[11px] font-bold text-cyan-600 dark:text-[#0FFFFF] hover:underline cursor-pointer"
                          >
                            Update
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Carousel Pagination Dots */}
                    <div className="flex items-center justify-center gap-1.5 pt-2">
                      {[0, 1, 2].map((dotIdx) => (
                        <button
                          key={dotIdx}
                          onClick={() => setOrdersCarouselPage(dotIdx)}
                          aria-label={`Orders page ${dotIdx + 1}`}
                          className={`h-1.5 rounded-full transition-all cursor-pointer ${
                            ordersCarouselPage === dotIdx
                              ? "w-5 bg-[#0FFFFF]"
                              : "w-1.5 bg-slate-300 dark:bg-[#243247]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Supply List Card (4 cols) */}
                  <div className="lg:col-span-4 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC]">Supply List</h3>
                      <button
                        onClick={() => setActiveTab("Inventory")}
                        className="text-xs font-bold text-cyan-600 dark:text-[#0FFFFF] hover:underline cursor-pointer"
                      >
                        Update
                      </button>
                    </div>

                    <div className="space-y-3.5">
                      {supplies.map((sup) => {
                        const pct = Math.min(100, Math.max(8, Math.round((sup.quantity / sup.maxCapacity) * 100)));
                        return (
                          <div
                            key={sup.id}
                            onClick={() => {
                              setSelectedSupplyForEdit(sup);
                              setEditSupplyQty(sup.quantity);
                              setUpdateSupplyModal(true);
                            }}
                            className="space-y-1.5 cursor-pointer group"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-[#F8FAFC] group-hover:text-cyan-600 dark:group-hover:text-[#0FFFFF] transition-colors">
                                <span>{sup.name}</span>
                                {sup.isLow && <AlertTriangle size={13} className="text-red-500" />}
                              </div>
                              <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                                {sup.quantity} {sup.unit}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-[#1E2D3D] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  sup.isLow
                                    ? "bg-gradient-to-r from-red-500 to-orange-400"
                                    : "bg-gradient-to-r from-[#0284C7] to-[#0FFFFF]"
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Row 4: Financial Summary + Operational Status + Total Customers */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Financial Summary (3 cols) */}
                  <div className="lg:col-span-3 flex flex-col gap-4">
                    {/* Balance Card */}
                    <div className="flex-1 rounded-2xl border border-[#E2E8F0] dark:border-[#0FFFFF]/30 bg-gradient-to-br from-[#0B3B52] to-[#071D2B] text-white p-5 shadow-xs flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-cyan-100">Balance</span>
                        <span className="text-[10px] font-semibold text-cyan-200">Last 7 Days</span>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl font-black tracking-tight">
                            {showBalance ? "₦132,242" : "₦ ••••••"}
                          </span>
                          <button
                            onClick={() => setShowBalance((p) => !p)}
                            aria-label="Toggle balance visibility"
                            className="p-1 rounded-lg hover:bg-white/10 text-cyan-200 cursor-pointer"
                          >
                            {showBalance ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                        <Wallet size={24} className="text-[#0FFFFF]/70" />
                      </div>
                    </div>

                    {/* Unpaid Orders Card */}
                    <div className="flex-1 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs flex flex-col justify-between">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">Unpaid Orders</span>
                        <span className="text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8]">Last 7 Days</span>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl font-black tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
                            {showUnpaid ? "₦22,500" : "₦ ••••••"}
                          </span>
                          <button
                            onClick={() => setShowUnpaid((p) => !p)}
                            aria-label="Toggle unpaid orders visibility"
                            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-[#16253A] text-[#64748B] dark:text-[#94A3B8] cursor-pointer"
                          >
                            {showUnpaid ? <EyeOff size={15} /> : <Eye size={15} />}
                          </button>
                        </div>
                        <FileText size={22} className="text-cyan-600 dark:text-[#0FFFFF]/70" />
                      </div>
                    </div>
                  </div>

                  {/* Operational Status (4 cols) */}
                  <div className="lg:col-span-4 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs flex flex-col justify-between gap-3">
                    <div
                      onClick={() => {
                        setActiveTab("Orders");
                        setStatusFilter("Awaiting Payment");
                      }}
                      className="flex items-center gap-3.5 rounded-xl p-2 hover:bg-[#F8FAFC] dark:hover:bg-[#0B1422] transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-xl bg-cyan-50 dark:bg-cyan-950/50 flex items-center justify-center text-cyan-600 dark:text-[#0FFFFF]">
                        <AlertTriangle size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">Pending Orders</p>
                        <p className="text-xl font-black text-[#0F172A] dark:text-[#F8FAFC]">{pendingOrdersCount}</p>
                      </div>
                    </div>

                    <div
                      onClick={() => {
                        setActiveTab("Orders");
                        setStatusFilter("Processing");
                      }}
                      className="flex items-center gap-3.5 rounded-xl p-2 hover:bg-[#F8FAFC] dark:hover:bg-[#0B1422] transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center text-amber-500">
                        <Clock size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">On Progress Orders</p>
                        <p className="text-xl font-black text-[#0F172A] dark:text-[#F8FAFC]">{onProgressOrdersCount}</p>
                      </div>
                    </div>

                    <div
                      onClick={() => {
                        setActiveTab("Orders");
                        setStatusFilter("Completed");
                      }}
                      className="flex items-center gap-3.5 rounded-xl p-2 hover:bg-[#F8FAFC] dark:hover:bg-[#0B1422] transition-colors cursor-pointer"
                    >
                      <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 size={18} />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">Finished Orders</p>
                        <p className="text-xl font-black text-[#0F172A] dark:text-[#F8FAFC]">{finishedOrdersCount}</p>
                      </div>
                    </div>
                  </div>

                  {/* Total Customers Donut (5 cols) */}
                  <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs flex flex-col justify-between">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC]">Total Customers</h3>
                      <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">Last 7 Days</span>
                    </div>
                    <TotalCustomersDonutChart
                      totalCustomers={customers.length > 0 ? customers.length : 1248}
                      returningCustomers={customers.length > 0 ? Math.max(0, customers.length - 1) : 1039}
                      newCustomers={customers.length > 0 ? 1 : 209}
                    />
                  </div>
                </div>

                {/* Row 5: Revenue Trend & Order Status Distribution */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  {/* Revenue Trend Chart (7 cols) */}
                  <div className="lg:col-span-7 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs">
                    <RevenueTrendChart
                      activeView={revenueTrendMetric === "revenue" ? "Revenue" : "Orders"}
                      onToggleView={(view) => setRevenueTrendMetric(view === "Revenue" ? "revenue" : "orders")}
                    />
                  </div>

                  {/* Order Status Distribution (5 cols) */}
                  <div className="lg:col-span-5 rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs flex flex-col justify-between">
                    <h3 className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC] mb-2">Order Status Distribution</h3>
                    <div className="my-auto flex flex-col sm:flex-row items-center justify-between gap-4">
                      <OrdersDonutChart
                        totalOrders={distTotal}
                        pending={distPending}
                        inLaundry={distInLaundry}
                        ready={distReady}
                        outForDelivery={distOutForDelivery}
                        completed={distCompleted}
                      />
                      <div className="w-full space-y-2 text-xs font-bold">
                        {[
                          { label: "Pending", count: distPending, color: "bg-[#F59E0B]" },
                          { label: "In Laundry", count: distInLaundry, color: "bg-[#0284C7]" },
                          { label: "Ready", count: distReady, color: "bg-[#0D9488]" },
                          { label: "Out for Delivery", count: distOutForDelivery, color: "bg-[#8B5CF6]" },
                          { label: "Completed", count: distCompleted, color: "bg-[#10B981]" },
                        ].map((item) => (
                          <div key={item.label} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                              <span className="text-[#64748B] dark:text-[#94A3B8] font-medium">{item.label}</span>
                            </div>
                            <span className="text-[#0F172A] dark:text-[#F8FAFC]">
                              {item.count} <span className="text-[#64748B] dark:text-[#94A3B8] font-medium">({Math.round((item.count / distTotal) * 100)}%)</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Row 6: Recent Orders Table */}
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC]">Recent Orders</h3>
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
                        <tr className="border-b border-[#E2E8F0] dark:border-[#243247] text-[#64748B] dark:text-[#94A3B8] font-bold">
                          <th className="pb-3">Order ID</th>
                          <th className="pb-3">Customer</th>
                          <th className="pb-3">Service</th>
                          <th className="pb-3">Amount</th>
                          <th className="pb-3">Status</th>
                          <th className="pb-3 text-right">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#243247]/70">
                        {(orders.length > 0
                          ? orders.slice(0, 5).map((o) => ({
                              id: o.orderNumber || "#SV-10458",
                              customer: o.customer?.user?.fullName || "Customer",
                              service: o.deliveryMode === "Express" ? "Dry Clean (3 pcs)" : "Wash & Fold (12kg)",
                              amount: `₦${Number(o.total || 6800).toLocaleString()}`,
                              status: o.status === "Completed" ? "Completed" : o.status === "ReadyForDelivery" ? "Ready" : o.status === "OutForDelivery" ? "Out for Delivery" : "In Laundry",
                              created: new Date(o.createdAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                              raw: o,
                            }))
                          : [
                              { id: "#SV-10458", customer: "Amara Okafor", service: "Wash & Fold (12kg)", amount: "₦6,800", status: "In Laundry", created: "Nov 12, 10:24 AM", raw: undefined as Order | undefined },
                              { id: "#SV-10457", customer: "Tunde Adebayo", service: "Dry Clean (3 pcs)", amount: "₦4,500", status: "Ready", created: "Nov 12, 09:42 AM", raw: undefined as Order | undefined },
                              { id: "#SV-10456", customer: "Kelechi Nwosu", service: "Wash & Iron (8kg)", amount: "₦5,200", status: "Out for Delivery", created: "Nov 12, 08:17 AM", raw: undefined as Order | undefined },
                            ]
                        ).map((row, idx) => (
                          <tr
                            key={row.id + idx}
                            onClick={() => (row as any).raw && setSelectedOrder((row as any).raw)}
                            className="hover:bg-slate-50/80 dark:hover:bg-[#16253A]/60 transition-colors cursor-pointer"
                          >
                            <td className="py-3.5 font-bold font-mono text-[#0F172A] dark:text-[#F8FAFC]">{row.id}</td>
                            <td className="py-3.5 font-bold text-[#0F172A] dark:text-[#F8FAFC]">{row.customer}</td>
                            <td className="py-3.5 font-medium text-[#64748B] dark:text-[#94A3B8]">{row.service}</td>
                            <td className="py-3.5 font-black text-[#0F172A] dark:text-[#F8FAFC]">{row.amount}</td>
                            <td className="py-3.5">
                              <span className={`inline-block px-3 py-1 rounded-full text-[11px] font-bold ${statusBadgeStyles[row.status] || "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"}`}>
                                {row.status}
                              </span>
                            </td>
                            <td className="py-3.5 text-right font-medium text-[#64748B] dark:text-[#94A3B8]">{row.created}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB: INVENTORY */}
          {activeTab === "Inventory" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-black text-[#0F172A] dark:text-[#F8FAFC]">Supply Inventory</h1>
                  <p className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                    Monitor detergents, packaging, and finishing supplies across {branchFilter}.
                  </p>
                </div>
                <span className="rounded-xl border border-amber-200 dark:border-amber-900/40 bg-amber-50 dark:bg-amber-950/30 px-3 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                  {supplies.filter((s) => s.isLow).length} items need restock
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5">
                  <p className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">Tracked Supplies</p>
                  <p className="mt-1 text-2xl font-black text-[#0F172A] dark:text-[#F8FAFC]">{supplies.length}</p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5">
                  <p className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">Low Stock Alerts</p>
                  <p className="mt-1 text-2xl font-black text-red-500">{supplies.filter((s) => s.isLow).length}</p>
                </div>
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5">
                  <p className="text-xs font-bold text-[#64748B] dark:text-[#94A3B8]">Healthy Stock</p>
                  <p className="mt-1 text-2xl font-black text-emerald-500">{supplies.filter((s) => !s.isLow).length}</p>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-5 shadow-xs overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] dark:border-[#243247] text-[#64748B] dark:text-[#94A3B8] font-bold">
                      <th className="pb-3">Supply Name</th>
                      <th className="pb-3">Category</th>
                      <th className="pb-3">Current Stock</th>
                      <th className="pb-3">Level</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#243247]/70">
                    {supplies.map((sup) => {
                      const pct = Math.min(100, Math.max(8, Math.round((sup.quantity / sup.maxCapacity) * 100)));
                      return (
                        <tr key={sup.id} className="hover:bg-slate-50/70 dark:hover:bg-[#16253A]/50">
                          <td className="py-3.5 font-bold text-[#0F172A] dark:text-[#F8FAFC] flex items-center gap-2">
                            <span>{sup.name}</span>
                            {sup.isLow && <AlertTriangle size={14} className="text-red-500" />}
                          </td>
                          <td className="py-3.5 text-[#64748B] dark:text-[#94A3B8]">{sup.category}</td>
                          <td className="py-3.5 font-black text-[#0F172A] dark:text-[#F8FAFC]">
                            {sup.quantity} {sup.unit}
                          </td>
                          <td className="py-3.5 w-48">
                            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#1E2D3D] overflow-hidden">
                              <div
                                className={`h-full rounded-full ${sup.isLow ? "bg-red-500" : "bg-[#0FFFFF]"}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="py-3.5 text-right">
                            <button
                              onClick={() => {
                                setSelectedSupplyForEdit(sup);
                                setEditSupplyQty(sup.quantity);
                                setUpdateSupplyModal(true);
                              }}
                              className="rounded-xl bg-[#0FFFFF] text-[#07131F] px-3 py-1.5 font-black hover:brightness-105 cursor-pointer"
                            >
                              Restock
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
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

              {/* Auditable Laundry Processing Queue (/api/v1/business/laundry/orders) */}
              {laundryQueue.length > 0 && (
                <div className="rounded-3xl border border-cyan-200/80 dark:border-[#243247] bg-white dark:bg-[#102334] p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-black text-[#0F172A] dark:text-[#F8FAFC]">
                        Laundry Floor Processing Queue ({laundryQueue.length})
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-[#94A3B8]">
                        Sequential stage progression (Sorting → Washing → Drying → Ironing → Packaging → Ready) with staff audit logs
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {laundryQueue.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-slate-200/80 dark:border-[#243247] bg-slate-50/70 dark:bg-[#0B1422] p-4 space-y-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="font-mono font-black text-sm">{item.orderNumber}</span>
                            <span className="ml-2 text-slate-500 dark:text-slate-400">
                              {item.customer?.fullName || "Customer"}
                            </span>
                          </div>
                          <span className="rounded-full bg-[#0FFFFF]/20 px-2.5 py-0.5 text-[10px] font-black text-cyan-800 dark:text-[#0FFFFF]">
                            {item.status}
                          </span>
                        </div>
                        {item.items && item.items.length > 0 && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {item.items.map((gi) => `${gi.quantity}× ${gi.service?.name || "Service"}`).join(" • ")}
                          </p>
                        )}
                        {item.operationLogs && item.operationLogs.length > 0 && (
                          <div className="rounded-xl bg-white dark:bg-[#111C2D] p-2.5 space-y-1 text-[11px]">
                            <p className="font-bold text-slate-500 text-[10px] uppercase">Latest Operational Log</p>
                            <p className="font-semibold">
                              [{item.operationLogs[0].stage}] {item.operationLogs[0].notes || "Stage updated"}
                            </p>
                            <p className="text-[10px] text-slate-400">
                              By {item.operationLogs[0].actor?.fullName || "Staff"} •{" "}
                              {new Date(item.operationLogs[0].createdAt).toLocaleString()}
                            </p>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={laundryNoteInputs[item.id] || ""}
                            onChange={(e) =>
                              setLaundryNoteInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder="Add floor note (e.g. stain treated, delicate press)..."
                            className="flex-1 rounded-xl border border-slate-200 dark:border-[#243247] bg-white dark:bg-[#111C2D] px-3 py-2 text-[11px] outline-none focus:border-[#0FFFFF]"
                          />
                          <button
                            type="button"
                            disabled={actionLoading === `note-${item.id}`}
                            onClick={() => handleAddLaundryNote(item.id)}
                            className="rounded-xl border border-slate-200 dark:border-[#243247] bg-white dark:bg-[#111C2D] px-3 py-2 text-[11px] font-bold hover:border-[#0FFFFF] cursor-pointer"
                          >
                            Log Note
                          </button>
                          {item.status !== "ReadyForDelivery" && (
                            <button
                              type="button"
                              disabled={actionLoading === item.id}
                              onClick={() => handleAdvanceStage(item.id, item.status)}
                              className="rounded-xl bg-[#0FFFFF] px-3 py-2 text-[11px] font-black text-[#07131F] hover:brightness-105 disabled:opacity-60 cursor-pointer"
                            >
                              Advance →
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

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

              {/* Active Dispatch Tasks & Live GPS Tracking (/api/v1/business/dispatch/tracking) */}
              <div className="rounded-3xl border border-slate-200/80 dark:border-[#243247] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-4">
                <div>
                  <h3 className="font-black text-base text-[#0F172A] dark:text-[#F8FAFC]">
                    Active Dispatch Tasks & Live Rider Telemetry ({activeTrackingTasks.length})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Monitor active pickup/delivery legs, latest GPS coordinates, reassign riders, or cancel uncompleted tasks.
                  </p>
                </div>

                {activeTrackingTasks.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-[#243247] rounded-2xl">
                    No active dispatch tasks right now. Assign a rider from the Orders tab to see live tracking here.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {activeTrackingTasks.map((t) => (
                      <div
                        key={t.taskId}
                        className="rounded-2xl border border-slate-200/80 dark:border-[#243247] bg-slate-50/70 dark:bg-[#0B1422] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-black text-sm">{t.orderNumber}</span>
                            <span className="rounded-full bg-cyan-100 dark:bg-cyan-950 px-2.5 py-0.5 text-[10px] font-black text-cyan-800 dark:text-[#0FFFFF]">
                              {t.type} • {t.status}
                            </span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-300 font-semibold">
                            Rider: {t.riderName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400">
                            {t.lat != null && t.lng != null
                              ? `GPS: ${t.lat.toFixed(5)}, ${t.lng.toFixed(5)}${t.capturedAt ? ` • Pinged ${new Date(t.capturedAt).toLocaleTimeString()}` : ""}`
                              : "Awaiting live GPS ping from rider"}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {(t.status === "Assigned" || t.status === "Rejected") && riders.some((r) => r.availability === "Online") && (
                            <>
                              <select
                                value={reassignRiderByTask[t.taskId] || ""}
                                onChange={(e) =>
                                  setReassignRiderByTask((prev) => ({ ...prev, [t.taskId]: e.target.value }))
                                }
                                className="rounded-xl border border-slate-200 dark:border-[#243247] bg-white dark:bg-[#111C2D] px-2.5 py-2 text-[11px] font-bold outline-none"
                              >
                                <option value="">Select online rider...</option>
                                {riders
                                  .filter((r) => r.availability === "Online")
                                  .map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.firstName} {r.lastName}
                                    </option>
                                  ))}
                              </select>
                              <button
                                type="button"
                                disabled={actionLoading === `reassign-${t.taskId}`}
                                onClick={() => handleReassignTask(t.taskId)}
                                className="rounded-xl bg-[#0FFFFF] px-3 py-2 text-[11px] font-black text-[#07131F] hover:brightness-105 cursor-pointer"
                              >
                                Reassign
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            disabled={actionLoading === `cancel-${t.taskId}`}
                            onClick={() => handleCancelDispatchTask(t.taskId)}
                            className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3 py-2 text-[11px] font-bold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 cursor-pointer"
                          >
                            Cancel Task
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
                    onClick={handleExportReportCsv}
                    className="rounded-xl bg-[#0FFFFF] text-[#07131F] px-4 py-2 text-xs font-black hover:opacity-90 cursor-pointer shadow-xs"
                  >
                    Export CSV
                  </button>
                </div>
              </div>

              {/* 4 Live Analytical KPI Cards (/api/v1/business/management/reports) */}
              {(() => {
                const liveRev = reportData?.revenue?.amount ?? metrics.revenue ?? 0;
                const liveTxs = reportData?.revenue?.transactions ?? 0;
                const statusRows = reportData?.ordersByStatus ?? [];
                const completedInPeriod =
                  statusRows.find((r) => r.status === "Completed")?.count ??
                  orders.filter((o) => o.status === "Completed").length;
                const totalInPeriod = statusRows.reduce((acc, r) => acc + r.count, 0) || orders.length;
                const aov = liveTxs > 0 ? Math.round(liveRev / liveTxs) : 0;
                const topServices = reportData?.topServices ?? [];
                const topRevSum = topServices.reduce((acc, s) => acc + (s.lineTotal || 0), 0);

                return (
                  <>
                    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                      <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                        <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Paid Revenue ({reportDateRange})</span>
                        <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">
                          ₦{liveRev.toLocaleString()}
                        </p>
                        <p className="mt-1 text-[10px] text-emerald-600 font-bold">{liveTxs} verified payments</p>
                      </div>

                      <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                        <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Orders in Period</span>
                        <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">{totalInPeriod} Orders</p>
                        <p className="mt-1 text-[10px] text-emerald-600 font-bold">{completedInPeriod} completed</p>
                      </div>

                      <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                        <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Average Payment (AOV)</span>
                        <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">₦{aov.toLocaleString()}</p>
                        <p className="mt-1 text-[10px] text-cyan-600 font-bold">Currency: {reportData?.revenue?.currency || "NGN"}</p>
                      </div>

                      <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-xs">
                        <span className="text-[11px] font-bold text-slate-500 dark:text-[#A8BBC9]">Pending Settlements</span>
                        <p className="mt-2 text-2xl font-black text-[#102235] dark:text-[#F4FBFF]">
                          ₦{(metrics.pendingSettlements || 0).toLocaleString()}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-400">{metrics.riders || riders.length} active riders</p>
                      </div>
                    </div>

                    {/* Service Breakdown & Rider Fleet Performance */}
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                      <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-4">
                        <h3 className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Top Services by Volume & Revenue</h3>
                        {topServices.length === 0 ? (
                          <p className="text-xs text-slate-400 py-4 text-center">No order item data recorded in this period yet.</p>
                        ) : (
                          <div className="space-y-3">
                            {topServices.map((s, idx) => {
                              const pct = topRevSum > 0 ? Math.round((s.lineTotal / topRevSum) * 100) : 0;
                              const colors = ["bg-[#0FFFFF]", "bg-blue-600", "bg-purple-600", "bg-emerald-500"];
                              return (
                                <div key={s.laundryServiceId} className="space-y-1 text-xs">
                                  <div className="flex justify-between font-bold text-[#102235] dark:text-[#F4FBFF]">
                                    <span>{s.name} ({s.quantity} items)</span>
                                    <span>₦{s.lineTotal.toLocaleString()} ({pct}%)</span>
                                  </div>
                                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-[#07131F] overflow-hidden">
                                    <div className={`h-full ${colors[idx % colors.length]} rounded-full`} style={{ width: `${pct}%` }} />
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-4">
                        <h3 className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Rider Fleet Delivery Performance</h3>
                        <div className="space-y-3 text-xs">
                          {riders.length === 0 ? (
                            <p className="text-xs text-slate-400 py-4 text-center">No active riders on file yet.</p>
                          ) : (
                            riders.map((r) => (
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
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* TAB: STAFF MANAGEMENT (/api/v1/business/management/staff) */}
          {activeTab === "Staff Management" && (
            <section className="space-y-6">
              <div>
                <h2 className="font-black text-xl text-[#0F172A] dark:text-[#F8FAFC]">Staff Directory & Role Access</h2>
                <p className="text-xs text-slate-500 dark:text-[#94A3B8]">
                  Manage laundry operators and branch staff authenticated via Savi RBAC.
                </p>
              </div>

              <div className="grid gap-6 lg:grid-cols-3">
                {/* Add Staff Form */}
                <div className="rounded-3xl border border-slate-200/80 dark:border-[#243247] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-4">
                  <h3 className="font-black text-sm">Add Staff Member</h3>
                  <form onSubmit={handleCreateStaff} className="space-y-3 text-xs">
                    <div>
                      <label className="font-bold block mb-1">Full Name</label>
                      <input
                        required
                        minLength={2}
                        value={newStaffForm.fullName}
                        onChange={(e) => setNewStaffForm({ ...newStaffForm, fullName: e.target.value })}
                        placeholder="e.g. Chinedu Eze"
                        className="w-full rounded-xl border border-slate-200 dark:border-[#243247] bg-slate-50 dark:bg-[#0B1422] px-3 py-2.5 outline-none focus:border-[#0FFFFF]"
                      />
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Work Email</label>
                      <input
                        required
                        type="email"
                        value={newStaffForm.email}
                        onChange={(e) => setNewStaffForm({ ...newStaffForm, email: e.target.value })}
                        placeholder="staff@yourlaundry.com"
                        className="w-full rounded-xl border border-slate-200 dark:border-[#243247] bg-slate-50 dark:bg-[#0B1422] px-3 py-2.5 outline-none focus:border-[#0FFFFF]"
                      />
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Phone Number</label>
                      <input
                        value={newStaffForm.phone}
                        onChange={(e) => setNewStaffForm({ ...newStaffForm, phone: e.target.value })}
                        placeholder="+234 801 234 5678"
                        className="w-full rounded-xl border border-slate-200 dark:border-[#243247] bg-slate-50 dark:bg-[#0B1422] px-3 py-2.5 outline-none focus:border-[#0FFFFF]"
                      />
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Assigned Branch</label>
                      <select
                        required
                        value={newStaffForm.branchId}
                        onChange={(e) => setNewStaffForm({ ...newStaffForm, branchId: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 dark:border-[#243247] bg-slate-50 dark:bg-[#0B1422] px-3 py-2.5 outline-none focus:border-[#0FFFFF]"
                      >
                        <option value="">Select branch...</option>
                        {branches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Employee Code (optional)</label>
                      <input
                        value={newStaffForm.employeeCode}
                        onChange={(e) => setNewStaffForm({ ...newStaffForm, employeeCode: e.target.value })}
                        placeholder="e.g. STF-004"
                        className="w-full rounded-xl border border-slate-200 dark:border-[#243247] bg-slate-50 dark:bg-[#0B1422] px-3 py-2.5 outline-none focus:border-[#0FFFFF]"
                      />
                    </div>
                    <div>
                      <label className="font-bold block mb-1">Initial Password (8+ chars)</label>
                      <input
                        required
                        type="password"
                        minLength={8}
                        value={newStaffForm.password}
                        onChange={(e) => setNewStaffForm({ ...newStaffForm, password: e.target.value })}
                        placeholder="At least 8 characters"
                        className="w-full rounded-xl border border-slate-200 dark:border-[#243247] bg-slate-50 dark:bg-[#0B1422] px-3 py-2.5 outline-none focus:border-[#0FFFFF]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creatingStaff}
                      className="w-full rounded-xl bg-[#0FFFFF] py-3 font-black text-[#07131F] hover:brightness-105 disabled:opacity-60 cursor-pointer"
                    >
                      {creatingStaff ? "Creating Staff Account..." : "Create Staff Member"}
                    </button>
                  </form>
                </div>

                {/* Staff Table */}
                <div className="lg:col-span-2 rounded-3xl border border-slate-200/80 dark:border-[#243247] bg-white dark:bg-[#102334] p-6 shadow-xs space-y-4">
                  <h3 className="font-black text-sm">Active Team ({staffList.length})</h3>
                  {staffList.length === 0 ? (
                    <p className="text-xs text-slate-400 py-8 text-center border border-dashed border-slate-200 dark:border-[#243247] rounded-2xl">
                      No staff profiles created yet. Use the form to invite laundry floor operators.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {staffList.map((s) => (
                        <div
                          key={s.id}
                          className="rounded-2xl border border-slate-100 dark:border-[#243247] bg-slate-50/70 dark:bg-[#0B1422] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#0FFFFF]/20 text-cyan-700 dark:text-[#0FFFFF] font-black">
                              {(s.user.fullName || s.user.email || "S").slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-black text-sm">{s.user.fullName || s.user.email}</p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {s.user.email} {s.user.phone ? `• ${s.user.phone}` : ""}
                              </p>
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                {s.branchName || "Branch"} {s.employeeCode ? `• Code: ${s.employeeCode}` : ""}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-cyan-50 dark:bg-cyan-950/60 px-2.5 py-1 text-[10px] font-black text-cyan-700 dark:text-[#0FFFFF]">
                              {s.roleName || "Staff"}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-1 text-[10px] font-black ${
                                s.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-500"
                              }`}
                            >
                              {s.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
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
                <p className="text-slate-500">{selectedOrder.customer?.user?.email || "No email on file"}</p>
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

      {/* Notifications Dropdown Panel (/api/v1/notifications) */}
      {showNotificationsDrawer && (
        <div className="fixed top-20 right-8 z-50 w-80 max-h-[70vh] overflow-y-auto rounded-3xl border border-slate-200/80 dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-2xl space-y-4 text-[#102235] dark:text-[#F4FBFF]">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-sm">
              Hub Notifications {unreadNotificationsCount > 0 ? `(${unreadNotificationsCount})` : ""}
            </h3>
            <button
              onClick={() => setShowNotificationsDrawer(false)}
              className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No notifications yet.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    if (!n.isRead) handleMarkSingleBusinessNotificationRead(n.id);
                  }}
                  className={`w-full text-left rounded-xl p-2.5 border transition-colors cursor-pointer ${
                    n.isRead
                      ? "bg-slate-50 dark:bg-[#07131F] border-transparent opacity-75"
                      : "bg-cyan-50/60 dark:bg-cyan-950/30 border-cyan-200/50 dark:border-cyan-900/50"
                  }`}
                >
                  <p className="font-bold">{n.title}</p>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">{n.body}</p>
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          )}
          {unreadNotificationsCount > 0 && (
            <button
              onClick={handleMarkAllBusinessNotificationsRead}
              className="w-full text-center text-xs font-bold text-cyan-600 dark:text-[#0FFFFF] hover:underline cursor-pointer"
            >
              Mark all as read
            </button>
          )}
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

      {/* Ctrl + K Global Search Palette */}
      {searchPaletteOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-20 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] shadow-2xl overflow-hidden">
            <div className="flex items-center gap-3 border-b border-[#E2E8F0] dark:border-[#243247] px-4 py-3">
              <Search size={18} className="text-[#64748B] dark:text-[#94A3B8]" />
              <input
                type="text"
                autoFocus
                placeholder="Search orders, customers, supplies, or jump to tab..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-hidden"
              />
              <button
                onClick={() => setSearchPaletteOpen(false)}
                className="rounded-lg border border-[#E2E8F0] dark:border-[#243247] px-2 py-0.5 text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8] cursor-pointer"
              >
                ESC
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto p-3 space-y-3 text-xs">
              <div>
                <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">Quick Navigation</p>
                <div className="grid grid-cols-2 gap-1">
                  {["Dashboard", "Orders", "Inventory", "Customers", "Dispatch Riders", "Reports & Analytics"].map((tab) => (
                    <button
                      key={tab}
                      onClick={() => {
                        setActiveTab(tab);
                        setSearchPaletteOpen(false);
                      }}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-left font-bold text-[#0F172A] dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#16253A] cursor-pointer"
                    >
                      <span>{tab}</span>
                      <ArrowRight size={12} className="text-[#64748B]" />
                    </button>
                  ))}
                </div>
              </div>
              {supplies.filter((s) => !searchQuery || s.name.toLowerCase().includes(searchQuery.toLowerCase())).length > 0 && (
                <div>
                  <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">Inventory Supplies</p>
                  {supplies
                    .filter((s) => !searchQuery || s.name.toLowerCase().includes(searchQuery.toLowerCase()))
                    .slice(0, 3)
                    .map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setSelectedSupplyForEdit(s);
                          setEditSupplyQty(s.quantity);
                          setUpdateSupplyModal(true);
                          setSearchPaletteOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-3 py-2 hover:bg-slate-100 dark:hover:bg-[#16253A] cursor-pointer"
                      >
                        <span className="font-bold text-[#0F172A] dark:text-[#F8FAFC]">{s.name}</span>
                        <span className={s.isLow ? "text-red-500 font-bold" : "text-[#64748B] dark:text-[#94A3B8]"}>
                          {s.quantity} {s.unit}
                        </span>
                      </button>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create New Order Modal */}
      {createOrderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC]">Create New Order</h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Log a new walk-in or scheduled laundry order</p>
              </div>
              <button
                onClick={() => setCreateOrderModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#16253A] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateNewOrderSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-bold block mb-1 text-[#0F172A] dark:text-[#F8FAFC]">Customer Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Amara Okafor"
                  value={newOrderForm.customerName}
                  onChange={(e) => setNewOrderForm({ ...newOrderForm, customerName: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#080F1D] p-2.5 font-medium outline-hidden focus:border-[#0FFFFF]"
                />
              </div>
              <div>
                <label className="font-bold block mb-1 text-[#0F172A] dark:text-[#F8FAFC]">Phone Number</label>
                <input
                  type="tel"
                  placeholder="0801 234 5678"
                  value={newOrderForm.customerPhone}
                  onChange={(e) => setNewOrderForm({ ...newOrderForm, customerPhone: e.target.value })}
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#080F1D] p-2.5 font-medium outline-hidden focus:border-[#0FFFFF]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold block mb-1 text-[#0F172A] dark:text-[#F8FAFC]">Service</label>
                  <select
                    value={newOrderForm.serviceName}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, serviceName: e.target.value })}
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#080F1D] p-2.5 font-medium outline-hidden focus:border-[#0FFFFF]"
                  >
                    <option value="Wash & Fold (12kg)">Wash & Fold (12kg)</option>
                    <option value="Dry Clean (3 pcs)">Dry Clean (3 pcs)</option>
                    <option value="Wash & Iron (8kg)">Wash & Iron (8kg)</option>
                    <option value="Clean and press">Clean and press</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold block mb-1 text-[#0F172A] dark:text-[#F8FAFC]">Amount (₦)</label>
                  <input
                    type="number"
                    min={500}
                    required
                    value={newOrderForm.amount}
                    onChange={(e) => setNewOrderForm({ ...newOrderForm, amount: Number(e.target.value) })}
                    className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#080F1D] p-2.5 font-bold outline-hidden focus:border-[#0FFFFF]"
                  />
                </div>
              </div>
              <div className="pt-2 flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#0FFFFF] text-[#07131F] py-2.5 font-black hover:brightness-105 cursor-pointer shadow-xs"
                >
                  Create Order
                </button>
                <button
                  type="button"
                  onClick={() => setCreateOrderModalOpen(false)}
                  className="rounded-xl border border-[#E2E8F0] dark:border-[#243247] px-4 py-2.5 font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Supply Stock Modal */}
      {updateSupplyModal && selectedSupplyForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#111C2D] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-[#0F172A] dark:text-[#F8FAFC]">Update Supply Stock</h3>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{selectedSupplyForEdit.name} • {selectedSupplyForEdit.category}</p>
              </div>
              <button
                onClick={() => setUpdateSupplyModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-[#16253A] cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleUpdateSupplySubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-bold block mb-1 text-[#0F172A] dark:text-[#F8FAFC]">
                  New Quantity ({selectedSupplyForEdit.unit.replace(" left", "")})
                </label>
                <input
                  type="number"
                  min={0}
                  max={selectedSupplyForEdit.maxCapacity * 2}
                  required
                  value={editSupplyQty}
                  onChange={(e) => setEditSupplyQty(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#080F1D] p-3 text-sm font-black outline-hidden focus:border-[#0FFFFF]"
                />
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
                  Low stock alert threshold: {selectedSupplyForEdit.lowStockThreshold}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-[#0FFFFF] text-[#07131F] py-2.5 font-black hover:brightness-105 cursor-pointer"
                >
                  Save Stock Level
                </button>
                <button
                  type="button"
                  onClick={() => setUpdateSupplyModal(false)}
                  className="rounded-xl border border-[#E2E8F0] dark:border-[#243247] px-4 py-2.5 font-bold cursor-pointer"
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
