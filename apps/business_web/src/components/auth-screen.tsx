"use client";

import { useState } from "react";
import { AlertCircle, ArrowRight, Building2, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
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
      setError("Enter your operator email or phone number and password.");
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
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#080F1D] text-[#0F172A] dark:text-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-[#E2E8F0] dark:border-[#243247] bg-white dark:bg-[#0B1422] shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-br from-[#07131F] via-[#0B2239] to-[#0E314E] px-6 pt-6 pb-8 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0FFFFF] text-[#07131F] font-black text-xl shadow-md shadow-cyan-400/25">
                S
              </div>
              <div>
                <p className="text-lg font-black tracking-tight leading-none">Savi</p>
                <p className="text-[11px] font-bold text-[#0FFFFF] mt-0.5">Business Operator Portal</p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <div className="mt-6 space-y-1">
            <h1 className="text-2xl font-black tracking-tight">Operator Sign In</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Private access for authorized Business Owners and Laundry Staff to manage orders, dispatch, and settlements.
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
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
                Work Email or Phone
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="owner@yourlaundry.com"
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#111C2D] pl-10 pr-4 py-3 text-xs font-semibold outline-none focus:border-[#0284C7] dark:focus:border-[#0FFFFF] transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8]">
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
                  className="w-full rounded-xl border border-[#E2E8F0] dark:border-[#243247] bg-[#F8FAFC] dark:bg-[#111C2D] pl-10 pr-10 py-3 text-xs font-semibold outline-none focus:border-[#0284C7] dark:focus:border-[#0FFFFF] transition-colors"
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
                  <span>Verifying credentials...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Dashboard</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#243247] flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            <span className="inline-flex items-center gap-1.5">
              <Building2 size={14} className="text-cyan-600 dark:text-[#0FFFFF]" />
              BusinessOwner & Staff
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-500" />
              Role-Enforced RBAC
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
