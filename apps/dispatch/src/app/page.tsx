"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Bike,
  BriefcaseBusiness,
  Building2,
  Camera,
  CheckCircle2,
  Clock3,
  CreditCard,
  DollarSign,
  History,
  Home,
  Loader2,
  LogOut,
  MapPin,
  Navigation,
  Phone,
  RefreshCw,
  ShieldCheck,
  Star,
  Truck,
  UserRound,
} from "lucide-react";
import { api, AUTH_EXPIRED_EVENT, AuthUser, logout, restoreSession } from "../lib/api";
import { AuthScreen } from "../components/auth-screen";
import { ThemeToggle } from "../components/theme-toggle";

interface Job {
  id: string;
  orderId: string;
  type: string;
  status: string;
  assignedAt: string;
  orderNumber: string;
  orderStatus: string;
}

export default function Dispatch() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [activeNav, setActiveNav] = useState<"Home" | "Jobs" | "History" | "Profile">("Home");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [completedJobs, setCompletedJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Rider Profile State (hydrated from authenticated session)
  const [isOnline, setIsOnline] = useState(true);
  const [currentRider, setCurrentRider] = useState({
    name: "Dispatch Rider",
    phone: "",
    email: "",
    vehicleType: "Assigned Fleet Vehicle",
    plateNumber: "On File",
    rating: "4.9",
    totalDeliveries: 0,
    todayEarnings: "₦0",
    bankName: "Configured by Business",
    accountNumber: "On File",
    hub: "Savi Official Dispatch Fleet",
  });

  const fetchJobs = async () => {
    try {
      const data = await api<{ jobs: Job[] }>("/api/v1/dispatch/jobs");
      if (data && data.jobs) {
        setJobs(data.jobs.filter((j) => j.status !== "Completed"));
        setCompletedJobs(data.jobs.filter((j) => j.status === "Completed"));
      }
    } catch (err) {
      console.warn("Using local dispatch roster fallback:", (err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAvailability = async () => {
    const nextStatus = isOnline ? "Offline" : "Online";
    try {
      await api("/api/v1/dispatch/availability", {
        method: "POST",
        body: JSON.stringify({ availability: nextStatus }),
      });
      setIsOnline(!isOnline);
    } catch (e) {
      alert("Error updating availability: " + (e as Error).message);
    }
  };

  useEffect(() => {
    let active = true;
    restoreSession().then((user) => {
      if (!active) return;
      setAuthUser(user);
      if (user) {
        setCurrentRider((prev) => ({
          ...prev,
          name: user.fullName || user.email || "Dispatch Rider",
          email: user.email || "",
          phone: user.phone || "",
        }));
      }
      setAuthChecking(false);
    });
    const onExpired = () => {
      setAuthUser(null);
      setAuthNotice("Your rider session expired. Please sign in again.");
    };
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
    };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    fetchJobs();
    const interval = setInterval(fetchJobs, 5000);
    return () => clearInterval(interval);
  }, [authUser]);

  const handleAuthenticated = (user: AuthUser) => {
    setAuthNotice(null);
    setAuthUser(user);
    setCurrentRider((prev) => ({
      ...prev,
      name: user.fullName || user.email || "Dispatch Rider",
      email: user.email || "",
      phone: user.phone || "",
    }));
    setLoading(true);
  };

  const handleSignOut = async () => {
    await logout();
    setAuthUser(null);
    setJobs([]);
    setCompletedJobs([]);
    setActiveNav("Home");
    setAuthNotice(null);
  };

  const activeJob = jobs[0];

  // Rider action: Accept task
  const handleAcceptJob = async () => {
    if (!activeJob) return;
    setActionLoading(true);
    try {
      await api(`/api/v1/dispatch/jobs/${activeJob.id}/action`, {
        method: "POST",
        body: JSON.stringify({ action: "accept" }),
      });
      await fetchJobs();
    } catch (err) {
      alert("Error accepting job: " + (err as Error).message);
    } finally {
      setActionLoading(false);
    }
  };

  // Rider action: Start Navigation
  const handleStartNavigation = async () => {
    if (!activeJob) return;
    setActionLoading(true);
    try {
      await api(`/api/v1/dispatch/jobs/${activeJob.id}/action`, {
        method: "POST",
        body: JSON.stringify({ action: "start" }),
      });
      await fetchJobs();
    } catch (err) {
      alert("Error starting navigation: " + (err as Error).message);
    } finally {
      setActionLoading(false);
    }
  };

  // Rider action: Complete Task (Pickup or Delivery)
  const handleCompleteTask = async () => {
    if (!activeJob) return;
    setActionLoading(true);
    try {
      const isDelivery = activeJob.type === "Delivery";
      await api(`/api/v1/dispatch/jobs/${activeJob.id}/action`, {
        method: "POST",
        body: JSON.stringify({
          action: "complete",
          proof: {
            recipientName: isDelivery ? "Customer" : "Laundromat Intake Staff",
            notes: isDelivery ? "Package delivered safely to customer." : "Laundry items delivered to facility.",
          },
        }),
      });
      await fetchJobs();
    } catch (err) {
      alert("Error completing task: " + (err as Error).message);
    } finally {
      setActionLoading(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#f5f8fa] dark:bg-[#040810] text-[#071827] dark:text-slate-100 flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 size={28} className="animate-spin text-cyan-600 dark:text-[#0FFFFF]" />
        <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Restoring rider session...</p>
      </div>
    );
  }

  if (!authUser) {
    return <AuthScreen onAuthenticated={handleAuthenticated} notice={authNotice} />;
  }

  return (
    <div className="min-h-screen bg-[#f5f8fa] dark:bg-[#040810] pb-24 text-[#071827] dark:text-slate-100">
      <div className="mx-auto min-h-screen max-w-md bg-white dark:bg-[#0d1629] shadow-xl flex flex-col justify-between border-x border-transparent dark:border-slate-800/60">
        <div>
          {/* Top Header */}
          <header className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
            <div>
              <p className="text-lg font-black text-slate-900 dark:text-white">{currentRider.name}</p>
              <p className="text-xs text-slate-400 dark:text-slate-500">Savi Official Dispatch Fleet</p>
            </div>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button onClick={fetchJobs} title="Refresh jobs" className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <RefreshCw size={14} className={loading ? "animate-spin text-cyan-600 dark:text-[#0FFFFF]" : "text-slate-500 dark:text-slate-400"} />
              </button>
              <button
                onClick={handleToggleAvailability}
                className={`rounded-full px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isOnline ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-400"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${isOnline ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`}></span>
                {isOnline ? "Online" : "Offline"}
              </button>
              <button
                onClick={handleSignOut}
                title="Sign Out"
                className="p-1.5 rounded-full hover:bg-red-50 dark:hover:bg-red-950/50 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 cursor-pointer transition-colors"
                aria-label="Sign Out"
              >
                <LogOut size={15} />
              </button>
            </div>
          </header>

          {/* VIEW: HOME (Active Job) */}
          {activeNav === "Home" && (
            <main className="space-y-5 px-5 pt-4">
              {/* Quick Metrics */}
              <section className="grid grid-cols-3 gap-3">
                <div
                  onClick={() => setActiveNav("Jobs")}
                  className="rounded-2xl border border-slate-100 p-4 text-center shadow-sm cursor-pointer hover:border-cyan-200 transition-colors"
                >
                  <p className="text-2xl font-black">{jobs.length}</p>
                  <p className="mt-1 text-[10px] text-slate-400">Active Tasks</p>
                </div>
                <div className="rounded-2xl border border-slate-100 p-4 text-center shadow-sm">
                  <p className="text-2xl font-black">{currentRider.totalDeliveries}</p>
                  <p className="mt-1 text-[10px] text-slate-400">Delivered</p>
                </div>
                <div className="rounded-2xl border border-slate-100 p-4 text-center shadow-sm">
                  <p className="text-2xl font-black">{currentRider.rating} ★</p>
                  <p className="mt-1 text-[10px] text-slate-400">Rating</p>
                </div>
              </section>

              {/* Current Assignment Card */}
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-black text-sm">Assigned by Operator</h2>
                  {activeJob && (
                    <span className="rounded-full bg-[#0FFFFF]/20 px-3 py-1 text-[10px] font-black text-cyan-800">
                      {activeJob.type.toUpperCase()} • {activeJob.status.toUpperCase()}
                    </span>
                  )}
                </div>

                {!activeJob ? (
                  <div className="rounded-3xl border border-dashed border-slate-200 p-8 text-center bg-slate-50 space-y-2">
                    <Bike className="mx-auto text-slate-400" size={32} />
                    <p className="font-black text-sm text-slate-700">Ready for Next Assignment</p>
                    <p className="text-xs text-slate-400">
                      When the business operator assigns a pickup or delivery to you, it will pop up here instantly.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-3xl border border-slate-100 shadow-sm bg-white">
                    {/* Simulated Map Header */}
                    <div className="grid h-36 place-items-center bg-gradient-to-br from-cyan-50 to-slate-100 border-b border-slate-100 relative">
                      <div className="text-center">
                        <MapPin className="mx-auto text-cyan-600 animate-bounce" size={32} />
                        <p className="mt-1 text-xs font-black text-slate-700">45 Victoria Island Blvd, Lagos</p>
                        <p className="text-[10px] text-slate-400">Estimated distance: 3.2 km (12 mins)</p>
                      </div>
                      <div className="absolute top-3 left-3 rounded-lg bg-white/90 px-2.5 py-1 text-[10px] font-bold shadow-sm">
                        {activeJob.type === "Delivery" ? "Customer Delivery" : "Customer Pickup"}
                      </div>
                    </div>

                    <div className="space-y-4 p-5">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-400">Order Number</p>
                          <p className="font-black text-lg text-cyan-800">{activeJob.orderNumber}</p>
                        </div>
                        <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-[10px] font-bold text-cyan-800 border border-cyan-100">
                          {activeJob.orderStatus}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-[#0FFFFF] font-black text-[#071827]">
                          JC
                        </div>
                        <div className="flex-1">
                          <p className="font-extrabold text-sm">John Customer</p>
                          <p className="text-[10px] text-slate-400">45 Victoria Island Blvd, Lagos</p>
                        </div>
                        <a href="tel:08012345678" className="rounded-full bg-white p-2 text-cyan-700 shadow-sm hover:bg-cyan-50">
                          <Phone size={16} />
                        </a>
                      </div>

                      <div className="space-y-2 rounded-2xl bg-slate-50 p-3.5 text-xs">
                        <div className="flex gap-2.5">
                          <MapPin className="shrink-0 text-cyan-600" size={16} />
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">Address</p>
                            <p className="font-bold text-slate-700">45 Victoria Island Blvd, Lagos</p>
                          </div>
                        </div>
                        <div className="flex gap-2.5">
                          <Clock3 className="shrink-0 text-cyan-600" size={16} />
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">Pickup Window</p>
                            <p className="font-bold text-slate-700">Today • Business Hours</p>
                          </div>
                        </div>
                      </div>

                      {/* Dynamic Workflow Buttons */}
                      <div className="space-y-2 pt-1">
                        {activeJob.status === "Assigned" && (
                          <button
                            disabled={actionLoading}
                            onClick={handleAcceptJob}
                            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0FFFFF] py-3.5 font-black text-[#071827] shadow-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                          >
                            <CheckCircle2 size={18} />
                            {actionLoading ? "Accepting..." : "Accept Assignment"}
                          </button>
                        )}

                        {activeJob.status === "Accepted" && (
                          <button
                            disabled={actionLoading}
                            onClick={handleStartNavigation}
                            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0FFFFF] py-3.5 font-black text-[#071827] shadow-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                          >
                            <Navigation size={18} />
                            {actionLoading ? "Starting..." : "Start Navigation (On the way)"}
                          </button>
                        )}

                        {activeJob.status === "InProgress" && (
                          <button
                            disabled={actionLoading}
                            onClick={handleCompleteTask}
                            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 text-white py-3.5 font-black shadow-sm hover:bg-emerald-600 transition-colors disabled:opacity-50"
                          >
                            <CheckCircle2 size={18} />
                            {actionLoading
                              ? "Completing..."
                              : activeJob.type === "Delivery"
                              ? "Confirm Delivery to Customer"
                              : "Confirm Pickup & Hand-off to Hub"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </section>
            </main>
          )}

          {/* VIEW: JOBS (Task Pipeline) */}
          {activeNav === "Jobs" && (
            <main className="space-y-4 px-5 pt-4">
              <div className="flex justify-between items-center">
                <h2 className="font-black text-base">Assigned Tasks ({jobs.length})</h2>
                <button onClick={fetchJobs} className="text-xs font-bold text-cyan-600 hover:underline">
                  Refresh
                </button>
              </div>

              {jobs.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-200 p-8 text-center bg-slate-50">
                  <p className="font-bold text-sm text-slate-700">No Active Tasks</p>
                  <p className="text-xs text-slate-400 mt-1">You are all caught up! New assigned jobs will appear here.</p>
                </div>
              ) : (
                jobs.map((j) => (
                  <div key={j.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-black text-sm text-cyan-800">{j.orderNumber}</p>
                        <p className="text-[10px] text-slate-400">{j.type} Assignment</p>
                      </div>
                      <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-[10px] font-bold text-cyan-700">
                        {j.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin size={14} className="text-cyan-600" />
                      45 Victoria Island Blvd, Lagos
                    </div>
                    <button
                      onClick={() => setActiveNav("Home")}
                      className="w-full rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors"
                    >
                      View on Dashboard
                    </button>
                  </div>
                ))
              )}
            </main>
          )}

          {/* VIEW: HISTORY (Completed Tasks) */}
          {activeNav === "History" && (
            <main className="space-y-4 px-5 pt-4">
              <h2 className="font-black text-base">Completed Trips ({completedJobs.length})</h2>
              {completedJobs.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-200 p-8 text-center bg-slate-50">
                  <p className="font-bold text-sm text-slate-700">No Job History Yet</p>
                  <p className="text-xs text-slate-400 mt-1">Completed pickups and deliveries will show in your history.</p>
                </div>
              ) : (
                completedJobs.map((j) => (
                  <div key={j.id} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm flex justify-between items-center">
                    <div>
                      <p className="font-black text-sm">{j.orderNumber}</p>
                      <p className="text-[10px] text-slate-400">{j.type} • Delivered to Hub</p>
                    </div>
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <CheckCircle2 size={14} /> Completed
                    </span>
                  </div>
                ))
              )}
            </main>
          )}

          {/* VIEW: RIDER PROFILE SECTION */}
          {activeNav === "Profile" && (
            <main className="space-y-5 px-5 pt-4">
              {/* Profile Card */}
              <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm text-center space-y-3">
                <div className="relative inline-block">
                  <div className="grid h-20 w-20 place-items-center rounded-3xl bg-[#0FFFFF] font-black text-2xl text-[#071827] shadow-md mx-auto">
                    {currentRider.name[0]}{currentRider.name.split(" ")[1]?.[0]}
                  </div>
                  <span className={`absolute bottom-0 right-0 h-4 w-4 rounded-full border-2 border-white ${isOnline ? "bg-emerald-500" : "bg-slate-400"}`}></span>
                </div>

                <div>
                  <h2 className="font-black text-lg">{currentRider.name}</h2>
                  <p className="text-xs text-slate-400">{currentRider.hub}</p>
                </div>

                {/* Availability Toggle */}
                <div className="flex items-center justify-between bg-slate-50 p-3 rounded-2xl">
                  <span className="text-xs font-bold">Duty Status</span>
                  <button
                    onClick={handleToggleAvailability}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all shadow-sm cursor-pointer ${
                      isOnline ? "bg-emerald-500 text-white" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {isOnline ? "Online (Available)" : "Offline (Resting)"}
                  </button>
                </div>
              </div>

              {/* Statistics Grid */}
              <section className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Deliveries</span>
                  <p className="text-xl font-black mt-1 text-slate-800">{currentRider.totalDeliveries}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Customer Rating</span>
                  <p className="text-xl font-black mt-1 text-amber-500 flex items-center gap-1">
                    {currentRider.rating} <Star size={16} fill="currentColor" />
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Today's Earnings</span>
                  <p className="text-xl font-black mt-1 text-emerald-600">{currentRider.todayEarnings}</p>
                </div>
                <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">On-Time Rate</span>
                  <p className="text-xl font-black mt-1 text-cyan-700">100%</p>
                </div>
              </section>

              {/* Vehicle & Security Details */}
              <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm space-y-3">
                <h3 className="font-black text-xs uppercase tracking-wider text-slate-400">Vehicle Assignment</h3>
                <div className="flex justify-between items-center text-xs py-1 border-b border-slate-50">
                  <span className="text-slate-500">Vehicle Type</span>
                  <span className="font-bold">{currentRider.vehicleType}</span>
                </div>
                <div className="flex justify-between items-center text-xs py-1 border-b border-slate-50">
                  <span className="text-slate-500">License Plate</span>
                  <span className="font-bold bg-slate-100 px-2.5 py-1 rounded-lg">{currentRider.plateNumber}</span>
                </div>
                <div className="flex justify-between items-center text-xs py-1">
                  <span className="text-slate-500">Fleet Verification</span>
                  <span className="font-bold text-emerald-600 flex items-center gap-1">
                    <ShieldCheck size={14} /> Approved & Insured
                  </span>
                </div>
              </section>

              {/* Payout & Banking Details */}
              <section className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm space-y-3">
                <h3 className="font-black text-xs uppercase tracking-wider text-slate-400">Settlement Bank Account</h3>
                <div className="flex justify-between items-center text-xs py-1 border-b border-slate-50">
                  <span className="text-slate-500">Bank</span>
                  <span className="font-bold">{currentRider.bankName}</span>
                </div>
                <div className="flex justify-between items-center text-xs py-1">
                  <span className="text-slate-500">Account Number</span>
                  <span className="font-bold">{currentRider.accountNumber}</span>
                </div>
              </section>

              {/* Account & Sign Out */}
              <section className="rounded-3xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-[#121e36] p-5 shadow-sm space-y-3">
                <h3 className="font-black text-xs uppercase tracking-wider text-slate-400">Signed-In Account</h3>
                {currentRider.email && (
                  <div className="flex justify-between items-center text-xs py-1 border-b border-slate-50 dark:border-slate-800">
                    <span className="text-slate-500">Email</span>
                    <span className="font-bold">{currentRider.email}</span>
                  </div>
                )}
                {currentRider.phone && (
                  <div className="flex justify-between items-center text-xs py-1">
                    <span className="text-slate-500">Phone</span>
                    <span className="font-bold">{currentRider.phone}</span>
                  </div>
                )}
                <button
                  onClick={handleSignOut}
                  className="w-full mt-2 flex items-center justify-center gap-2 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 py-3 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>
              </section>
            </main>
          )}
        </div>

        {/* Bottom Navigation */}
        <nav className="sticky bottom-0 left-0 right-0 flex justify-around border-t border-slate-100 bg-white/95 backdrop-blur-md px-4 py-3 shadow-lg">
          {[
            [Home, "Home"],
            [BriefcaseBusiness, "Jobs"],
            [History, "History"],
            [UserRound, "Profile"],
          ].map(([Icon, label]: any) => (
            <button
              key={label}
              onClick={() => setActiveNav(label)}
              className={`flex flex-col items-center gap-1 text-[10px] font-bold transition-colors ${
                activeNav === label ? "text-cyan-700" : "text-slate-400 hover:text-slate-600"
              }`}
            >
              <Icon size={20} className={activeNav === label ? "text-cyan-600" : "text-slate-400"} />
              {label}
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
