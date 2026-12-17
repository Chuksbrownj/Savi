"use client";

import { useState } from "react";
import { AlertCircle, ArrowRight, Bike, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import { AuthUser, login } from "../lib/api";
import { ThemeToggle } from "./theme-toggle";

interface AuthScreenProps {
  onAuthenticated: (user: AuthUser) => void;
  notice?: string | null;
}

export function AuthScreen({ onAuthenticated, notice }: AuthScreenProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (identifier.trim().length < 3 || !password) {
      setError("Enter your rider email or phone number and password.");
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
  };

  return (
    <div className="min-h-screen bg-[#f5f8fa] dark:bg-[#040810] text-[#071827] dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1629] shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-br from-[#07131F] via-[#0B2239] to-[#0E314E] px-6 pt-6 pb-8 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#0FFFFF] text-[#07131F] shadow-md">
                <Bike size={20} strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-lg font-black tracking-tight leading-none">Savi Dispatch</p>
                <p className="text-[11px] font-bold text-[#0FFFFF] mt-0.5">Official Fleet Rider App</p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <div className="mt-6 space-y-1">
            <h1 className="text-2xl font-black tracking-tight">Rider Sign In</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Sign in with your assigned dispatch rider account to view pickups, accept deliveries, and log proof of handoff.
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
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

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Rider Email or Phone
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="rider@yourlaundry.com or +234..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#121e36] pl-10 pr-4 py-3 text-xs font-semibold outline-none focus:border-cyan-500 dark:focus:border-[#0FFFFF] transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Password
              </label>
              <div className="relative">
                <Lock size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#121e36] pl-10 pr-10 py-3 text-xs font-semibold outline-none focus:border-cyan-500 dark:focus:border-[#0FFFFF] transition-colors"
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
              className="w-full rounded-2xl bg-[#0FFFFF] py-3.5 text-xs font-black text-[#07131F] shadow-md hover:brightness-105 disabled:opacity-60 transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Go On Duty</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>DispatchRider Accounts Only</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-500" />
              Verified Fleet Access
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
