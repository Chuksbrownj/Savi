"use client";

import { useState, useEffect } from "react";
import {
  api,
  AUTH_EXPIRED_EVENT,
  AuthUser,
  initializePayment,
  logout,
  restoreSession,
  savePendingPayment,
} from "../lib/api";
import { AuthScreen } from "../components/auth-screen";
import { ThemeToggle } from "../components/theme-toggle";
import { GoogleMapPickerModal, VERIFIED_LAGOS_STREETS } from "../components/google-map-picker-modal";
import { searchOpenMapX } from "../lib/openmapx-client";
import { FoldedTowelsGraphic, WashingMachineIllustration } from "../components/laundry-illustrations";
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  Bot,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock3,
  Compass,
  CreditCard,
  ExternalLink,
  Headphones,
  HelpCircle,
  Home,
  Info,
  Layers,
  Loader2,
  LogOut,
  MapPin,
  MessageSquare,
  Minus,
  Navigation,
  Package,
  PackageCheck,
  Phone,
  Plus,
  Search,
  Send,
  Shield,
  Shirt,
  ShoppingBag,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UserRound,
  WashingMachine,
  X,
} from "lucide-react";

interface ServiceItem {
  id: string;
  name: string;
  price: number;
  formattedPrice: string;
  desc: string;
  unit: string;
  pricingId?: string;
  businessId?: string;
  icon: typeof WashingMachine;
}

interface OrderItem {
  id: string;
  dbId?: string;
  service: string;
  itemsCount: number;
  price: string;
  status: "In Progress" | "Completed" | "Pending" | "Cancelled";
  rawStatus?: string;
  paymentMethod?: string;
  paymentStatus?: string;
  date: string;
  estimatedDelivery: string;
  currentStep: number;
  rider: {
    name: string;
    phone: string;
    rating: string;
    rides: number;
  };
}

const INITIAL_SERVICES: ServiceItem[] = [
  { id: "s0000000-0000-0000-0000-000000000001", name: "Wash & Fold", price: 1500, formattedPrice: "₦1,500/item", desc: "Everyday laundry washed, dried and folded", unit: "PerItem", pricingId: "p0000000-0000-0000-0000-000000000001", businessId: "b1111111-1111-1111-1111-111111111111", icon: WashingMachine },
  { id: "s0000000-0000-0000-0000-000000000002", name: "Dry Cleaning", price: 2500, formattedPrice: "₦2,500/item", desc: "Suits, dresses and delicate fabrics", unit: "PerItem", pricingId: "p0000000-0000-0000-0000-000000000002", businessId: "b1111111-1111-1111-1111-111111111111", icon: Shirt },
  { id: "s0000000-0000-0000-0000-000000000003", name: "Iron Only", price: 1000, formattedPrice: "₦1,000/item", desc: "Crisp pressing for shirts and native wears", unit: "PerItem", pricingId: "p0000000-0000-0000-0000-000000000003", businessId: "b1111111-1111-1111-1111-111111111111", icon: Sparkles },
];

const ORDER_STEPS = [
  "Order Created",
  "Confirmed & Scheduled",
  "Pickup Assigned",
  "Picked Up",
  "Processing",
  "Ready for Delivery",
  "Out for Delivery",
  "Delivered & Completed",
];

