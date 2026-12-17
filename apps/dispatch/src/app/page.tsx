"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Bell,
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
  X,
} from "lucide-react";
import { api, AUTH_EXPIRED_EVENT, AuthUser, logout, restoreSession } from "../lib/api";
import { AuthScreen } from "../components/auth-screen";
import { ThemeToggle } from "../components/theme-toggle";
import { calculateRoute } from "../lib/openmapx-routing";

interface Job {
  id: string;
  orderId: string;
  type: string;
  status: string;
  assignedAt: string;
  completedAt?: string | null;
  orderNumber: string;
  orderStatus: string;
  customerName?: string;
  customerPhone?: string;
  address?: string;
  targetLat?: number | null;
  targetLng?: number | null;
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

  // Live GPS publisher, proof-of-handoff, route ETA, and notifications state
  const [gpsSharing, setGpsSharing] = useState(true);
  const [gpsStatus, setGpsStatus] = useState<string>("Waiting for active job");
  const [lastCoords, setLastCoords] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [routeSummary, setRouteSummary] = useState<string | null>(null);
  const [proofRecipient, setProofRecipient] = useState("");
  const [proofNotes, setProofNotes] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<
    { id: string; title: string; body: string; isRead: boolean; createdAt: string }[]
  >([]);
  const [unreadCount, setUnreadCount] = useState(0);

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

