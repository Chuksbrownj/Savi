"use client";

import { useState } from "react";
import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, Phone, ShieldCheck, Sparkles, UserRound } from "lucide-react";
import { AuthUser, login, register } from "../lib/api";
import { ThemeToggle } from "./theme-toggle";

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
  notice?: string | null;
}

export function AuthScreen({ onAuthenticated, notice }: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === "login") {
      if (identifier.trim().length < 3 || !password) {
        setError("Enter your email or phone number and password.");
        return;
      }
      setSubmitting(true);
      try {
        const user = await login(identifier, password);
        onAuthenticated(user);
      } catch (err) {
        setError((err as Error).message || "Sign in failed.");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (fullName.trim().length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({ fullName, email, phone, password });
      onAuthenticated(user);
    } catch (err) {
      setError((err as Error).message || "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#040B14] text-[#102235] dark:text-[#F4FBFF] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-[#DDEAF0] dark:border-[#1E364A] bg-white dark:bg-[#07131F] shadow-2xl overflow-hidden">
        {/* Top brand banner */}
        <div className="relative bg-gradient-to-br from-[#07131F] via-[#0B2239] to-[#0E314E] px-6 pt-6 pb-8 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#0FFFFF] text-[#07131F] font-black text-lg shadow-[0_0_20px_rgba(15,255,255,0.45)]">
                S
              </div>
              <div>
                <p className="text-lg font-black tracking-tight leading-none">Savi</p>
                <p className="text-[11px] font-bold text-[#0FFFFF] mt-0.5">Customer Laundry Portal</p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <div className="mt-6 space-y-1">
            <h1 className="text-2xl font-black tracking-tight">
              {mode === "login" ? "Welcome back" : "Create your Savi account"}
            </h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              {mode === "login"
                ? "Sign in to schedule pickups, pay online with Flutterwave, and track your laundry in real time."
                : "Get started in seconds with doorstep laundry pickup and delivery."}
            </p>
          </div>
        </div>

        {/* Mode toggle + Form */}
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#F4F9FC] dark:bg-[#0D1E2E] p-1 border border-[#DDEAF0] dark:border-[#1E364A]">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`rounded-xl py-2.5 text-xs font-black transition-all cursor-pointer ${
                mode === "login"
                  ? "bg-[#0FFFFF] text-[#07131F] shadow-sm"
                  : "text-[#526579] dark:text-[#A8BBC9] hover:text-[#102235] dark:hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`rounded-xl py-2.5 text-xs font-black transition-all cursor-pointer ${
                mode === "register"
                  ? "bg-[#0FFFFF] text-[#07131F] shadow-sm"
                  : "text-[#526579] dark:text-[#A8BBC9] hover:text-[#102235] dark:hover:text-white"
              }`}
            >
              Create Account
            </button>
          </div>

          {notice && !error && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-3 text-xs text-amber-800 dark:text-amber-200">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === "login" ? (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold uppercase tracking-wider text-[#526579] dark:text-[#A8BBC9]">
                  Email or Phone Number
                </label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    autoComplete="username"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or +2348012345678"
                    className="w-full rounded-xl border border-[#DDEAF0] dark:border-[#243F55] bg-[#F4F9FC] dark:bg-[#0D1E2E] pl-10 pr-4 py-3 text-xs font-semibold outline-none focus:border-[#0284C7] dark:focus:border-[#0FFFFF] transition-colors"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#526579] dark:text-[#A8BBC9]">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserRound size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Amara Okafor"
                      className="w-full rounded-xl border border-[#DDEAF0] dark:border-[#243F55] bg-[#F4F9FC] dark:bg-[#0D1E2E] pl-10 pr-4 py-3 text-xs font-semibold outline-none focus:border-[#0284C7] dark:focus:border-[#0FFFFF] transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#526579] dark:text-[#A8BBC9]">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-[#DDEAF0] dark:border-[#243F55] bg-[#F4F9FC] dark:bg-[#0D1E2E] pl-10 pr-4 py-3 text-xs font-semibold outline-none focus:border-[#0284C7] dark:focus:border-[#0FFFFF] transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-[#526579] dark:text-[#A8BBC9]">
                    Phone Number
                  </label>
                  <div className="relative">
                    <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="tel"
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+234 801 234 5678"
                      className="w-full rounded-xl border border-[#DDEAF0] dark:border-[#243F55] bg-[#F4F9FC] dark:bg-[#0D1E2E] pl-10 pr-4 py-3 text-xs font-semibold outline-none focus:border-[#0284C7] dark:focus:border-[#0FFFFF] transition-colors"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#526579] dark:text-[#A8BBC9]">
                Password
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={mode === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "At least 8 characters" : "Enter your password"}
                  className="w-full rounded-xl border border-[#DDEAF0] dark:border-[#243F55] bg-[#F4F9FC] dark:bg-[#0D1E2E] pl-10 pr-10 py-3 text-xs font-semibold outline-none focus:border-[#0284C7] dark:focus:border-[#0FFFFF] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 rounded-2xl bg-[#0FFFFF] py-3.5 text-xs font-black text-[#07131F] shadow-md hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>{mode === "login" ? "Signing in..." : "Creating account..."}</span>
                </>
              ) : (
                <>
                  <span>{mode === "login" ? "Sign In to Savi" : "Create Customer Account"}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <div className="pt-2 border-t border-[#DDEAF0] dark:border-[#1E364A] flex items-center justify-between text-[11px] text-[#526579] dark:text-[#A8BBC9]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-500" />
              Argon2id + Rotated JWT
            </span>
            <span className="inline-flex items-center gap-1">
              <Sparkles size={13} className="text-cyan-500 dark:text-[#0FFFFF]" />
              Flutterwave Secured
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