export default function CustomerApp() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<"home" | "services" | "track" | "orders" | "shop" | "profile">("home");
  const [services, setServices] = useState<ServiceItem[]>(INITIAL_SERVICES);
  const [activeBranchId, setActiveBranchId] = useState<string>("");
  const [paymentTiming, setPaymentTiming] = useState<"PayOnDelivery" | "Full">("PayOnDelivery");
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [activeOrderId, setActiveOrderId] = useState<string>("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState<string>("s0000000-0000-0000-0000-000000000001");
  const [itemQuantity, setItemQuantity] = useState<number>(5);
  const [orderFilter, setOrderFilter] = useState<"All" | "Pending" | "Completed">("All");

  // Onboarding, promo & helper modals
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [promoApplied, setPromoApplied] = useState(false);
  const [showSupportModal, setShowSupportModal] = useState(false);
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Per-order address & geolocation state (Options 1, 3 & 4)
  const [orderStreet, setOrderStreet] = useState("14 Admiralty Way, Lekki Phase 1");
  const [orderLandmark, setOrderLandmark] = useState("");
  const [orderCity, setOrderCity] = useState("Lekki");
  const [orderLat, setOrderLat] = useState<number | null>(6.4474);
  const [orderLng, setOrderLng] = useState<number | null>(3.4723);
  const [saveAddressForFuture, setSaveAddressForFuture] = useState(false);
  const [locatingUser, setLocatingUser] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);

  // Notifications state
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState([
    { id: 1, title: "Order Picked Up", body: "Rider Daniel Okafor has picked up order #LDY-00123", time: "10m ago" },
    { id: 2, title: "New Discount", body: "Get 20% off your next dry cleaning order with code SAVI20", time: "2h ago" },
  ]);

  // Modal states for profile
  const [profileModal, setProfileModal] = useState<string | null>(null);
  const [userName, setUserName] = useState("Savi Customer");
  const [userPhone, setUserPhone] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [addresses, setAddresses] = useState<{ id: string; label: string; address: string }[]>([]);
  const [newAddressInput, setNewAddressInput] = useState("");
  const [notificationSettings, setNotificationSettings] = useState({
    push: true,
    email: true,
    sms: false,
  });

  // Rider contact modals
  const [callingRider, setCallingRider] = useState(false);
  const [chattingRider, setChattingRider] = useState(false);
  const [chatMessages, setChatMessages] = useState<{ sender: "user" | "rider"; text: string; time: string }[]>([
    { sender: "rider", text: "Hello Sarah, I am on my way to pick up your laundry.", time: "10:35 AM" },
  ]);
  const [chatInput, setChatInput] = useState("");

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const activeOrder = orders.find((o) => o.id === activeOrderId) || orders[0];

  const handleSelectService = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    setTab("services");
  };

  const getStepFromStatus = (status: string): number => {
    if (status === "AwaitingPayment") return 0;
    if (status === "PaymentConfirmed" || status === "AwaitingPickupAssignment") return 1;
    if (status === "PickupAssigned") return 2;
    if (status === "PickupInProgress") return 3;
    if (["LaundryReceived", "Sorting", "Washing", "Drying", "Ironing", "Packaging"].includes(status)) return 4;
    if (status === "ReadyForDelivery") return 5;
    if (status === "DeliveryAssigned" || status === "OutForDelivery") return 6;
    if (status === "Delivered" || status === "Completed") return 7;
    return 1;
  };

  const fetchProfile = async () => {
    try {
      const data = await api<{ fullName: string; email: string; phone: string }>("/api/v1/customer/profile");
      if (data) {
        if (data.fullName) setUserName(data.fullName);
        if (data.phone) setUserPhone(data.phone);
        if (data.email) setUserEmail(data.email);
      }
    } catch (e) {
      console.log("Profile fallback:", e);
    }
  };

  const fetchAddresses = async () => {
    try {
      const data = await api<{ addresses: any[] }>("/api/v1/customer/addresses");
      if (data?.addresses && data.addresses.length > 0) {
        setAddresses(
          data.addresses.map((a) => ({
            id: a.id,
            label: a.label || "Saved Location",
            address: `${a.line1}, ${a.city}`,
          }))
        );
      }
    } catch (e) {
      console.log("Addresses fallback:", e);
    }
  };

  const fetchLiveOrders = async () => {
    try {
      const data = await api<{ orders: any[] }>("/api/v1/orders");
      if (data && Array.isArray(data.orders)) {
        const mapped: OrderItem[] = data.orders.map((o) => ({
          id: o.orderNumber,
          dbId: o.id,
          rawStatus: o.status,
          paymentMethod: o.paymentMethod || "PayOnDelivery",
          paymentStatus: o.paymentStatus || "Pending",
          service: "Laundry Service",
          itemsCount: 1,
          price: `₦${Number(o.total).toLocaleString()}`,
          status: o.status === "Completed" ? "Completed" : o.status === "AwaitingPayment" ? "Pending" : o.status === "Cancelled" ? "Cancelled" : "In Progress",
          date: new Date(o.createdAt).toLocaleDateString(),
          estimatedDelivery: new Date(o.scheduledDeliveryAt).toLocaleDateString(),
          currentStep: getStepFromStatus(o.status),
          rider: {
            name: "Assigned Rider",
            phone: "Pending assignment",
            rating: "4.9",
            rides: 120,
          },
        }));
        setOrders(mapped);
        setActiveOrderId((prev) => {
          if (prev && mapped.some((m) => m.id === prev || m.dbId === prev)) {
            const match = mapped.find((m) => m.id === prev || m.dbId === prev);
            return match ? match.id : prev;
          }
          return mapped[0]?.id || "";
        });
      }
    } catch (e) {
      console.log("Failed to fetch orders:", e);
    }
  };

  const handleSaveProfile = async () => {
    try {
      await api("/api/v1/customer/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName: userName.trim(), phone: userPhone.trim() }),
      });
      showToast("Profile details saved to database!");
      setProfileModal(null);
      await fetchProfile();
    } catch (e) {
      alert("Error updating profile: " + (e as Error).message);
    }
  };

  const handleCreateAddress = async () => {
    if (!newAddressInput.trim()) return;
    try {
      await api("/api/v1/customer/addresses", {
        method: "POST",
        body: JSON.stringify({
          Label: "Other",
          Line1: newAddressInput.trim(),
          City: "Lagos",
          State: "Lagos",
          Country: "Nigeria",
          IsDefault: false,
        }),
      });
      setNewAddressInput("");
      showToast("New address saved to database!");
      await fetchAddresses();
    } catch (e) {
      alert("Error saving address: " + (e as Error).message);
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    try {
      await api(`/api/v1/customer/addresses/${addrId}`, { method: "DELETE" });
      showToast("Address deleted from database");
      await fetchAddresses();
    } catch (e) {
      alert("Error deleting address: " + (e as Error).message);
    }
  };

  // Synchronize typed orderStreet with verified coordinates in background
  useEffect(() => {
    const trimmed = orderStreet.trim();
    if (!trimmed || trimmed === "14 Admiralty Way, Lekki Phase 1" || trimmed.length < 3) return;

    // 1. Instant match against verified registry
    const lower = trimmed.toLowerCase();
    const matched = VERIFIED_LAGOS_STREETS.find((v) =>
      v.keywords.some((kw) => lower.includes(kw))
    );
    if (matched) {
      setOrderLat(matched.lat);
      setOrderLng(matched.lng);
      return;
    }

    // 2. Background search with OpenMapX (Pelias) with fallback
    const timer = setTimeout(async () => {
      try {
        const results = await searchOpenMapX(trimmed);
        if (results && results.length > 0) {
          const top = results[0];
          setOrderLat(top.lat);
          setOrderLng(top.lng);
        }
      } catch (e) {
        // silent
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [orderStreet]);

  const handleUseCurrentLocation = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      showToast("Geolocation is not supported by your browser");
      setShowMapPicker(true);
      return;
    }

    setLocatingUser(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;

        // If accuracy is broad (> 1200m, typical of Nigerian ISP Wi-Fi / cell towers)
        // and user has already entered a street address, do not overwrite their street with Oshodi/Ikeja
        if (accuracy > 1200 && orderStreet && orderStreet !== "14 Admiralty Way, Lekki Phase 1") {
          setLocatingUser(false);
          setShowMapPicker(true);
          showToast(`Network GPS estimate is broad (±${Math.round(accuracy / 1000)}km). Centering map on your street.`);
          return;
        }

        setOrderLat(latitude);
        setOrderLng(longitude);

        // High-precision reverse-geocode coordinates using Esri World Geocoder + Photon
        try {
          const esriRes = await fetch(
            `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?f=json&location=${longitude},${latitude}&distance=300`
          );
          if (esriRes.ok) {
            const esriData = await esriRes.json();
            if (esriData?.address) {
              const a = esriData.address;
              const road = a.Address || a.ShortLabel || a.StreetName || "";
              const district = a.District || a.Neighborhood || "";
              const cityName = a.City || a.MetroArea || a.Region || "Lagos";
              const area = [district, cityName].filter(Boolean).join(", ");
              if (road) setOrderStreet(road);
              if (area) setOrderLandmark(area);
              if (cityName) setOrderCity(cityName);
            }
          } else {
            const res = await fetch(`https://photon.komoot.io/reverse?lat=${latitude}&lon=${longitude}`);
            if (res.ok) {
              const data = await res.json();
              const feat = data?.features?.[0];
              if (feat?.properties) {
                const p = feat.properties;
                const street = p.street || (p.name && !p.name.includes("Phase") ? p.name : "");
                const area = [p.district, p.county, p.city].filter(Boolean).join(", ");
                if (street) setOrderStreet(street);
                if (area) setOrderLandmark(area);
                if (p.city || p.county) setOrderCity(p.city || p.county || "Lagos");
              }
            }
          }
        } catch (e) {
          console.warn("Reverse geocode on GPS failed:", e);
        }

        setLocatingUser(false);
        setShowMapPicker(true);
        showToast(
          accuracy > 100
            ? "Location detected. Pan pin directly to your gate."
            : "Exact GPS position locked!"
        );
      },
      (err) => {
        console.warn("Geolocation error:", err);
        showToast("Could not auto-detect GPS. Opening Map to search or pin.");
        setLocatingUser(false);
        setShowMapPicker(true);
      },
      { timeout: 10000, enableHighAccuracy: true, maximumAge: 0 }
    );
  };

  const handleCancelOrder = async (order: OrderItem) => {
    if (!order.dbId) {
      showToast("Order cancelled locally");
      setOrders(orders.filter((o) => o.id !== order.id));
      return;
    }
    try {
      await api(`/api/v1/orders/${order.dbId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Customer request" }),
      });
      showToast("Order cancelled in database!");
      await fetchLiveOrders();
    } catch (e) {
      alert("Error cancelling order: " + (e as Error).message);
    }
  };

  const fetchLiveServices = async () => {
    try {
      const data = await api<{ services: any[] }>("/api/v1/services");
      if (data?.services && data.services.length > 0) {
        const iconList = [WashingMachine, Shirt, Sparkles];
        const mapped: ServiceItem[] = data.services.map((s, idx) => {
          const pricing = s.pricing?.[0];
          const basePrice = pricing ? parseFloat(pricing.basePrice) : 1500;
          const unit = pricing?.unit || "PerItem";
          const formattedPrice = `₦${basePrice.toLocaleString()}/item`;
          return {
            id: s.id,
            name: s.name,
            price: basePrice,
            formattedPrice,
            desc: s.description || "Professional laundry care",
            unit,
            pricingId: pricing?.id,
            businessId: s.businessId,
            icon: iconList[idx % iconList.length] || WashingMachine,
          };
        });
        setServices(mapped);
        setSelectedServiceId((prev) => (mapped.some((m) => m.id === prev) ? prev : mapped[0].id));

        const firstBusinessId = mapped[0]?.businessId;
        if (firstBusinessId) {
          try {
            const branchData = await api<{ branches: { id: string }[] }>(
              `/api/v1/branches?businessId=${encodeURIComponent(firstBusinessId)}`
            );
            if (branchData?.branches?.[0]?.id) {
              setActiveBranchId(branchData.branches[0].id);
            }
          } catch {
            // Keep existing branch fallback if branch query fails
          }
        }
      }
    } catch (e) {
      console.log("Live services fallback:", e);
    }
  };

  // Restore session on mount & honor callback query params (?tab=track&order=...)
  useEffect(() => {
    let active = true;
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const qTab = params.get("tab");
      const qOrder = params.get("order");
      if (qOrder) setActiveOrderId(qOrder);
      if (qTab === "track" || qTab === "orders" || qTab === "services" || qTab === "profile") {
        setTab(qTab);
      }
    }

    restoreSession().then((user) => {
      if (!active) return;
      setAuthUser(user);
      if (user) {
        if (user.fullName) setUserName(user.fullName);
        if (user.email) setUserEmail(user.email);
        if (user.phone) setUserPhone(user.phone);
      }
      setAuthChecking(false);
    });

    const onExpired = () => {
      setAuthUser(null);
      setAuthNotice("Your session expired. Please sign in again.");
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    fetchProfile();
    fetchAddresses();
    fetchLiveServices();
    fetchLiveOrders();
    const interval = setInterval(() => {
      fetchLiveOrders();
      fetchLiveServices();
    }, 5000);
    return () => clearInterval(interval);
  }, [authUser]);

  const handleAuthenticated = (user: AuthUser) => {
    setAuthNotice(null);
    setAuthUser(user);
    if (user.fullName) setUserName(user.fullName);
    if (user.email) setUserEmail(user.email);
    if (user.phone) setUserPhone(user.phone);
    showToast(`Welcome, ${user.fullName || user.email || "Customer"}!`);
  };

  const handleSignOut = async () => {
    await logout();
    setAuthUser(null);
    setOrders([]);
    setAddresses([]);
    setActiveOrderId("");
    setTab("home");
    setAuthNotice(null);
  };

  const handlePayOrder = async (orderId: string, orderNumber?: string) => {
    setCheckoutError(null);
    setPayingOrderId(orderId);
    try {
      const init = await initializePayment(orderId);
      savePendingPayment({
        orderId,
        orderNumber,
        reference: init.payment.reference,
        amount: init.payment.amount,
        currency: init.payment.currency,
      });
      showToast("Redirecting to Flutterwave secure checkout...");
      window.location.assign(init.checkoutUrl);
    } catch (err) {
      const msg = (err as Error).message || "Could not start Flutterwave payment.";
      setCheckoutError(msg);
      showToast(msg);
    } finally {
      setPayingOrderId(null);
    }
  };

  const handleCreateOrder = async () => {
    const selectedSvc = services.find((s) => s.id === selectedServiceId) || services[0];
    if (!selectedSvc) {
      setCheckoutError("Please select a laundry service.");
      return;
    }
    if (!orderStreet.trim()) {
      setCheckoutError("Please enter your pickup street address.");
      return;
    }

    setCheckoutError(null);
    setSubmittingOrder(true);

    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    const nextDay = new Date(Date.now() + 172800000).toISOString();

    const pickupAddressPayload = {
      label: "Pickup Location",
      line1: orderStreet.trim(),
      line2: orderLandmark.trim(),
      city: orderCity.trim() || "Lagos",
      state: "Lagos",
      country: "Nigeria",
      lat: orderLat,
      lng: orderLng,
      saveToProfile: saveAddressForFuture,
    };

    try {
      let branchId = activeBranchId;
      const businessId = selectedSvc.businessId || "b1111111-1111-1111-1111-111111111111";
      if (!branchId) {
        try {
          const bRes = await api<{ branches: { id: string }[] }>(
            `/api/v1/branches?businessId=${encodeURIComponent(businessId)}`
          );
          branchId = bRes?.branches?.[0]?.id || "";
          if (branchId) setActiveBranchId(branchId);
        } catch {
          // fallback below
        }
      }

      const res = await api<{ order: any }>("/api/v1/orders", {
        method: "POST",
        body: JSON.stringify({
          businessId,
          branchId: branchId || "b2222222-2222-2222-2222-222222222222",
          pickupAddress: pickupAddressPayload,
          deliveryAddress: pickupAddressPayload,
          paymentMethod: paymentTiming,
          deliveryMode: "RoundTrip",
          scheduledPickupAt: tomorrow,
          scheduledDeliveryAt: nextDay,
          notes: `${orderLandmark ? `Landmark: ${orderLandmark}. ` : ""}${paymentTiming === "PayOnDelivery" ? "Customer will pay after service on delivery" : "Customer paying online upfront"}`,
          isExpress: false,
          items: [
            {
              laundryServiceId: selectedSvc.id,
              pricingId: selectedSvc.pricingId || "p0000000-0000-0000-0000-000000000001",
              quantity: itemQuantity,
              description: selectedSvc.name,
              garmentNotes: "Standard care",
            },
          ],
        }),
      });

      if (res && res.order) {
        if (saveAddressForFuture) {
          await fetchAddresses();
        }
        await fetchLiveOrders();
        setActiveOrderId(res.order.orderNumber);

        if (paymentTiming === "Full" || res.order.status === "AwaitingPayment") {
          try {
            const init = await initializePayment(res.order.id);
            savePendingPayment({
              orderId: res.order.id,
              orderNumber: res.order.orderNumber,
              reference: init.payment.reference,
              amount: init.payment.amount,
              currency: init.payment.currency,
            });
            showToast(`Order ${res.order.orderNumber} created! Redirecting to Flutterwave...`);
            window.location.assign(init.checkoutUrl);
            return;
          } catch (payErr) {
            const payMsg = (payErr as Error).message || "Flutterwave checkout could not be initialized.";
            setCheckoutError(
              `Order ${res.order.orderNumber} was saved, but payment could not start: ${payMsg}. You can retry payment from the Track tab.`
            );
            setTab("track");
            return;
          }
        }

        showToast(`Order ${res.order.orderNumber} placed! Pickup scheduled — Pay After Service on delivery.`);
        setTab("track");
      }
    } catch (err) {
      const msg = (err as Error).message || "Could not create order. Please try again.";
      setCheckoutError(msg);
      showToast(msg);
    } finally {
      setSubmittingOrder(false);
    }
  };

  const handleSendMessage = () => {
    if (!chatInput.trim()) return;
    const userMsg = { sender: "user" as const, text: chatInput.trim(), time: "Just now" };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput("");
    setTimeout(() => {
      setChatMessages((prev) => [
        ...prev,
        { sender: "rider", text: "Got it! Thanks for letting me know.", time: "Just now" },
      ]);
    }, 1200);
  };

  const filteredServices = services.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.desc.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === "All") return true;
    if (orderFilter === "Pending") return o.status === "Pending" || o.status === "In Progress";
    if (orderFilter === "Completed") return o.status === "Completed";
    return true;
  });

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#07131F] text-[#102235] dark:text-[#F4FBFF] flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 size={28} className="animate-spin text-[#0284C7] dark:text-[#0FFFFF]" />
        <p className="text-xs font-bold text-[#526579] dark:text-[#A8BBC9]">Restoring your Savi session...</p>
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen onAuthenticated={handleAuthenticated} notice={authNotice} />;
  }

  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#07131F] text-[#102235] dark:text-[#F4FBFF] pb-24 font-sans antialiased">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[#07131F] text-white px-5 py-3 text-xs font-bold shadow-2xl flex items-center gap-2 border border-[#0FFFFF]">
          <Check size={16} className="text-[#0FFFFF]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main App Container (Mobile Frame matching mobile-light.png & mobile-dark.png) */}
      <div className="mx-auto min-h-screen max-w-md bg-white dark:bg-[#0c1a29] border-x border-[#DDEAF0] dark:border-[#1e3448] shadow-2xl relative pb-28">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#0c1a29]/95 px-5 py-4 backdrop-blur border-b border-[#DDEAF0] dark:border-[#1e3448]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setTab("profile")}
                className="grid h-11 w-11 place-items-center rounded-full bg-[#0FFFFF] text-[#07131F] font-black text-sm shadow-[0_2px_8px_rgba(15,255,255,0.4)] hover:opacity-95 transition-all cursor-pointer"
                aria-label="Open Profile"
              >
                {userName.charAt(0)}
              </button>
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-[#526579] dark:text-[#A8BBC9]">Good day,</span>
                  <span className="text-sm font-black text-[#102235] dark:text-[#F4FBFF]">{userName.split(" ")[0]} 👋</span>
                </div>
                {/* Location Chip */}
                <button
                  onClick={() => setShowMapPicker(true)}
                  className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#526579] dark:text-[#A8BBC9] hover:text-[#0284C7] dark:hover:text-[#0FFFFF] transition-colors cursor-pointer"
                  title="Change delivery location"
                >
                  <MapPin size={12} className="text-[#0284C7] dark:text-[#0FFFFF]" />
                  <span className="max-w-[170px] truncate">{orderStreet || "Lekki Phase 1, Lagos"}</span>
                  <ChevronDown size={11} className="opacity-70" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative rounded-full bg-[#F4F9FC] dark:bg-[#102334] p-2.5 hover:bg-slate-200 dark:hover:bg-[#162D40] transition-colors cursor-pointer text-[#102235] dark:text-[#F4FBFF] border border-[#DDEAF0] dark:border-[#284457]"
                aria-label="Notifications"
              >
                <Bell size={18} />
                {unreadNotifications.length > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-[#0c1a29]" />
                )}
              </button>
            </div>
          </div>
        </header>

        {/* Notifications Dropdown Panel */}
        {showNotifications && (
          <div className="absolute top-16 right-4 left-4 z-40 rounded-3xl border border-[#DDEAF0] dark:border-[#284457] bg-white dark:bg-[#102334] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-[#102235] dark:text-[#F4FBFF]">Notifications</h3>
              <div className="flex items-center gap-2">
                {unreadNotifications.length > 0 && (
                  <button
                    onClick={() => {
                      setUnreadNotifications([]);
                      showToast("All notifications marked as read");
                    }}
                    className="text-[11px] font-bold text-[#0284C7] dark:text-[#0FFFFF] hover:underline cursor-pointer"
                  >
                    Clear all
                  </button>
                )}
                <button
                  onClick={() => setShowNotifications(false)}
                  className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-[#526579] dark:text-[#A8BBC9]"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            {unreadNotifications.length === 0 ? (
              <p className="text-xs text-[#526579] dark:text-[#A8BBC9] py-3 text-center">No new notifications</p>
            ) : (
              <div className="space-y-3">
                {unreadNotifications.map((n) => (
                  <div key={n.id} className="rounded-2xl bg-[#F4F9FC] dark:bg-[#07131F] border border-[#DDEAF0] dark:border-[#284457] p-3 text-xs">
                    <p className="font-bold text-[#102235] dark:text-[#F4FBFF]">{n.title}</p>
                    <p className="text-[#526579] dark:text-[#A8BBC9] mt-1">{n.body}</p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2">{n.time}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <main className="space-y-5 px-5 pb-6 pt-4">
          {/* ===================== TAB: HOME ===================== */}
          {tab === "home" && (
            <>
              {/* Search Pill Bar */}
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 text-[#526579] dark:text-[#A8BBC9]" size={18} />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search services, e.g. Wash & Fold..."
                  className="w-full rounded-2xl bg-[#F4F9FC] dark:bg-[#102334] border border-[#DDEAF0] dark:border-[#284457] py-3 pl-11 pr-4 text-xs font-medium text-[#102235] dark:text-[#F4FBFF] placeholder-[#526579] dark:placeholder-[#A8BBC9] outline-none focus:ring-2 focus:ring-[#0FFFFF] transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3.5 top-3.5 text-[#526579] dark:text-[#A8BBC9] hover:text-[#102235] dark:hover:text-white cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Onboarding Welcome Card */}
              {!onboardingDismissed && (
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#07131F] via-[#102334] to-[#162D40] p-4 text-white border border-[#0FFFFF]/30 shadow-lg">
                  <button
                    onClick={() => setOnboardingDismissed(true)}
                    className="absolute top-3 right-3 rounded-full p-1 bg-white/10 hover:bg-white/20 text-slate-300 transition-colors cursor-pointer"
                    aria-label="Dismiss banner"
                  >
                    <X size={14} />
                  </button>
                  <div className="flex items-center gap-3">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#0FFFFF]/20 text-[#0FFFFF] border border-[#0FFFFF]/30">
                      <Sparkles size={24} />
                    </div>
                    <div>
                      <h3 className="text-sm font-black text-[#F4FBFF]">Laundry Services at Your Fingertips</h3>
                      <p className="text-[11px] text-[#A8BBC9] mt-0.5 leading-snug">
                        Doorstep pickups, live GPS tracking, and fresh garment care on demand.
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#0FFFFF]">Official Savi Platform</span>
                    <button
                      onClick={() => setTab("services")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0FFFFF] text-[#07131F] text-xs font-black hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      Get Started <ChevronRight size={14} strokeWidth={3} />
                    </button>
                  </div>
                </div>
              )}

              {/* 6-Tile Quick Services Grid */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-black uppercase tracking-wider text-[#526579] dark:text-[#A8BBC9]">Quick Services</h2>
                  <button
                    onClick={() => setTab("services")}
                    className="text-xs font-extrabold text-[#0284C7] dark:text-[#0FFFFF] hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {/* 1. Book Laundry */}
                  <button
                    onClick={() => {
                      setSelectedServiceId("s0000000-0000-0000-0000-000000000001");
                      setTab("services");
                    }}
                    className="group relative rounded-3xl p-4 text-left border border-[#0FFFFF]/40 bg-gradient-to-br from-[#0FFFFF]/15 via-[#0FFFFF]/5 to-transparent dark:from-[#0FFFFF]/20 dark:to-[#102334] hover:shadow-md hover:border-[#0FFFFF] transition-all cursor-pointer"
                  >
                    <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[#0FFFFF] text-[#07131F] shadow-[0_2px_10px_rgba(15,255,255,0.4)] group-hover:scale-105 transition-transform">
                      <WashingMachine size={24} strokeWidth={2.5} />
                    </div>
                    <p className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Book Laundry</p>
                    <p className="text-[11px] font-bold text-[#0284C7] dark:text-[#0FFFFF] mt-0.5">Instant pickup</p>
                  </button>

                  {/* 2. Track Order */}
                  <button
                    onClick={() => setTab("track")}
                    className="group relative rounded-3xl p-4 text-left border border-violet-500/30 bg-violet-50/50 dark:bg-violet-950/20 dark:border-violet-700/40 hover:shadow-md hover:border-violet-500 transition-all cursor-pointer"
                  >
                    <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-violet-600 text-white shadow-[0_2px_10px_rgba(124,58,237,0.3)] group-hover:scale-105 transition-transform">
                      <Compass size={24} strokeWidth={2.5} />
                    </div>
                    <p className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Track Order</p>
                    <p className="text-[11px] font-bold text-violet-600 dark:text-violet-400 mt-0.5">Live GPS route</p>
                  </button>

                  {/* 3. Our Services */}
                  <button
                    onClick={() => setTab("services")}
                    className="group relative rounded-3xl p-4 text-left border border-blue-500/30 bg-blue-50/50 dark:bg-blue-950/20 dark:border-blue-700/40 hover:shadow-md hover:border-blue-500 transition-all cursor-pointer"
                  >
                    <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-blue-600 text-white shadow-[0_2px_10px_rgba(37,99,235,0.3)] group-hover:scale-105 transition-transform">
                      <Layers size={24} strokeWidth={2.5} />
                    </div>
                    <p className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Our Services</p>
                    <p className="text-[11px] font-bold text-blue-600 dark:text-blue-400 mt-0.5">All pricing</p>
                  </button>

                  {/* 4. Shop Products */}
                  <button
                    onClick={() => setTab("shop")}
                    className="group relative rounded-3xl p-4 text-left border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 dark:border-emerald-700/40 hover:shadow-md hover:border-emerald-500 transition-all cursor-pointer"
                  >
                    <div className="absolute top-3 right-3 px-1.5 py-0.5 text-[9px] font-black uppercase rounded bg-rose-500 text-white shadow-xs">
                      NEW
                    </div>
                    <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-600 text-white shadow-[0_2px_10px_rgba(16,185,129,0.3)] group-hover:scale-105 transition-transform">
                      <ShoppingBag size={24} strokeWidth={2.5} />
                    </div>
                    <p className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Shop Products</p>
                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">Care items</p>
                  </button>

                  {/* 5. Support */}
                  <button
                    onClick={() => setShowSupportModal(true)}
                    className="group relative rounded-3xl p-4 text-left border border-amber-500/30 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-700/40 hover:shadow-md hover:border-amber-500 transition-all cursor-pointer"
                  >
                    <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-amber-500 text-white shadow-[0_2px_10px_rgba(245,158,11,0.3)] group-hover:scale-105 transition-transform">
                      <Headphones size={24} strokeWidth={2.5} />
                    </div>
                    <p className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">Support</p>
                    <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400 mt-0.5">24/7 care</p>
                  </button>

                  {/* 6. AI Assistant */}
                  <button
                    onClick={() => setShowAiModal(true)}
                    className="group relative rounded-3xl p-4 text-left border border-cyan-500/30 bg-cyan-50/50 dark:bg-cyan-950/20 dark:border-cyan-700/40 hover:shadow-md hover:border-cyan-500 transition-all cursor-pointer"
                  >
                    <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-[#0FFFFF] to-[#0284C7] text-[#07131F] shadow-[0_2px_10px_rgba(15,255,255,0.3)] group-hover:scale-105 transition-transform">
                      <Bot size={24} strokeWidth={2.5} />
                    </div>
                    <p className="font-black text-sm text-[#102235] dark:text-[#F4FBFF]">AI Assistant</p>
                    <p className="text-[11px] font-bold text-[#0284C7] dark:text-[#0FFFFF] mt-0.5">Stain & wash</p>
                  </button>
                </div>
              </section>

              {/* Promotional Banner Card */}
              <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#07131F] via-[#102334] to-[#162D40] p-5 text-white shadow-lg border border-[#0FFFFF]/30">
                <div className="relative z-10 flex items-center justify-between">
                  <div className="max-w-[62%] space-y-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0FFFFF]/20 text-[#0FFFFF] text-[10px] font-black uppercase tracking-wider border border-[#0FFFFF]/30">
                      <Tag size={11} /> SAVI EXCLUSIVE
                    </span>
                    <h3 className="text-xl font-black leading-tight text-[#F4FBFF]">
                      Get 10% Off Your First Order
                    </h3>
                    <p className="text-xs text-[#A8BBC9]">
                      Use code <span className="font-mono font-bold text-[#0FFFFF] bg-[#0FFFFF]/15 px-1.5 py-0.5 rounded">SAVI10</span> at checkout
                    </p>
                    <button
                      onClick={() => {
                        setPromoApplied(true);
                        showToast("SAVI10 promo code applied! 10% discount activated.");
                        setSelectedServiceId("s0000000-0000-0000-0000-000000000001");
                        setTab("services");
                      }}
                      className="mt-2 inline-flex items-center gap-2 rounded-xl bg-[#0FFFFF] px-4 py-2 text-xs font-black text-[#07131F] hover:opacity-90 transition-opacity cursor-pointer shadow-md"
                    >
                      <span>Claim Offer</span>
                      <ChevronRight size={14} strokeWidth={3} />
                    </button>
                  </div>

                  <div className="shrink-0">
                    <FoldedTowelsGraphic className="w-28 h-24" />
                  </div>
                </div>
              </section>

              {/* Your Orders / Active Order Section */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-black text-[#102235] dark:text-[#F4FBFF]">Your Orders</h2>
                    <span className="rounded-full bg-[#0FFFFF]/20 dark:bg-[#0FFFFF]/15 px-2 py-0.5 text-[10px] font-black text-[#0284C7] dark:text-[#0FFFFF]">
                      {orders.length}
                    </span>
                  </div>
                  <button
                    onClick={() => setTab("orders")}
                    className="text-xs font-bold text-[#0284C7] dark:text-[#0FFFFF] hover:underline cursor-pointer"
                  >
                    See all
                  </button>
                </div>

                {/* Active Order Card */}
                {activeOrder ? (
                  <div className="rounded-3xl border border-[#DDEAF0] dark:border-[#284457] bg-white dark:bg-[#102334] p-4 shadow-sm hover:shadow-md transition-all space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-extrabold text-[#102235] dark:text-[#F4FBFF]">
                            {activeOrder.id}
                          </span>
                          <span className="text-[10px] text-[#526579] dark:text-[#A8BBC9]">
                            {activeOrder.date}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-[#526579] dark:text-[#A8BBC9] mt-0.5">
                          {activeOrder.service} • {activeOrder.itemsCount} items
                        </p>
                      </div>
                      <span className="rounded-full bg-[#0FFFFF]/20 dark:bg-[#0FFFFF]/15 border border-[#0FFFFF]/40 px-2.5 py-1 text-[10px] font-black text-[#0284C7] dark:text-[#0FFFFF]">
                        {activeOrder.rawStatus || "In Laundry"}
                      </span>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#102235] dark:text-[#F4FBFF]">
                          {ORDER_STEPS[activeOrder.currentStep] || "Processing"}
                        </span>
                        <span className="font-bold text-[#0284C7] dark:text-[#0FFFFF]">
                          Step {Math.min(activeOrder.currentStep + 1, ORDER_STEPS.length)} of {ORDER_STEPS.length}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#F4F9FC] dark:bg-[#07131F] overflow-hidden border border-[#DDEAF0] dark:border-[#284457]">
                        <div
                          className="h-full bg-gradient-to-r from-[#0284C7] to-[#0FFFFF] rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.max(15, ((activeOrder.currentStep + 1) / ORDER_STEPS.length) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* ETA and Live Tracking Button */}
                    <div className="flex items-center justify-between pt-2 border-t border-[#DDEAF0] dark:border-[#284457]">
                      <div className="flex items-center gap-2">
                        <Clock3 size={14} className="text-[#0284C7] dark:text-[#0FFFFF]" />
                        <span className="text-xs font-bold text-[#526579] dark:text-[#A8BBC9]">
                          {activeOrder.estimatedDelivery || "Today, 4:30 PM"}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          setActiveOrderId(activeOrder.id);
                          setTab("track");
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0FFFFF] px-3.5 py-1.5 text-xs font-black text-[#07131F] hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                      >
                        <Compass size={13} strokeWidth={2.5} />
                        <span>Track Live</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-3xl border border-dashed border-[#DDEAF0] dark:border-[#284457] p-6 text-center">
                    <PackageCheck size={28} className="mx-auto text-[#526579] dark:text-[#A8BBC9] mb-2" />
                    <p className="text-xs font-bold text-[#102235] dark:text-[#F4FBFF]">No active orders right now</p>
                    <button
                      onClick={() => setTab("services")}
                      className="mt-3 inline-flex items-center gap-1 rounded-xl bg-[#0FFFFF] px-4 py-2 text-xs font-black text-[#07131F] cursor-pointer"
                    >
                      Start First Order
                    </button>
                  </div>
                )}
              </section>
            </>
          )}

          {/* ===================== TAB: SERVICES ===================== */}
          {tab === "services" && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setTab("home")}
                  className="rounded-xl p-2 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={18} />
                </button>
                <div>
                  <h2 className="text-2xl font-black">Laundry Services</h2>
                  <p className="text-xs text-slate-500">Select a service and customize your order.</p>
                </div>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 text-slate-400" size={18} />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search services (e.g. Wash, Dry Cleaning, Iron)..."
                  className="w-full rounded-2xl bg-slate-100 py-3 pl-11 pr-4 text-sm outline-none focus:ring-2 focus:ring-cyan-400"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Services Grid */}
              <div className="grid grid-cols-2 gap-3">
                {filteredServices.map(({ id, name, formattedPrice, icon: Icon }) => {
                  const isSelected = selectedServiceId === id;
                  return (
                    <button
                      key={id}
                      onClick={() => setSelectedServiceId(id)}
                      className={`relative rounded-2xl border p-4 text-left shadow-sm transition-all cursor-pointer ${
                        isSelected
                          ? "svc-card-selected border-cyan-400 bg-cyan-50 ring-2 ring-cyan-300 dark:border-[#0FFFFF] dark:ring-[#0FFFFF]/30"
                          : "svc-card border-slate-100 bg-white hover:border-slate-200 dark:border-[#1c2b46] dark:hover:border-cyan-500/50"
                      }`}
                    >
                      {isSelected && (
                        <div className="absolute top-2 right-2 rounded-full bg-[#0FFFFF] p-1 text-[#071827] shadow-[0_0_10px_rgba(15,255,255,0.6)]">
                          <Check size={12} strokeWidth={3} />
                        </div>
                      )}
                      <div
                        className={`svc-icon mb-3 grid h-20 place-items-center rounded-xl ${
                          isSelected ? "bg-[#0FFFFF]/20 dark:bg-[#0FFFFF]/15" : "bg-[#0FFFFF]/10 dark:bg-[#0FFFFF]/5"
                        }`}
                      >
                        <Icon size={36} className="text-cyan-600 dark:text-[#0FFFFF]" />
                      </div>
                      <p className="font-extrabold text-sm text-slate-900 dark:text-white">{name}</p>
                      <p className={`text-xs mt-1 ${isSelected ? "text-cyan-700 dark:text-[#0FFFFF] font-bold" : "text-slate-500 dark:text-slate-400"}`}>{formattedPrice}</p>
                    </button>
                  );
                })}
              </div>

              {/* Quantity Counter for Selected Service */}
              <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-[#121c33] p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Estimated Items</p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">Adjust the estimated quantity</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setItemQuantity(Math.max(1, itemQuantity - 1))}
                    className="grid h-8 w-8 place-items-center rounded-lg bg-white dark:bg-[#0d1629] shadow-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Minus size={14} />
                  </button>
                  <span className="font-black text-sm w-6 text-center text-slate-900 dark:text-white">{itemQuantity}</span>
                  <button
                    onClick={() => setItemQuantity(itemQuantity + 1)}
                    className="grid h-8 w-8 place-items-center rounded-lg bg-white dark:bg-[#0d1629] shadow-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              {/* Payment Timing Option: Pay After Service vs Pay Online Now */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Payment Option</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentTiming("PayOnDelivery")}
                    className={`relative p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      paymentTiming === "PayOnDelivery"
                        ? "border-[#0FFFFF] bg-cyan-50/50 dark:bg-[#0FFFFF]/10 ring-2 ring-[#0FFFFF]/40 shadow-xs"
                        : "border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] hover:border-slate-200 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className="grid h-7 w-7 place-items-center rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                          <Check size={14} strokeWidth={3} />
                        </div>
                        <span className="font-extrabold text-xs text-slate-900 dark:text-white">Pay After Service</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      No upfront payment. Pay securely upon clean delivery (Cash, POS card, or Transfer).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentTiming("Full")}
                    className={`relative p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                      paymentTiming === "Full"
                        ? "border-[#0FFFFF] bg-cyan-50/50 dark:bg-[#0FFFFF]/10 ring-2 ring-[#0FFFFF]/40 shadow-xs"
                        : "border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] hover:border-slate-200 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <div className="grid h-7 w-7 place-items-center rounded-lg bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300">
                          <CreditCard size={14} />
                        </div>
                        <span className="font-extrabold text-xs text-slate-900 dark:text-white">Pay Online Now</span>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      Instant online checkout with your debit card or direct bank transfer.
                    </p>
                  </button>
                </div>
              </div>

              {/* Pickup & Delivery Location (Option 1, 3 & 4) */}
              <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] p-4 space-y-3 shadow-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="grid h-7 w-7 place-items-center rounded-lg bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-[#0FFFFF]">
                      <MapPin size={15} />
                    </div>
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white">Pickup & Delivery Location</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">Entered per order for your privacy</p>
                    </div>
                  </div>

                  {/* Single My Location Button */}
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={locatingUser}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-400/40 bg-cyan-50 dark:bg-[#0FFFFF]/10 text-[11px] font-bold text-cyan-700 dark:text-[#0FFFFF] hover:bg-cyan-100 dark:hover:bg-[#0FFFFF]/20 transition-all cursor-pointer shadow-xs disabled:opacity-60"
                    title="Find and pin my location"
                  >
                    {locatingUser ? (
                      <Loader2 size={12} className="animate-spin text-cyan-600 dark:text-[#0FFFFF]" />
                    ) : (
                      <Navigation size={12} className="text-cyan-600 dark:text-[#0FFFFF]" />
                    )}
                    <span>{locatingUser ? "Locating..." : "My Location"}</span>
                  </button>
                </div>

                {/* Street Address Input */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">Street Address</label>
                  <input
                    type="text"
                    value={orderStreet}
                    onChange={(e) => setOrderStreet(e.target.value)}
                    placeholder="e.g. 14 Admiralty Way, Lekki Phase 1"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121c33] px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-cyan-400 dark:focus:border-[#0FFFFF]"
                  />
                </div>

                {/* Landmark / Notes Input */}
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">Landmark / Apartment / Notes</label>
                  <input
                    type="text"
                    value={orderLandmark}
                    onChange={(e) => setOrderLandmark(e.target.value)}
                    placeholder="e.g. Flat 4B, Opposite Filmhouse Cinema"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#121c33] px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:border-cyan-400 dark:focus:border-[#0FFFFF]"
                  />
                </div>

                {/* Optional Quick-fill from past addresses if any exist */}
                {addresses.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 mb-1 font-medium">Or choose a previous location:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {addresses.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setOrderStreet(a.address);
                            setOrderLandmark(a.label);
                            showToast(`Loaded "${a.label}" address`);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#121c33] text-[10px] font-bold text-slate-700 dark:text-slate-300 hover:border-cyan-400 cursor-pointer transition-colors"
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Option 4: Optional Save Checkbox (Default: OFF) */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAddressForFuture}
                      onChange={(e) => setSaveAddressForFuture(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-700 text-cyan-500 focus:ring-cyan-400 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Save this address to my profile for future orders</span>
                      <p className="text-[10px] text-slate-400 dark:text-slate-500 leading-tight">
                        Unchecked by default. When left unchecked, your address is used only for this delivery.
                      </p>
                    </div>
                  </label>
                </div>
              </div>

              {checkoutError && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{checkoutError}</span>
                </div>
              )}

              {/* Continue / Create Order Button */}
              <button
                onClick={handleCreateOrder}
                disabled={submittingOrder}
                className="w-full rounded-2xl bg-[#0FFFFF] py-4 font-black text-slate-900 shadow-md hover:opacity-95 disabled:opacity-60 transition-all cursor-pointer flex items-center justify-center gap-2"
              >
                {submittingOrder ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>{paymentTiming === "PayOnDelivery" ? "Scheduling Pickup..." : "Initializing Flutterwave..."}</span>
                  </>
                ) : (
                  <>
                    <span>{paymentTiming === "PayOnDelivery" ? "Schedule Pickup (Pay on Delivery)" : "Continue & Pay Online"}</span>
                    <span className="text-xs bg-slate-900/10 px-2 py-0.5 rounded-full">
                      ₦{((services.find((s) => s.id === selectedServiceId)?.price || 1500) * itemQuantity).toLocaleString()}
                    </span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* ===================== TAB: TRACK ===================== */}
          {tab === "track" && (
            !activeOrder ? (
              <div className="rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                <PackageCheck className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-600" />
                <h2 className="text-lg font-black">No active orders yet</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Schedule your first laundry pickup to track live progress here.
                </p>
                <button
                  onClick={() => setTab("services")}
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#0FFFFF] px-5 py-3 text-xs font-black text-[#07131F] cursor-pointer"
                >
                  Book a Pickup
                </button>
              </div>
            ) : (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setTab("orders")}
                    className="rounded-xl p-2 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    <ArrowLeft size={18} />
                  </button>
                  <div>
                    <h2 className="text-2xl font-black">Order {activeOrder.id}</h2>
                    <p className="text-xs text-slate-500">
                      Estimated delivery: {activeOrder.estimatedDelivery}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {activeOrder.paymentMethod === "PayOnDelivery" && (
                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-black text-emerald-800 border border-emerald-200">
                      Pay After Service
                    </span>
                  )}
                  <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-600">
                    {activeOrder.status}
                  </span>
                </div>
              </div>

              {/* Order selector if multiple orders exist */}
              {orders.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {orders.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => setActiveOrderId(o.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                        o.id === activeOrderId
                          ? "bg-[#071827] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {o.id}
                    </button>
                  ))}
                </div>
              )}

              {/* Stepper Timeline */}
              <div className="rounded-3xl border border-slate-100 p-5 shadow-sm bg-white">
                {ORDER_STEPS.map((s, i) => {
                  const isDone = i <= activeOrder.currentStep;
                  const isCurrent = i === activeOrder.currentStep;
                  return (
                    <div key={s} className="flex gap-4 pb-5 last:pb-0">
                      <div
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black transition-colors ${
                          isDone
                            ? "bg-[#0FFFFF] text-slate-900"
                            : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {isDone ? <Check size={14} strokeWidth={3} /> : i + 1}
                      </div>
                      <div>
                        <p className={`font-bold text-xs ${isCurrent ? "text-cyan-700 font-extrabold" : "text-slate-800"}`}>
                          {s}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {isDone ? (isCurrent ? "In progress right now" : "Completed") : "Pending"}
                        </p>
                      </div>
                    </div>
                  );
                })}

                {activeOrder.dbId &&
                  activeOrder.status !== "Cancelled" &&
                  (activeOrder.rawStatus === "AwaitingPayment" ||
                    (activeOrder.paymentMethod !== "PayOnDelivery" &&
                      activeOrder.paymentStatus &&
                      activeOrder.paymentStatus !== "Paid")) && (
                    <div className="mt-4 p-4 rounded-2xl bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/60 space-y-3">
                      <div className="flex items-start gap-2.5 text-xs">
                        <CreditCard size={18} className="text-cyan-700 dark:text-[#0FFFFF] shrink-0 mt-0.5" />
                        <div>
                          <p className="font-extrabold text-slate-900 dark:text-white">Payment Required to Unlock Pickup</p>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                            Complete your {activeOrder.price} payment securely via Flutterwave to confirm this order.
                          </p>
                        </div>
                      </div>
                      {checkoutError && (
                        <p className="text-[11px] font-semibold text-red-600 dark:text-red-300">{checkoutError}</p>
                      )}
                      <button
                        type="button"
                        disabled={payingOrderId === activeOrder.dbId}
                        onClick={() => handlePayOrder(activeOrder.dbId!, activeOrder.id)}
                        className="w-full rounded-xl bg-[#0FFFFF] py-3 text-xs font-black text-[#07131F] shadow-sm hover:brightness-105 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                      >
                        {payingOrderId === activeOrder.dbId ? (
                          <>
                            <Loader2 size={14} className="animate-spin" />
                            <span>Connecting to Flutterwave...</span>
                          </>
                        ) : (
                          <>
                            <CreditCard size={14} />
                            <span>Pay {activeOrder.price} with Flutterwave</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}

                {activeOrder.paymentStatus === "Paid" && (
                  <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-100 flex items-start gap-3 text-xs text-emerald-900">
                    <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-emerald-950">Payment Verified</p>
                      <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed">
                        Your payment of {activeOrder.price} has been verified and reconciled.
                      </p>
                    </div>
                  </div>
                )}

                {activeOrder.paymentMethod === "PayOnDelivery" && activeOrder.paymentStatus !== "Paid" && (
                  <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-100 flex items-start gap-3 text-xs text-emerald-900">
                    <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-emerald-950">Pay After Service Active</p>
                      <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed">
                        No advance payment needed. You will pay {activeOrder.price} upon clean delivery at your door via Cash, Card/POS, or Bank Transfer.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Rider Card with Functional Call & Chat buttons */}
              <div className="rounded-3xl bg-slate-50 p-5 border border-slate-100">
                <p className="text-xs text-slate-500 font-bold mb-3">Assigned Dispatch Rider</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="grid h-12 w-12 place-items-center rounded-full bg-[#0FFFFF] font-black text-slate-900">
                      {activeOrder.rider.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                    </div>
                    <div>
                      <p className="font-extrabold text-sm">{activeOrder.rider.name}</p>
                      <p className="text-xs text-amber-500 font-medium">
                        ★ {activeOrder.rider.rating} • {activeOrder.rider.rides} rides
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setCallingRider(true)}
                      className="grid h-10 w-10 place-items-center rounded-xl bg-white shadow-xs hover:bg-slate-100 cursor-pointer text-cyan-700"
                      title="Call Rider"
                    >
                      <Phone size={18} />
                    </button>
                    <button
                      onClick={() => setChattingRider(true)}
                      className="grid h-10 w-10 place-items-center rounded-xl bg-white shadow-xs hover:bg-slate-100 cursor-pointer text-cyan-700"
                      title="Chat with Rider"
                    >
                      <MessageSquare size={18} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Cancel Order Action */}
              {activeOrder.currentStep <= 1 && activeOrder.status !== "Cancelled" && (
                <button
                  onClick={() => handleCancelOrder(activeOrder)}
                  className="w-full rounded-2xl border border-red-200 bg-red-50/60 py-3 text-xs font-bold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                >
                  Cancel Order
                </button>
              )}
            </div>
            )
          )}

          {/* ===================== TAB: ORDERS ===================== */}
          {tab === "orders" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-2xl font-black">My Orders</h2>
                <button
                  onClick={() => setTab("services")}
                  className="rounded-xl bg-[#0FFFFF] px-3 py-1.5 text-xs font-bold text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  + New Order
                </button>
              </div>

              {/* Filter Chips */}
              <div className="flex gap-2">
                {(["All", "Pending", "Completed"] as const).map((filterName) => (
                  <button
                    key={filterName}
                    onClick={() => setOrderFilter(filterName)}
                    className={`rounded-full px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                      orderFilter === filterName
                        ? "bg-[#0FFFFF] text-slate-900 shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {filterName}
                  </button>
                ))}
              </div>

              {/* Order List */}
              <div className="space-y-3">
                {filteredOrders.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                    <PackageCheck className="mx-auto h-10 w-10 text-slate-300" />
                    <p className="mt-2 text-xs font-bold text-slate-600">No {orderFilter.toLowerCase()} orders found</p>
                    <button
                      onClick={() => setTab("services")}
                      className="mt-3 text-xs font-bold text-cyan-600 hover:underline cursor-pointer"
                    >
                      Book a laundry pickup
                    </button>
                  </div>
                ) : (
                  filteredOrders.map((o) => (
                    <button
                      key={o.id}
                      onClick={() => {
                        setActiveOrderId(o.id);
                        setTab("track");
                      }}
                      className="w-full text-left rounded-2xl border border-slate-100 bg-white p-4 shadow-sm hover:border-cyan-300 transition-all cursor-pointer block"
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-black text-sm text-slate-900">{o.id}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {o.service} • {o.itemsCount} items
                          </p>
                          <p className="text-[10px] text-slate-400 mt-1">{o.date}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-sm text-slate-900">{o.price}</p>
                          <div className="flex flex-col items-end gap-1 mt-1.5">
                            {o.paymentStatus === "Paid" && (
                              <span className="inline-block rounded-full px-2 py-0.5 text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Paid
                              </span>
                            )}
                            {o.rawStatus === "AwaitingPayment" && (
                              <span className="inline-block rounded-full px-2 py-0.5 text-[9px] font-black bg-amber-50 text-amber-700 border border-amber-200">
                                Awaiting Payment
                              </span>
                            )}
                            {o.paymentMethod === "PayOnDelivery" && o.paymentStatus !== "Paid" && (
                              <span className="inline-block rounded-full px-2 py-0.5 text-[9px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Pay on Delivery
                              </span>
                            )}
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                o.status === "Completed"
                                  ? "bg-emerald-50 text-emerald-600"
                                  : "bg-blue-50 text-blue-600"
                              }`}
                            >
                              {o.status}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ===================== TAB: PROFILE ===================== */}
          {tab === "profile" && (
            <div className="space-y-5">
              <div className="text-center pt-2">
                <div className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-[#0FFFFF] text-2xl font-black text-slate-900 shadow-md">
                  {userName.charAt(0)}
                </div>
                <h2 className="mt-3 text-xl font-black">{userName}</h2>
                <p className="text-xs text-slate-500">{userEmail}</p>
              </div>

              <div className="space-y-2">
                {[
                  { id: "personal", label: "Personal information" },
                  { id: "addresses", label: "Saved addresses" },
                  { id: "notifications", label: "Notification preferences" },
                  { id: "support", label: "Help & support" },
                  { id: "privacy", label: "Privacy & security" },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setProfileModal(item.id)}
                    className="flex w-full items-center justify-between rounded-2xl border border-slate-100 bg-white p-4 text-sm font-bold text-slate-800 hover:bg-slate-50 hover:border-slate-200 transition-all cursor-pointer"
                  >
                    <span>{item.label}</span>
                    <ChevronRight size={17} className="text-slate-400" />
                  </button>
                ))}

                <button
                  onClick={handleSignOut}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-100 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/30 p-4 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-all cursor-pointer mt-4"
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {/* ===================== TAB: SHOP ===================== */}
          {tab === "shop" && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setTab("home")}
                  className="rounded-xl p-2 bg-[#F4F9FC] dark:bg-[#102334] border border-[#DDEAF0] dark:border-[#284457] text-[#102235] dark:text-[#F4FBFF] hover:bg-slate-200 dark:hover:bg-[#162D40] transition-colors cursor-pointer"
                >
                  <ArrowLeft size={18} />
                </button>
                <div>
                  <h2 className="text-xl font-black text-[#102235] dark:text-[#F4FBFF]">Savi Fabric Care Shop</h2>
                  <p className="text-xs text-[#526579] dark:text-[#A8BBC9]">Eco-friendly detergents & garment essentials.</p>
                </div>
              </div>

              {/* Promo Banner in Shop */}
              <div className="rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-700 to-[#102334] p-4 text-white shadow-md flex items-center justify-between">
                <div className="space-y-1">
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-black uppercase">Free Delivery</span>
                  <p className="font-extrabold text-sm">Add items to any laundry pickup</p>
                  <p className="text-[11px] text-emerald-100">Zero additional dispatch charge.</p>
                </div>
                <ShoppingBag size={36} className="text-white/80 shrink-0" />
              </div>

              {/* Products Grid */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  {
                    id: "prod-1",
                    name: "Eco Enzyme Liquid Detergent",
                    size: "1.5 Liters",
                    price: "₦3,800",
                    tag: "Best Seller",
                    desc: "Plant-based, deep clean, color safe",
                  },
                  {
                    id: "prod-2",
                    name: "SoftBreeze Fabric Conditioner",
                    size: "1.0 Liter",
                    price: "₦2,500",
                    tag: "Lavender",
                    desc: "Ultra soft touch & 14-day freshness",
                  },
                  {
                    id: "prod-3",
                    name: "OxyAction Spot Stain Remover",
                    size: "500 ml",
                    price: "₦1,900",
                    tag: "Tough Stains",
                    desc: "Removes oil, ink, wine, and coffee",
                  },
                  {
                    id: "prod-4",
                    name: "Heavy Duty Breathable Hamper",
                    size: "Large (45L)",
                    price: "₦4,500",
                    tag: "Durable",
                    desc: "Reinforced straps, moisture repellent",
                  },
                  {
                    id: "prod-5",
                    name: "Cedar Wood Fresh Blocks (6pc)",
                    size: "6 Blocks",
                    price: "₦2,200",
                    tag: "Natural",
                    desc: "Aromatic moth & moisture protection",
                  },
                  {
                    id: "prod-6",
                    name: "Lint & Fiber Travel Roller",
                    size: "60 Sheets",
                    price: "₦1,500",
                    tag: "Garment Care",
                    desc: "Quick suit & dress detailing on the go",
                  },
                ].map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-3xl border border-[#DDEAF0] dark:border-[#284457] bg-white dark:bg-[#102334] p-3.5 shadow-sm hover:border-[#0FFFFF] transition-all"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="rounded-full bg-[#0FFFFF]/20 dark:bg-[#0FFFFF]/15 px-2 py-0.5 text-[9px] font-black text-[#0284C7] dark:text-[#0FFFFF]">
                          {p.tag}
                        </span>
                        <span className="text-[10px] text-[#526579] dark:text-[#A8BBC9]">{p.size}</span>
                      </div>
                      <div className="h-16 w-full rounded-2xl bg-[#F4F9FC] dark:bg-[#07131F] flex items-center justify-center mb-2.5">
                        <ShoppingBag size={28} className="text-[#0284C7] dark:text-[#0FFFFF]" />
                      </div>
                      <p className="font-extrabold text-xs text-[#102235] dark:text-[#F4FBFF] line-clamp-1">{p.name}</p>
                      <p className="text-[10px] text-[#526579] dark:text-[#A8BBC9] mt-0.5 line-clamp-2">{p.desc}</p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-[#DDEAF0] dark:border-[#284457] flex items-center justify-between">
                      <span className="font-black text-xs text-[#102235] dark:text-[#F4FBFF]">{p.price}</span>
                      <button
                        onClick={() => showToast(`Added ${p.name} to your upcoming order!`)}
                        className="rounded-xl bg-[#0FFFFF] px-2.5 py-1 text-[10px] font-black text-[#07131F] hover:opacity-90 cursor-pointer shadow-xs"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* ===================== MODALS ===================== */}

        {/* Calling Rider Modal */}
        {callingRider && activeOrder && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center space-y-4 shadow-2xl animate-in fade-in zoom-in-95">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#0FFFFF] animate-pulse">
                <Phone size={28} className="text-slate-900" />
              </div>
              <div>
                <p className="text-xs text-slate-400">Calling Dispatch Rider...</p>
                <h3 className="text-lg font-black mt-1">{activeOrder.rider.name}</h3>
                <p className="text-xs font-mono text-slate-500 mt-1">{activeOrder.rider.phone}</p>
              </div>
              <button
                onClick={() => setCallingRider(false)}
                className="w-full rounded-2xl bg-red-500 py-3 text-xs font-bold text-white hover:bg-red-600 transition-colors cursor-pointer"
              >
                End Call
              </button>
            </div>
          </div>
        )}

        {/* Chatting with Rider Modal */}
        {chattingRider && activeOrder && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white p-5 space-y-3 shadow-2xl flex flex-col h-[520px]">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="grid h-8 w-8 place-items-center rounded-full bg-[#0FFFFF] text-xs font-black">
                    DO
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm">{activeOrder.rider.name}</h3>
                    <p className="text-[10px] text-emerald-600 font-bold">● Online</p>
                  </div>
                </div>
                <button
                  onClick={() => setChattingRider(false)}
                  className="rounded-full p-1.5 hover:bg-slate-100 cursor-pointer text-slate-400"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Chat Message Thread */}
              <div className="flex-1 overflow-y-auto space-y-2 p-1">
                {chatMessages.map((m, idx) => (
                  <div
                    key={idx}
                    className={`flex flex-col ${
                      m.sender === "user" ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2 text-xs ${
                        m.sender === "user"
                          ? "bg-[#0FFFFF] text-slate-900 font-medium"
                          : "bg-slate-100 text-slate-800"
                      }`}
                    >
                      {m.text}
                    </div>
                    <span className="text-[9px] text-slate-400 mt-0.5 px-1">{m.time}</span>
                  </div>
                ))}
              </div>

              {/* Chat Input */}
              <div className="flex items-center gap-2 border-t border-slate-100 pt-3">
                <input
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                  placeholder="Type a message to rider..."
                  className="flex-1 rounded-xl bg-slate-100 px-4 py-2.5 text-xs outline-none focus:ring-2 focus:ring-cyan-400"
                />
                <button
                  onClick={handleSendMessage}
                  className="rounded-xl bg-[#0FFFFF] p-2.5 text-slate-900 hover:opacity-90 cursor-pointer"
                >
                  <Send size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Profile Sub-Modal: Personal Information */}
        {profileModal === "personal" && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-sm">Personal Information</h3>
                <button
                  onClick={() => setProfileModal(null)}
                  className="rounded-full p-1 hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Full Name</label>
                  <input
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    className="w-full rounded-xl bg-slate-100 p-3 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Phone Number</label>
                  <input
                    value={userPhone}
                    onChange={(e) => setUserPhone(e.target.value)}
                    className="w-full rounded-xl bg-slate-100 p-3 outline-none"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-600 block mb-1">Email Address</label>
                  <input
                    value={userEmail}
                    onChange={(e) => setUserEmail(e.target.value)}
                    className="w-full rounded-xl bg-slate-100 p-3 outline-none"
                  />
                </div>
              </div>
              <button
                onClick={handleSaveProfile}
                className="w-full rounded-xl bg-[#0FFFFF] py-3 text-xs font-bold text-slate-900 hover:opacity-90 cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        )}

        {/* Profile Sub-Modal: Saved Addresses */}
        {profileModal === "addresses" && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-sm">Saved Addresses</h3>
                <button
                  onClick={() => setProfileModal(null)}
                  className="rounded-full p-1 hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-2">
                {addresses.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#121c33] text-center border border-dashed border-slate-200 dark:border-slate-800">
                    <MapPin size={22} className="mx-auto text-slate-400 dark:text-slate-500 mb-1.5 opacity-60" />
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">No saved addresses on file</p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 leading-relaxed">
                      Savi respects your privacy. You can provide your pickup location per order without saving it permanently.
                    </p>
                  </div>
                ) : (
                  addresses.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-[#121c33] p-3 text-xs border border-transparent dark:border-slate-800"
                    >
                      <div>
                        <p className="font-bold text-slate-800 dark:text-white">{a.label}</p>
                        <p className="text-slate-500 dark:text-slate-400 mt-0.5">{a.address}</p>
                      </div>
                      <button
                        onClick={() => handleDeleteAddress(a.id)}
                        className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
              <div className="pt-2">
                <div className="flex gap-2">
                  <input
                    value={newAddressInput}
                    onChange={(e) => setNewAddressInput(e.target.value)}
                    placeholder="Add new address (e.g. 14 Admiralty Way)..."
                    className="flex-1 rounded-xl bg-slate-100 px-3 py-2 text-xs outline-none"
                  />
                  <button
                    onClick={handleCreateAddress}
                    className="rounded-xl bg-[#0FFFFF] px-3 py-2 text-xs font-bold cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Profile Sub-Modal: Notifications */}
        {profileModal === "notifications" && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-sm">Notification Channels</h3>
                <button
                  onClick={() => setProfileModal(null)}
                  className="rounded-full p-1 hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-3">
                {[
                  { key: "push" as const, title: "Push Notifications", desc: "Live order updates on screen" },
                  { key: "email" as const, title: "Email Receipts", desc: "Order confirmation invoices" },
                  { key: "sms" as const, title: "SMS Updates", desc: "Pickup & delivery notifications" },
                ].map((item) => (
                  <div key={item.key} className="flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-800">{item.title}</p>
                      <p className="text-slate-400 text-[11px]">{item.desc}</p>
                    </div>
                    <button
                      onClick={() =>
                        setNotificationSettings((prev) => ({
                          ...prev,
                          [item.key]: !prev[item.key],
                        }))
                      }
                      className={`h-6 w-11 rounded-full transition-colors cursor-pointer relative p-0.5 ${
                        notificationSettings[item.key] ? "bg-[#0FFFFF]" : "bg-slate-200"
                      }`}
                    >
                      <div
                        className={`h-5 w-5 rounded-full bg-white transition-transform ${
                          notificationSettings[item.key] ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
              <button
                onClick={() => {
                  setProfileModal(null);
                  showToast("Notification preferences updated!");
                }}
                className="w-full rounded-xl bg-[#0FFFFF] py-3 text-xs font-bold text-slate-900 hover:opacity-90 cursor-pointer mt-2"
              >
                Done
              </button>
            </div>
          </div>
        )}

        {/* Profile Sub-Modal: Help & Support */}
        {profileModal === "support" && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-sm">Help & Support</h3>
                <button
                  onClick={() => setProfileModal(null)}
                  className="rounded-full p-1 hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-slate-800">Operating Hours</p>
                  <p className="text-slate-500 mt-1">Monday - Saturday: 7:00 AM – 8:00 PM</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-slate-800">Support Hotline</p>
                  <p className="text-slate-500 mt-1">+234 1 800 SAVI LAUNDRY</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-bold text-slate-800">Email Support</p>
                  <p className="text-slate-500 mt-1">support@savi-app.com</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setProfileModal(null);
                  showToast("Support ticket request sent!");
                }}
                className="w-full rounded-xl bg-[#0FFFFF] py-3 text-xs font-bold text-slate-900 cursor-pointer"
              >
                Request Callback
              </button>
            </div>
          </div>
        )}

        {/* Profile Sub-Modal: Privacy & Security */}
        {profileModal === "privacy" && (
          <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between">
                <h3 className="font-black text-sm">Privacy & Security</h3>
                <button
                  onClick={() => setProfileModal(null)}
                  className="rounded-full p-1 hover:bg-slate-100 text-slate-400 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <span>Biometric Login</span>
                  <span className="font-bold text-emerald-600">Enabled</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <span>Two-Factor Authentication</span>
                  <span className="font-bold text-emerald-600">Active</span>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50">
                  <span>Data Encryption</span>
                  <span className="font-bold text-slate-500">AES-256</span>
                </div>
              </div>
              <button
                onClick={() => {
                  setProfileModal(null);
                  showToast("Security settings refreshed");
                }}
                className="w-full rounded-xl bg-[#0FFFFF] py-3 text-xs font-bold text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Google Map Location Picker Modal */}
        <GoogleMapPickerModal
          isOpen={showMapPicker}
          onClose={() => setShowMapPicker(false)}
          initialLat={orderLat}
          initialLng={orderLng}
          initialStreet={orderStreet}
          initialLandmark={orderLandmark}
          onConfirm={({ street, landmark, city, lat, lng }) => {
            setOrderStreet(street);
            setOrderLandmark(landmark);
            setOrderCity(city);
            setOrderLat(lat);
            setOrderLng(lng);
            showToast("Location confirmed & address updated!");
          }}
        />

        {/* Support Modal */}
        {showSupportModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#102334] border border-[#DDEAF0] dark:border-[#284457] p-6 space-y-4 shadow-2xl text-[#102235] dark:text-[#F4FBFF]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="grid h-8 w-8 place-items-center rounded-xl bg-amber-500/20 text-amber-500">
                    <Headphones size={18} />
                  </div>
                  <h3 className="font-black text-sm">Savi Customer Care</h3>
                </div>
                <button
                  onClick={() => setShowSupportModal(false)}
                  className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#526579] dark:text-[#A8BBC9] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <a
                  href="tel:+23418007284"
                  className="flex items-center justify-between p-3 rounded-2xl bg-[#F4F9FC] dark:bg-[#07131F] hover:border-[#0FFFFF] border border-transparent transition-all"
                >
                  <div className="flex items-center gap-2.5">
                    <Phone size={16} className="text-[#0284C7] dark:text-[#0FFFFF]" />
                    <div>
                      <p className="font-extrabold text-[#102235] dark:text-[#F4FBFF]">Direct Hotline</p>
                      <p className="text-[11px] text-[#526579] dark:text-[#A8BBC9]">+234 1 800 SAVI LAUNDRY</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-[#0284C7] dark:text-[#0FFFFF]">Call Now →</span>
                </a>

                <div className="p-3 rounded-2xl bg-[#F4F9FC] dark:bg-[#07131F]">
                  <p className="font-extrabold text-[#102235] dark:text-[#F4FBFF]">Operating Hours</p>
                  <p className="text-[11px] text-[#526579] dark:text-[#A8BBC9] mt-0.5">Mon – Sat: 7:00 AM – 8:00 PM</p>
                </div>

                <div className="p-3 rounded-2xl bg-[#F4F9FC] dark:bg-[#07131F]">
                  <p className="font-extrabold text-[#102235] dark:text-[#F4FBFF]">Email Support</p>
                  <p className="text-[11px] text-[#526579] dark:text-[#A8BBC9] mt-0.5">support@savi-app.com</p>
                </div>
              </div>

              <button
                onClick={() => {
                  setShowSupportModal(false);
                  showToast("Priority callback scheduled! An agent will call in 5 mins.");
                }}
                className="w-full rounded-2xl bg-[#0FFFFF] py-3 text-xs font-black text-[#07131F] hover:opacity-95 transition-opacity cursor-pointer shadow-md"
              >
                Request Priority Callback
              </button>
            </div>
          </div>
        )}

        {/* AI Laundry Care Assistant Modal */}
        {showAiModal && (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#102334] border border-[#DDEAF0] dark:border-[#284457] p-6 space-y-4 shadow-2xl text-[#102235] dark:text-[#F4FBFF]">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#0FFFFF] text-[#07131F]">
                    <Bot size={18} />
                  </div>
                  <div>
                    <h3 className="font-black text-sm">Savi AI Laundry Guide</h3>
                    <p className="text-[10px] text-[#526579] dark:text-[#A8BBC9]">Instant fabric & stain advice</p>
                  </div>
                </div>
                <button
                  onClick={() => setShowAiModal(false)}
                  className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#526579] dark:text-[#A8BBC9] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold text-[#526579] dark:text-[#A8BBC9]">Quick Advice Topics:</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Palm oil stains",
                    "Red wine / coffee",
                    "Silk & lace care",
                    "Iron heat settings",
                  ].map((topic) => (
                    <button
                      key={topic}
                      onClick={() => {
                        setAiLoading(true);
                        setTimeout(() => {
                          setAiLoading(false);
                          if (topic.includes("oil")) {
                            setAiAnswer("For oil/stew stains: Dab gently with dish soap or talc before washing. Hand it to our Wash & Fold team and mark 'Pre-treat stain'!");
                          } else if (topic.includes("wine")) {
                            setAiAnswer("For wine/coffee: Blot with cold water immediately. Do not use hot water. Our Dry Cleaning service uses enzymatic solvents for this.");
                          } else if (topic.includes("Silk")) {
                            setAiAnswer("Delicate fabrics like raw silk, organza, and embroidery require professional dry cleaning to preserve texture and prevent shrinkage.");
                          } else {
                            setAiAnswer("Always check care labels: Linen & cotton tolerate medium-high heat, while synthetics and blends require low heat and steam.");
                          }
                        }, 400);
                      }}
                      className="px-2.5 py-1 rounded-xl bg-[#F4F9FC] dark:bg-[#07131F] border border-[#DDEAF0] dark:border-[#284457] text-[10px] font-bold hover:border-[#0FFFFF] cursor-pointer"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>

              {aiAnswer && (
                <div className="rounded-2xl bg-[#0FFFFF]/10 border border-[#0FFFFF]/30 p-3 text-xs leading-relaxed text-[#102235] dark:text-[#F4FBFF]">
                  <p className="font-black text-[11px] text-[#0284C7] dark:text-[#0FFFFF] mb-1">AI Recommendation:</p>
                  {aiAnswer}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  value={aiQuestion}
                  onChange={(e) => setAiQuestion(e.target.value)}
                  placeholder="Ask any fabric or wash question..."
                  className="flex-1 rounded-2xl bg-[#F4F9FC] dark:bg-[#07131F] border border-[#DDEAF0] dark:border-[#284457] px-3.5 py-2.5 text-xs outline-none focus:ring-2 focus:ring-[#0FFFFF]"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && aiQuestion.trim()) {
                      setAiLoading(true);
                      setTimeout(() => {
                        setAiLoading(false);
                        setAiAnswer(`For "${aiQuestion}": Our certified laundry specialists will inspect the garment weave and handle it according to international fabric care standards.`);
                        setAiQuestion("");
                      }, 500);
                    }
                  }}
                />
                <button
                  disabled={!aiQuestion.trim() || aiLoading}
                  onClick={() => {
                    setAiLoading(true);
                    setTimeout(() => {
                      setAiLoading(false);
                      setAiAnswer(`For "${aiQuestion}": Our certified laundry specialists will inspect the garment weave and handle it according to international fabric care standards.`);
                      setAiQuestion("");
                    }, 500);
                  }}
                  className="rounded-2xl bg-[#0FFFFF] px-3 text-[#07131F] font-bold disabled:opacity-50 cursor-pointer"
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Fixed Bottom Navigation Bar matching mobile-light.png & mobile-dark.png */}
        <nav className="fixed bottom-0 left-1/2 z-40 flex w-full max-w-md -translate-x-1/2 items-center justify-between border-t border-[#DDEAF0] dark:border-[#284457] bg-white/95 dark:bg-[#07131F]/95 backdrop-blur px-6 py-2 shadow-2xl">
          {/* Home */}
          <button
            onClick={() => setTab("home")}
            className={`flex flex-col items-center gap-1 text-[10px] font-black cursor-pointer transition-colors ${
              tab === "home" ? "text-[#0284C7] dark:text-[#0FFFFF]" : "text-[#526579] dark:text-[#A8BBC9] hover:text-[#102235] dark:hover:text-white"
            }`}
          >
            <Home size={20} className={tab === "home" ? "stroke-[2.5]" : "stroke-2"} />
            <span>Home</span>
          </button>

          {/* Orders */}
          <button
            onClick={() => setTab("orders")}
            className={`flex flex-col items-center gap-1 text-[10px] font-black cursor-pointer transition-colors ${
              tab === "orders" ? "text-[#0284C7] dark:text-[#0FFFFF]" : "text-[#526579] dark:text-[#A8BBC9] hover:text-[#102235] dark:hover:text-white"
            }`}
          >
            <Package size={20} className={tab === "orders" ? "stroke-[2.5]" : "stroke-2"} />
            <span>Orders</span>
          </button>

          {/* Center Floating Cyan '+' Button */}
          <div className="relative -top-5">
            <button
              onClick={() => {
                setSelectedServiceId("s0000000-0000-0000-0000-000000000001");
                setTab("services");
              }}
              className="grid h-13 w-13 place-items-center rounded-full bg-[#0FFFFF] text-[#07131F] shadow-[0_4px_16px_rgba(15,255,255,0.45)] hover:scale-105 active:scale-95 transition-all cursor-pointer ring-4 ring-white dark:ring-[#0c1a29]"
              aria-label="New Laundry Booking"
              title="Book Laundry"
            >
              <Plus size={26} strokeWidth={3} />
            </button>
          </div>

          {/* Shop */}
          <button
            onClick={() => setTab("shop")}
            className={`flex flex-col items-center gap-1 text-[10px] font-black cursor-pointer transition-colors ${
              tab === "shop" ? "text-[#0284C7] dark:text-[#0FFFFF]" : "text-[#526579] dark:text-[#A8BBC9] hover:text-[#102235] dark:hover:text-white"
            }`}
          >
            <ShoppingBag size={20} className={tab === "shop" ? "stroke-[2.5]" : "stroke-2"} />
            <span>Shop</span>
          </button>

          {/* Profile */}
          <button
            onClick={() => setTab("profile")}
            className={`flex flex-col items-center gap-1 text-[10px] font-black cursor-pointer transition-colors ${
              tab === "profile" ? "text-[#0284C7] dark:text-[#0FFFFF]" : "text-[#526579] dark:text-[#A8BBC9] hover:text-[#102235] dark:hover:text-white"
            }`}
          >
            <UserRound size={20} className={tab === "profile" ? "stroke-[2.5]" : "stroke-2"} />
            <span>Profile</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