  const fetchNotifications = async () => {
    try {
      const data = await api<{
        notifications: { id: string; title: string; body: string; isRead: boolean; createdAt: string }[];
        unreadCount: number;
      }>("/api/v1/notifications?limit=20");
      if (data?.notifications) {
        setNotifications(data.notifications);
        setUnreadCount(typeof data.unreadCount === "number" ? data.unreadCount : data.notifications.filter((n) => !n.isRead).length);
      }
    } catch {
      // ignore
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    try {
      await api("/api/v1/notifications", { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const publishLocationPing = async (taskId: string) => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      setGpsStatus("Browser geolocation unavailable");
      return;
    }
    setGpsStatus("Acquiring GPS fix...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy, heading, speed } = pos.coords;
        setLastCoords({ lat: latitude, lng: longitude, accuracy });
        try {
          await api("/api/v1/dispatch/location", {
            method: "POST",
            body: JSON.stringify({
              dispatchTaskId: taskId,
              lat: latitude,
              lng: longitude,
              accuracyMeters: typeof accuracy === "number" ? Math.min(accuracy, 4999) : null,
              heading: typeof heading === "number" && !Number.isNaN(heading) ? heading : null,
              speedMps: typeof speed === "number" && !Number.isNaN(speed) ? speed : null,
              capturedAt: new Date().toISOString(),
            }),
          });
          setGpsStatus(`Live GPS sent (${new Date().toLocaleTimeString()})`);
        } catch (err) {
          setGpsStatus(`GPS upload failed: ${(err as Error).message}`);
        }
      },
      (err) => {
        setGpsStatus(`GPS unavailable (${err.message})`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
    );
  };

  useEffect(() => {
    if (!authUser) return;
    fetchJobs();
    fetchNotifications();
    const interval = setInterval(() => {
      fetchJobs();
      fetchNotifications();
    }, 5000);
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

  // Auto-publish GPS pings every 15s while an Accepted/InProgress job is active
  useEffect(() => {
    if (!authUser || !gpsSharing || !activeJob || (activeJob.status !== "Accepted" && activeJob.status !== "InProgress")) {
      return;
    }
    publishLocationPing(activeJob.id);
    const timer = setInterval(() => publishLocationPing(activeJob.id), 15000);
    return () => clearInterval(timer);
  }, [authUser, gpsSharing, activeJob?.id, activeJob?.status]);

  // Estimate live motorcycle route distance/ETA when coordinates are available
  useEffect(() => {
    if (!lastCoords || activeJob?.targetLat == null || activeJob?.targetLng == null) {
      setRouteSummary(null);
      return;
    }
    let cancelled = false;
    calculateRoute(
      { lat: lastCoords.lat, lng: lastCoords.lng },
      { lat: activeJob.targetLat, lng: activeJob.targetLng },
      "motorcycle"
    ).then((res) => {
      if (!cancelled) setRouteSummary(res.summary);
    });
    return () => {
      cancelled = true;
    };
  }, [lastCoords?.lat, lastCoords?.lng, activeJob?.targetLat, activeJob?.targetLng]);

  // Rider action: Reject task
  const handleRejectJob = async () => {
    if (!activeJob) return;
    setActionLoading(true);
    try {
      await api(`/api/v1/dispatch/jobs/${activeJob.id}/action`, {
        method: "POST",
        body: JSON.stringify({ action: "reject", reason: "Rider unable to take this assignment right now" }),
      });
      await fetchJobs();
    } catch (err) {
      alert("Error rejecting job: " + (err as Error).message);
    } finally {
      setActionLoading(false);
    }
  };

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

  // Rider action: Complete Task (Pickup or Delivery) with custom Proof of Handoff
  const handleCompleteTask = async () => {
    if (!activeJob) return;
    const isDelivery = activeJob.type === "Delivery";
    const recipient = proofRecipient.trim() || (isDelivery ? activeJob.customerName || "Customer" : "Laundromat Intake Staff");
    const notes =
      proofNotes.trim() ||
      (isDelivery ? "Package delivered safely to customer." : "Laundry items delivered to facility.");

    setActionLoading(true);
    try {
      await api(`/api/v1/dispatch/jobs/${activeJob.id}/action`, {
        method: "POST",
        body: JSON.stringify({
          action: "complete",
          proof: {
            recipientName: recipient,
            notes,
            lat: lastCoords?.lat ?? null,
            lng: lastCoords?.lng ?? null,
          },
        }),
      });
      setProofRecipient("");
      setProofNotes("");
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
              <button
                onClick={() => {
                  setShowNotifications((prev) => !prev);
                  if (!showNotifications) fetchNotifications();
                }}
                title="Notifications"
                className="relative p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-500 dark:text-slate-400"
                aria-label="Notifications"
              >
                <Bell size={15} />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-red-500 px-1 text-[8px] font-black text-white">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>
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

          {/* Rider Notifications Panel */}
          {showNotifications && (
            <div className="mx-5 mt-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#121e36] p-4 shadow-xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <p className="font-black">Dispatch Alerts ({unreadCount})</p>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button onClick={handleMarkAllNotificationsRead} className="text-[11px] font-bold text-cyan-600 dark:text-[#0FFFFF] cursor-pointer">
                      Mark all read
                    </button>
                  )}
                  <button onClick={() => setShowNotifications(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                    <X size={15} />
                  </button>
                </div>
              </div>
              {notifications.length === 0 ? (
                <p className="text-slate-400 text-center py-2">No dispatch notifications yet.</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {notifications.map((n) => (
                    <div key={n.id} className={`rounded-xl p-2.5 ${n.isRead ? "bg-slate-50 dark:bg-[#0d1629] opacity-75" : "bg-cyan-50/70 dark:bg-cyan-950/30"}`}>
                      <p className="font-bold">{n.title}</p>
                      <p className="text-slate-500 dark:text-slate-400 mt-0.5">{n.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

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
                  <p className="text-2xl font-black">{completedJobs.length || currentRider.totalDeliveries}</p>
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
                    {/* Live Route & Location Header */}
                    <div className="grid min-h-36 p-4 place-items-center bg-gradient-to-br from-cyan-50 to-slate-100 dark:from-[#0f2438] dark:to-[#0d1629] border-b border-slate-100 dark:border-slate-800 relative">
                      <div className="text-center pt-5">
                        <MapPin className="mx-auto text-cyan-600 dark:text-[#0FFFFF] animate-bounce" size={28} />
                        <p className="mt-1 text-xs font-black text-slate-800 dark:text-white">
                          {activeJob.address || "Address on file with hub"}
                        </p>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {routeSummary || gpsStatus}
                        </p>
                      </div>
                      <div className="absolute top-3 left-3 rounded-lg bg-white/90 dark:bg-[#0d1629]/90 px-2.5 py-1 text-[10px] font-bold shadow-sm">
                        {activeJob.type === "Delivery" ? "Customer Delivery" : "Customer Pickup"}
                      </div>
                      {(activeJob.status === "Accepted" || activeJob.status === "InProgress") && (
                        <button
                          type="button"
                          onClick={() => publishLocationPing(activeJob.id)}
                          className="absolute top-3 right-3 rounded-lg bg-[#0FFFFF] px-2.5 py-1 text-[10px] font-black text-[#071827] shadow-sm cursor-pointer hover:brightness-105"
                        >
                          Ping GPS
                        </button>
                      )}
                    </div>

                    <div className="space-y-4 p-5">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-[10px] uppercase font-bold text-slate-400">Order Number</p>
                          <p className="font-black text-lg text-cyan-800 dark:text-[#0FFFFF]">{activeJob.orderNumber}</p>
                        </div>
                        <span className="rounded-full bg-cyan-50 dark:bg-cyan-950/60 px-2.5 py-1 text-[10px] font-bold text-cyan-800 dark:text-[#0FFFFF] border border-cyan-100 dark:border-cyan-900">
                          {activeJob.orderStatus}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 bg-slate-50 dark:bg-[#121e36] p-3 rounded-2xl">
                        <div className="grid h-10 w-10 place-items-center rounded-full bg-[#0FFFFF] font-black text-[#071827]">
                          {(activeJob.customerName || "CU").slice(0, 2).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-extrabold text-sm truncate">{activeJob.customerName || "Savi Customer"}</p>
                          <p className="text-[10px] text-slate-400 truncate">{activeJob.address || "Lagos, Nigeria"}</p>
                        </div>
                        {activeJob.customerPhone && (
                          <a
                            href={`tel:${activeJob.customerPhone}`}
                            className="rounded-full bg-white dark:bg-[#0d1629] p-2 text-cyan-700 dark:text-[#0FFFFF] shadow-sm hover:bg-cyan-50"
                            title={`Call ${activeJob.customerPhone}`}
                          >
                            <Phone size={16} />
                          </a>
                        )}
                      </div>

                      <div className="space-y-2 rounded-2xl bg-slate-50 dark:bg-[#121e36] p-3.5 text-xs">
                        <div className="flex gap-2.5">
                          <MapPin className="shrink-0 text-cyan-600 dark:text-[#0FFFFF]" size={16} />
                          <div>
                            <p className="text-[10px] font-bold uppercase text-slate-400">Address</p>
                            <p className="font-bold text-slate-700 dark:text-slate-200">{activeJob.address || "See dispatch sheet"}</p>
                          </div>
                        </div>
                        {(activeJob.status === "Accepted" || activeJob.status === "InProgress") && (
                          <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                              Auto GPS Telemetry ({gpsSharing ? "ON" : "PAUSED"})
                            </span>
                            <button
                              type="button"
                              onClick={() => setGpsSharing((prev) => !prev)}
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-black cursor-pointer ${
                                gpsSharing ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-600"
                              }`}
                            >
                              {gpsSharing ? "Sharing" : "Paused"}
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Dynamic Workflow Buttons */}
                      <div className="space-y-2.5 pt-1">
                        {activeJob.status === "Assigned" && (
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              disabled={actionLoading}
                              onClick={handleRejectJob}
                              className="col-span-1 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 py-3.5 text-xs font-black text-red-600 dark:text-red-400 hover:bg-red-100 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              Reject
                            </button>
                            <button
                              disabled={actionLoading}
                              onClick={handleAcceptJob}
                              className="col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-[#0FFFFF] py-3.5 text-xs font-black text-[#071827] shadow-sm hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 size={16} />
                              {actionLoading ? "Accepting..." : "Accept Assignment"}
                            </button>
                          </div>
                        )}

                        {activeJob.status === "Accepted" && (
                          <button
                            disabled={actionLoading}
                            onClick={handleStartNavigation}
                            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#0FFFFF] py-3.5 font-black text-[#071827] shadow-sm hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer"
                          >
                            <Navigation size={18} />
                            {actionLoading ? "Starting..." : "Start Navigation (On the way)"}
                          </button>
                        )}

                        {activeJob.status === "InProgress" && (
                          <div className="space-y-2.5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5">
                            <p className="text-[11px] font-black uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                              Proof of {activeJob.type === "Delivery" ? "Delivery" : "Pickup Handoff"}
                            </p>
                            <input
                              type="text"
                              value={proofRecipient}
                              onChange={(e) => setProofRecipient(e.target.value)}
                              placeholder={
                                activeJob.type === "Delivery"
                                  ? `Recipient name (default: ${activeJob.customerName || "Customer"})`
                                  : "Hub intake staff name (default: Intake Staff)"
                              }
                              className="w-full rounded-xl border border-emerald-200 dark:border-slate-700 bg-white dark:bg-[#0d1629] px-3 py-2 text-xs outline-none focus:border-[#0FFFFF]"
                            />
                            <input
                              type="text"
                              value={proofNotes}
                              onChange={(e) => setProofNotes(e.target.value)}
                              placeholder="Handoff notes (e.g. 6 garments handed to gate security)"
                              className="w-full rounded-xl border border-emerald-200 dark:border-slate-700 bg-white dark:bg-[#0d1629] px-3 py-2 text-xs outline-none focus:border-[#0FFFFF]"
                            />
                            <button
                              disabled={actionLoading}
                              onClick={handleCompleteTask}
                              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-white py-3.5 text-xs font-black shadow-sm hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer"
                            >
                              <CheckCircle2 size={18} />
                              {actionLoading
                                ? "Submitting Proof..."
                                : activeJob.type === "Delivery"
                                ? "Submit Proof & Confirm Delivery"
                                : "Submit Proof & Confirm Hub Handoff"}
                            </button>
                          </div>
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
                    <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <MapPin size={14} className="text-cyan-600 dark:text-[#0FFFFF]" />
                      {j.address || "Address on file"}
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
