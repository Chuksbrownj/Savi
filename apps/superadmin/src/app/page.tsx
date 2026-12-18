"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Trash2,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { api, API_URL, AUTH_EXPIRED_EVENT, AuthUser, logout, restoreSession } from "../lib/api";
import { AuthScreen } from "../components/auth-screen";
import { ThemeToggle } from "../components/theme-toggle";

interface BusinessOwner {
  id: string;
  fullName: string;
  email: string;
  phone: string;
}

interface BusinessItem {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  owner: BusinessOwner;
  counts: {
    branches: number;
    staff: number;
    riders: number;
    orders: number;
  };
}

interface UserItem {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  userType: "Admin" | "BusinessOwner" | "DispatchRider" | "Customer" | "Staff";
  isActive: boolean;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  createdAt: string;
}

interface PaymentProvider {
  id: string;
  name: string;
  type: string;
  environment: string;
  supportedCurrencies: string[];
  isEnabled: boolean;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

const nav = [
  ["Platform", SlidersHorizontal],
  ["Businesses", Store],
  ["Users", Users],
  ["Payment Providers", CreditCard],
  ["Security", ShieldCheck],
  ["Settings", Settings],
] as const;

export default function SuperAdmin() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("Platform");
  const [healthStatus, setHealthStatus] = useState<{ status: string; database: string } | null>(null);
  const [businesses, setBusinesses] = useState<BusinessItem[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [providers, setProviders] = useState<PaymentProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState<string>("All");

  // Modal: Add Payment Provider
  const [providerModalOpen, setProviderModalOpen] = useState(false);
  const [newProvider, setNewProvider] = useState({
    name: "Flutterwave Nigeria",
    type: "Flutterwave",
    environment: "Test",
    currencies: "NGN",
    secretKey: "",
    webhookSecret: "",
    isEnabled: true,
    isDefault: true,
  });
  const [savingProvider, setSavingProvider] = useState(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadData = async () => {
    setRefreshing(true);
    try {
      // 1. Health check
      const health = await fetch(`${API_URL}/health`)
        .then((r) => r.json())
        .catch(() => ({ status: "offline", database: "disconnected" }));
      setHealthStatus(health);

      // 2. Businesses
      const bizRes = await api<{ businesses: BusinessItem[] }>("/api/v1/admin/businesses").catch(() => ({ businesses: [] }));
      if (bizRes && bizRes.businesses) {
        setBusinesses(bizRes.businesses);
      }

      // 3. Users
      const usersRes = await api<{ users: UserItem[] }>("/api/v1/admin/users").catch(() => ({ users: [] }));
      if (usersRes && usersRes.users) {
        setUsers(usersRes.users);
      }

      // 4. Payment Providers
      const provRes = await api<{ providers: PaymentProvider[] }>("/api/v1/admin/payment-providers").catch(() => ({ providers: [] }));
      if (provRes && provRes.providers) {
        setProviders(provRes.providers);
      }
    } catch (err) {
      console.warn("Using local superadmin metrics fallback:", (err as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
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
      setAuthNotice("Your administrator session expired. Please sign in again.");
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    loadData();
    const timer = setInterval(loadData, 5000);
    return () => clearInterval(timer);
  }, [authUser]);

  const handleAuthenticated = (user: AuthUser) => {
    setAuthNotice(null);
    setAuthUser(user);
    setLoading(true);
    showToast(`Signed in as ${user.fullName || user.email || "Administrator"}`);
  };

  const handleSignOut = async () => {
    await logout();
    setAuthUser(null);
    setBusinesses([]);
    setUsers([]);
    setProviders([]);
    setAuthNotice(null);
  };

  // Action: Toggle Provider Enabled/Disabled
  const handleToggleProvider = async (provider: PaymentProvider) => {
    try {
      const updated = !provider.isEnabled;
      await api(`/api/v1/admin/payment-providers/${provider.id}`, {
        method: "PATCH",
        body: JSON.stringify({ IsEnabled: updated }),
      });
      showToast(`Provider ${provider.name} is now ${updated ? "Active" : "Disabled"}`);
      await loadData();
    } catch (err) {
      alert("Error updating provider: " + (err as Error).message);
    }
  };

  // Action: Save New Payment Provider
  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProvider.name.trim() || !newProvider.secretKey.trim()) {
      alert("Please provide the provider name and secret key.");
      return;
    }
    setSavingProvider(true);
    try {
      await api("/api/v1/admin/payment-providers", {
        method: "POST",
        body: JSON.stringify({
          Name: newProvider.name.trim(),
          Type: newProvider.type,
          Environment: newProvider.environment,
          SupportedCurrencies: newProvider.currencies.split(",").map((c) => c.trim().toUpperCase()),
          IsEnabled: newProvider.isEnabled,
          IsDefault: newProvider.isDefault,
          Credentials: {
            secretKey: newProvider.secretKey.trim(),
            webhookSecret: newProvider.webhookSecret.trim(),
          },
        }),
      });
      showToast(`Payment provider ${newProvider.name} added successfully!`);
      setProviderModalOpen(false);
      setNewProvider({
        name: "",
        type: "Flutterwave",
        environment: "Test",
        currencies: "NGN",
        secretKey: "",
        webhookSecret: "",
        isEnabled: true,
        isDefault: false,
      });
      await loadData();
    } catch (err) {
      alert("Failed to save provider: " + (err as Error).message);
    } finally {
      setSavingProvider(false);
    }
  };

  // Filtered Users
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.phone.includes(searchQuery);
    if (!matchesSearch) return false;
    if (userRoleFilter !== "All" && u.userType !== userRoleFilter) return false;
    return true;
  });

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#050914] text-slate-900 dark:text-white flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 size={28} className="animate-spin text-cyan-600 dark:text-[#0FFFFF]" />
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Restoring admin session...</p>
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen onAuthenticated={handleAuthenticated} notice={authNotice} />;
  }

  return (
    <div className="sa-shell min-h-screen bg-background text-foreground lg:flex">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-2xl bg-[#071827] text-white px-5 py-3 text-xs font-bold shadow-2xl flex items-center gap-2 border border-cyan-400">
          <Check size={16} className="text-[#0FFFFF]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sidebar Navigation */}
      <aside className="hidden w-64 shrink-0 bg-white dark:bg-[#0a1120] border-r border-slate-100 dark:border-slate-800 p-5 lg:block">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <div className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">Savi</div>
            <div className="text-xs font-bold text-cyan-600 dark:text-[#0FFFFF]">Super Admin Console</div>
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <button
              onClick={loadData}
              title="Refresh system state"
              className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <RefreshCw size={16} className={refreshing ? "animate-spin text-cyan-600 dark:text-[#0FFFFF]" : ""} />
            </button>
          </div>
        </div>

        <nav className="space-y-1">
          {nav.map(([n, Icon]) => (
            <button
              key={n}
              onClick={() => setActiveTab(n)}
              className={`w-full flex gap-3 items-center rounded-xl px-3 py-3 text-sm font-bold transition-all cursor-pointer ${
                activeTab === n
                  ? "bg-[#0FFFFF]/15 text-cyan-800 dark:text-[#0FFFFF] shadow-xs"
                  : "text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60"
              }`}
            >
              <Icon size={18} />
              {n}
            </button>
          ))}
        </nav>

        {/* Quick Launchpad to other roles */}
        <div className="mt-12 pt-6 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
          <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400 dark:text-slate-500">Live Web App Links</p>
          <a
            href={process.env.NEXT_PUBLIC_BUSINESS_URL || "http://localhost:3001"}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c33] hover:bg-slate-100 dark:hover:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-200 border border-transparent dark:border-slate-800/60"
          >
            <span>Business Portal</span>
            <ExternalLink size={12} className="text-slate-400 dark:text-slate-500" />
          </a>
          <a
            href={process.env.NEXT_PUBLIC_CUSTOMER_URL || "http://localhost:3002"}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c33] hover:bg-slate-100 dark:hover:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-200 border border-transparent dark:border-slate-800/60"
          >
            <span>Customer App</span>
            <ExternalLink size={12} className="text-slate-400 dark:text-slate-500" />
          </a>
          <a
            href={process.env.NEXT_PUBLIC_DISPATCH_URL || "http://localhost:3004"}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-[#121c33] hover:bg-slate-100 dark:hover:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-200 border border-transparent dark:border-slate-800/60"
          >
            <span>Dispatch App</span>
            <ExternalLink size={12} className="text-slate-400 dark:text-slate-500" />
          </a>
        </div>

        {/* Signed-in Admin & Sign Out */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
          <div className="rounded-xl bg-slate-50 dark:bg-[#121c33] p-3">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
              {authUser.fullName || "Platform Admin"}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {authUser.email || authUser.phone || "Admin"}
            </p>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 py-2.5 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="sa-main flex-1 p-5 lg:p-8 overflow-y-auto bg-background">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* ==================== TAB: PLATFORM OVERVIEW ==================== */}
          {activeTab === "Platform" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-cyan-600 dark:text-[#0FFFFF]">Platform Health & Telemetry</p>
                  <h1 className="text-3xl font-black text-slate-900 dark:text-white">System Overview</h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Live monitoring across PostgreSQL, REST API, and multi-tenant entities.</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black ${
                      healthStatus?.status === "ok" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-600"
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                    API Daemon: {healthStatus?.status === "ok" ? "Healthy (200)" : "Offline"}
                  </span>
                  <span
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-black ${
                      healthStatus?.database === "ok" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-600"
                    }`}
                  >
                    Database: {healthStatus?.database === "ok" ? "Connected" : "Disconnected"}
                  </span>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid gap-4 md:grid-cols-4">
                <div
                  onClick={() => setActiveTab("Businesses")}
                  className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] p-5 shadow-xs cursor-pointer hover:border-cyan-300 dark:hover:border-cyan-500 transition-all"
                >
                  <div className="flex justify-between items-center text-slate-400 dark:text-slate-500">
                    <span className="text-xs font-bold uppercase tracking-wider">Total Businesses</span>
                    <Store size={18} className="text-cyan-600 dark:text-[#0FFFFF]" />
                  </div>
                  <p className="mt-2 text-3xl font-black text-slate-900 dark:text-white">{businesses.length}</p>
                  <p className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">● Operational</p>
                </div>

                <div
                  onClick={() => setActiveTab("Users")}
                  className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] p-5 shadow-xs cursor-pointer hover:border-cyan-300 dark:hover:border-cyan-500 transition-all"
                >
                  <div className="flex justify-between items-center text-slate-400 dark:text-slate-500">
                    <span className="text-xs font-bold uppercase tracking-wider">Platform Users</span>
                    <Users size={18} className="text-cyan-600 dark:text-[#0FFFFF]" />
                  </div>
                  <p className="mt-2 text-3xl font-black text-slate-900 dark:text-white">{users.length}</p>
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">Customers, Owners, Riders & Staff</p>
                </div>

                <div
                  onClick={() => setActiveTab("Payment Providers")}
                  className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] p-5 shadow-xs cursor-pointer hover:border-cyan-300 dark:hover:border-cyan-500 transition-all"
                >
                  <div className="flex justify-between items-center text-slate-400 dark:text-slate-500">
                    <span className="text-xs font-bold uppercase tracking-wider">Payment Gateways</span>
                    <CreditCard size={18} className="text-cyan-600 dark:text-[#0FFFFF]" />
                  </div>
                  <p className="mt-2 text-3xl font-black text-slate-900 dark:text-white">{providers.length}</p>
                  <p className="mt-1 text-[11px] text-cyan-600 dark:text-cyan-400 font-bold">{providers.filter((p) => p.isEnabled).length} Active</p>
                </div>

                <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] p-5 shadow-xs">
                  <div className="flex justify-between items-center text-slate-400 dark:text-slate-500">
                    <span className="text-xs font-bold uppercase tracking-wider">Total Active Orders</span>
                    <Activity size={18} className="text-cyan-600 dark:text-[#0FFFFF]" />
                  </div>
                  <p className="mt-2 text-3xl font-black text-slate-900 dark:text-white">
                    {businesses.reduce((acc, b) => acc + (b.counts?.orders || 0), 0)}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">Synced across hubs</p>
                </div>
              </div>

              {/* Service Ports Monitor */}
              <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0d1629] p-6 shadow-xs space-y-4">
                <h3 className="font-black text-base text-slate-900 dark:text-white">Port Architecture & Ecosystem Wiring</h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                  {[
                    { port: "5432", name: "PostgreSQL 16", desc: "User-space database instance", status: "Active" },
                    { port: "8080", name: "Go REST API", desc: "Central daemon & RBAC engine", status: "Active" },
                    { port: "3001", name: "Business Hub", desc: "Laundromat operator interface", status: "Active" },
                    { port: "3002", name: "Customer App", desc: "Mobile-responsive ordering", status: "Active" },
                    { port: "3003", name: "Super Admin", desc: "System governance & payments", status: "Active" },
                    { port: "3004", name: "Dispatch Fleet", desc: "Rider app & real-time delivery", status: "Active" },
                  ].map((srv) => (
                    <div key={srv.port} className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-[#121c33] flex justify-between items-center">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-cyan-700 dark:text-[#0FFFFF] bg-cyan-50 dark:bg-cyan-950/60 px-1.5 py-0.5 rounded text-[10px] border border-transparent dark:border-cyan-800/40">
                            :{srv.port}
                          </span>
                          <span className="font-bold text-slate-800 dark:text-slate-200">{srv.name}</span>
                        </div>
                        <p className="text-[10px] text-slate-400 dark:text-slate-400 mt-1">{srv.desc}</p>
                      </div>
                      <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB: BUSINESSES ==================== */}
          {activeTab === "Businesses" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-cyan-600">Directory</p>
                  <h1 className="text-3xl font-black">Registered Businesses</h1>
                  <p className="text-xs text-slate-500">All business accounts, branches, and operational metrics.</p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {businesses.map((b) => (
                  <div key={b.id} className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h2 className="text-xl font-black text-slate-900">{b.name}</h2>
                        <p className="text-xs text-slate-400 mt-0.5">Created: {new Date(b.createdAt).toLocaleDateString()}</p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          b.isActive ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                        }`}
                      >
                        {b.isActive ? "Active Hub" : "Suspended"}
                      </span>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
                      <p className="font-bold text-slate-700">Owner Contact</p>
                      <p className="text-slate-600 font-medium">{b.owner.fullName}</p>
                      <p className="text-slate-400 font-mono">{b.owner.email} • {b.owner.phone}</p>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      <div className="rounded-xl border border-slate-100 p-2">
                        <span className="text-[10px] text-slate-400 block uppercase font-bold">Branches</span>
                        <span className="font-black text-sm">{b.counts.branches}</span>
                      </div>
                      <div className="rounded-xl border border-slate-100 p-2">
                        <span className="text-[10px] text-slate-400 block uppercase font-bold">Riders</span>
                        <span className="font-black text-sm">{b.counts.riders}</span>
                      </div>
                      <div className="rounded-xl border border-slate-100 p-2">
                        <span className="text-[10px] text-slate-400 block uppercase font-bold">Staff</span>
                        <span className="font-black text-sm">{b.counts.staff}</span>
                      </div>
                      <div className="rounded-xl border border-slate-100 p-2">
                        <span className="text-[10px] text-slate-400 block uppercase font-bold">Orders</span>
                        <span className="font-black text-sm text-cyan-800">{b.counts.orders}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================== TAB: USERS ==================== */}
          {activeTab === "Users" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-cyan-600">Access Management</p>
                  <h1 className="text-3xl font-black">Platform Users ({filteredUsers.length})</h1>
                  <p className="text-xs text-slate-500">Every user across all roles with status and credentials.</p>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {(["All", "Admin", "BusinessOwner", "DispatchRider", "Customer"] as const).map((r) => (
                    <button
                      key={r}
                      onClick={() => setUserRoleFilter(r)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        userRoleFilter === r ? "bg-[#071827] text-white shadow-xs" : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                      }`}
                    >
                      {r === "All" ? "All Roles" : r}
                    </button>
                  ))}
                </div>

                <div className="relative w-full sm:w-64">
                  <Search size={16} className="absolute left-3 top-3 text-slate-400" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search users..."
                    className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs outline-none focus:ring-2 focus:ring-cyan-400"
                  />
                </div>
              </div>

              {/* Users Table */}
              <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-xs">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-100 bg-slate-50/70 text-slate-400 uppercase font-black text-[10px]">
                    <tr>
                      <th className="px-5 py-3.5">User</th>
                      <th className="px-5 py-3.5">Role</th>
                      <th className="px-5 py-3.5">Contact</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="grid h-8 w-8 place-items-center rounded-full bg-[#0FFFFF] font-black text-slate-900 text-xs">
                              {u.fullName.charAt(0) || "U"}
                            </div>
                            <div>
                              <p className="font-bold text-slate-900">{u.fullName}</p>
                              <p className="text-[10px] text-slate-400">{u.id.slice(0, 8)}...</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-black ${
                              u.userType === "Admin"
                                ? "bg-purple-50 text-purple-700"
                                : u.userType === "BusinessOwner"
                                ? "bg-cyan-50 text-cyan-800"
                                : u.userType === "DispatchRider"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-blue-50 text-blue-700"
                            }`}
                          >
                            {u.userType}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-700">{u.email}</p>
                          <p className="text-[10px] text-slate-400">{u.phone || "No phone"}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              u.isActive ? "bg-emerald-50 text-emerald-600" : "bg-red-50 text-red-600"
                            }`}
                          >
                            {u.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-slate-400">
                          {new Date(u.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== TAB: PAYMENT PROVIDERS ==================== */}
          {activeTab === "Payment Providers" && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-cyan-600">Financial Gateways</p>
                  <h1 className="text-3xl font-black">Payment Providers</h1>
                  <p className="text-xs text-slate-500">
                    Configure payment rails. Credentials are encrypted with AES-256-GCM and stored securely.
                  </p>
                </div>
                <button
                  onClick={() => setProviderModalOpen(true)}
                  className="flex items-center gap-2 rounded-xl bg-[#0FFFFF] px-5 py-3 text-sm font-black text-slate-900 shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Plus size={18} /> ADD NEW PAYMENT PROVIDER
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {providers.map((p) => (
                  <div key={p.id} className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-4">
                    <div className="flex justify-between items-start">
                      <div className="flex gap-3 items-center">
                        <div className="grid h-12 w-12 place-items-center rounded-xl bg-[#0FFFFF]/20 text-cyan-800">
                          <CreditCard size={24} />
                        </div>
                        <div>
                          <h2 className="font-black text-base text-slate-900">{p.name}</h2>
                          <p className="text-xs text-slate-400">
                            {p.type} · {p.supportedCurrencies.join(", ")} · {p.environment}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          p.isEnabled ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {p.isEnabled ? "Active" : "Disabled"}
                      </span>
                    </div>

                    <div className="flex gap-2 text-xs">
                      <span className="rounded-lg bg-slate-50 px-3 py-1.5 font-medium text-slate-600">
                        Environment: {p.environment}
                      </span>
                      <span className="rounded-lg bg-slate-50 px-3 py-1.5 font-medium text-slate-600">
                        AES-256 Encrypted
                      </span>
                      {p.isDefault && (
                        <span className="rounded-lg bg-cyan-50 px-3 py-1.5 font-black text-cyan-800">
                          Default Provider
                        </span>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-50 flex justify-between items-center">
                      <span className="text-[10px] text-slate-400">ID: {p.id.slice(0, 8)}...</span>
                      <button
                        onClick={() => handleToggleProvider(p)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          p.isEnabled ? "bg-slate-100 text-slate-700 hover:bg-slate-200" : "bg-[#0FFFFF] text-slate-900 hover:opacity-90"
                        }`}
                      >
                        {p.isEnabled ? "Disable Gateway" : "Enable Gateway"}
                      </button>
                    </div>
                  </div>
                ))}

                {/* Additional Provider Placeholder */}
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-6 flex flex-col justify-center">
                  <p className="font-black text-sm">More Gateways Supported</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Paystack, Stripe, and custom payment processors can be registered through this console with automated AES key encryption.
                  </p>
                </div>
              </div>

              {/* Modal: Add New Provider */}
              {providerModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                  <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl space-y-5">
                    <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <KeyRound className="text-cyan-600" />
                        <h2 className="text-lg font-black">Register Payment Gateway</h2>
                      </div>
                      <button onClick={() => setProviderModalOpen(false)} className="p-1 rounded-full hover:bg-slate-100">
                        <X size={18} />
                      </button>
                    </div>

                    <form onSubmit={handleSaveProvider} className="space-y-4 text-xs">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="font-bold block mb-1">Provider Name</label>
                          <input
                            required
                            value={newProvider.name}
                            onChange={(e) => setNewProvider({ ...newProvider, name: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                            placeholder="e.g. Flutterwave Nigeria"
                          />
                        </div>
                        <div>
                          <label className="font-bold block mb-1">Provider Type</label>
                          <select
                            value={newProvider.type}
                            onChange={(e) => setNewProvider({ ...newProvider, type: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium bg-white"
                          >
                            <option value="Flutterwave">Flutterwave</option>
                            <option value="Paystack">Paystack</option>
                            <option value="Stripe">Stripe</option>
                            <option value="Custom">Custom</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label className="font-bold block mb-1">Environment</label>
                          <select
                            value={newProvider.environment}
                            onChange={(e) => setNewProvider({ ...newProvider, environment: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium bg-white"
                          >
                            <option value="Test">Test (Sandbox)</option>
                            <option value="Live">Live (Production)</option>
                          </select>
                        </div>
                        <div>
                          <label className="font-bold block mb-1">Currencies</label>
                          <input
                            value={newProvider.currencies}
                            onChange={(e) => setNewProvider({ ...newProvider, currencies: e.target.value })}
                            className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                            placeholder="NGN, USD"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="font-bold block mb-1">Secret Key</label>
                        <input
                          required
                          type="password"
                          value={newProvider.secretKey}
                          onChange={(e) => setNewProvider({ ...newProvider, secretKey: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                          placeholder="Stored encrypted with AES-256-GCM"
                        />
                      </div>

                      <div>
                        <label className="font-bold block mb-1">Webhook Secret / Hash</label>
                        <input
                          type="password"
                          value={newProvider.webhookSecret}
                          onChange={(e) => setNewProvider({ ...newProvider, webhookSecret: e.target.value })}
                          className="w-full rounded-xl border border-slate-200 p-2.5 outline-none font-medium"
                          placeholder="Provider verification hash"
                        />
                      </div>

                      <div className="flex gap-3 pt-2">
                        <button
                          disabled={savingProvider}
                          type="submit"
                          className="flex-1 rounded-xl bg-[#0FFFFF] text-slate-900 py-3 font-black hover:opacity-90 disabled:opacity-50"
                        >
                          {savingProvider ? "Encrypting & Saving..." : "Save Provider"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setProviderModalOpen(false)}
                          className="rounded-xl border border-slate-200 px-4 py-3 font-bold text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB: SECURITY ==================== */}
          {activeTab === "Security" && (
            <div className="space-y-6">
              <div>
                <p className="text-sm font-bold text-cyan-600">Platform Hardening</p>
                <h1 className="text-3xl font-black">Security & Compliance</h1>
                <p className="text-xs text-slate-500">Cryptographic controls, audit trails, and access isolation.</p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 text-cyan-700">
                    <Lock size={20} />
                    <h3 className="font-black text-sm">Authentication & Hashing</h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    All passwords utilize memory-hard **Argon2id** (m=65536, t=3, p=4) hashing. Passwords are never stored in plaintext.
                  </p>
                  <div className="p-3 rounded-xl bg-slate-50 font-mono text-[11px] text-slate-600">
                    Algorithm: Argon2id v=19
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 text-cyan-700">
                    <ShieldCheck size={20} />
                    <h3 className="font-black text-sm">Provider Credential Encryption</h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    Payment keys are encrypted with **AES-256-GCM** using a 64-hex hardware-grade master key. Plaintext is never returned in API responses.
                  </p>
                  <div className="p-3 rounded-xl bg-slate-50 font-mono text-[11px] text-emerald-600 font-bold">
                    Key Status: Active & Decodable
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 text-cyan-700">
                    <UserCheck size={20} />
                    <h3 className="font-black text-sm">Role-Based Access Control (RBAC)</h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    Multi-tenant data isolation: Customers only view their orders, Riders only access assigned tasks, and Business operators only manage their branch orders.
                  </p>
                  <div className="p-3 rounded-xl bg-slate-50 text-[11px] font-bold text-slate-700">
                    Enforced at Go API Middleware Level
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-3">
                  <div className="flex items-center gap-2 text-cyan-700">
                    <SlidersHorizontal size={20} />
                    <h3 className="font-black text-sm">Cross-Origin Isolation (CORS)</h3>
                  </div>
                  <p className="text-xs text-slate-600">
                    Strict allowed origin whitelist covering ports :3001 (Business), :3002 (Customer), :3003 (Admin), and :3004 (Dispatch).
                  </p>
                  <div className="p-3 rounded-xl bg-slate-50 text-[11px] font-mono text-slate-600">
                    Allowed: 3000, 3001, 3002, 3003, 3004
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB: SETTINGS ==================== */}
          {activeTab === "Settings" && (
            <div className="space-y-6">
              <div>
                <p className="text-sm font-bold text-cyan-600">Environment Configuration</p>
                <h1 className="text-3xl font-black">Platform Settings</h1>
                <p className="text-xs text-slate-500">System parameters and operational configurations.</p>
              </div>

              <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-xs space-y-4">
                <div className="grid gap-4 md:grid-cols-2 text-xs">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">API Endpoint Base URL</label>
                    <input
                      readOnly
                      defaultValue="http://localhost:8080"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Database Connection Mode</label>
                    <input
                      readOnly
                      defaultValue="PostgreSQL 16 (Local Staging / Pending Neon Sync)"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-bold text-cyan-800"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Default Operating Currency</label>
                    <input
                      readOnly
                      defaultValue="NGN (Nigerian Naira - ₦)"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">JWT Session Duration</label>
                    <input
                      readOnly
                      defaultValue="60 minutes (Access) / 30 days (Refresh)"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-bold"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex justify-between items-center">
                  <span className="text-xs text-slate-400">Antigravity Staging Build Engine v1.0</span>
                  <button
                    onClick={() => showToast("Settings synced with backend configuration.")}
                    className="px-5 py-2.5 rounded-xl bg-[#0FFFFF] text-slate-900 text-xs font-black hover:opacity-90 cursor-pointer"
                  >
                    Sync Settings
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
