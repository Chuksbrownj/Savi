"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  clearPendingPayment,
  getPendingPayment,
  initializePayment,
  PendingPaymentContext,
  restoreSession,
  verifyPayment,
} from "../../../lib/api";
import { ThemeToggle } from "../../../components/theme-toggle";

type CallbackState = "verifying" | "verified" | "cancelled" | "failed" | "auth_required";

function PaymentCallbackContent() {
  const searchParams = useSearchParams();
  const [state, setState] = useState<CallbackState>("verifying");
  const [message, setMessage] = useState("Verifying your Flutterwave transaction with Savi...");
  const [reference, setReference] = useState<string>("");
  const [orderNumber, setOrderNumber] = useState<string>("");
  const [paidTotal, setPaidTotal] = useState<string | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [fullyPaid, setFullyPaid] = useState<boolean>(false);
  const [pendingCtx, setPendingCtx] = useState<PendingPaymentContext | null>(null);
  const [retryingPay, setRetryingPay] = useState(false);

  const runVerification = useCallback(async () => {
    setState("verifying");
    setMessage("Verifying your Flutterwave transaction with Savi...");

    const saved = getPendingPayment();
    setPendingCtx(saved);
    if (saved?.orderNumber) setOrderNumber(saved.orderNumber);

    const statusParam = (searchParams.get("status") || "").toLowerCase();
    const txRef = searchParams.get("tx_ref") || saved?.reference || "";
    const transactionId = searchParams.get("transaction_id") || "";
    setReference(txRef);

    if (statusParam === "cancelled") {
      setState("cancelled");
      setMessage("Payment was cancelled before completion. Your order is still saved and waiting for payment.");
      return;
    }

    if (statusParam === "failed") {
      setState("failed");
      setMessage("Flutterwave reported that this transaction failed. You can safely retry payment below.");
      return;
    }

    if (!txRef || !transactionId) {
      setState("failed");
      setMessage("Missing Flutterwave transaction reference or ID in the callback URL.");
      return;
    }

    const user = await restoreSession();
    if (!user) {
      setState("auth_required");
      setMessage("Please sign in to your Customer account so Savi can verify and reconcile this payment.");
      return;
    }

    try {
      const res = await verifyPayment(txRef, transactionId);
      if (res.ok) {
        clearPendingPayment();
        setPaidTotal(res.paidTotal ?? saved?.amount ?? null);
        setBalance(res.balance ?? "0.00");
        setFullyPaid(Boolean(res.fullyPaid ?? (res.balance === "0.00" || res.duplicate)));
        setState("verified");
        setMessage(
          res.duplicate
            ? "This payment was already verified and reconciled on your order."
            : "Your payment has been verified with Flutterwave and applied to your order."
        );
      } else {
        setState("failed");
        setMessage(
          res.reason === "verification_mismatch"
            ? "Payment details did not match our order records. If your account was debited, contact support with the reference below."
            : "Payment verification could not be completed yet. You can retry verification below."
        );
      }
    } catch (err) {
      setState("failed");
      setMessage((err as Error).message || "Unable to verify payment with the Savi server right now.");
    }
  }, [searchParams]);

  useEffect(() => {
    runVerification();
  }, [runVerification]);

  const handleRetryCheckout = async () => {
    if (!pendingCtx?.orderId) return;
    setRetryingPay(true);
    try {
      const init = await initializePayment(pendingCtx.orderId);
      window.location.assign(init.checkoutUrl);
    } catch (err) {
      setMessage((err as Error).message || "Could not restart Flutterwave checkout.");
      setState("failed");
    } finally {
      setRetryingPay(false);
    }
  };

  const trackHref = orderNumber
    ? `/?tab=track&order=${encodeURIComponent(orderNumber)}`
    : "/?tab=orders";

  return (
    <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#040B14] text-[#102235] dark:text-[#F4FBFF] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-[#DDEAF0] dark:border-[#1E364A] bg-white dark:bg-[#07131F] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#DDEAF0] dark:border-[#1E364A]">
          <div className="flex items-center gap-2">
            <div className="grid h-8 w-8 place-items-center rounded-xl bg-[#0FFFFF] text-[#07131F] font-black text-sm">
              S
            </div>
            <div>
              <p className="text-sm font-black leading-none">Savi Payments</p>
              <p className="text-[10px] font-bold text-[#526579] dark:text-[#A8BBC9]">Flutterwave Verification</p>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <div className="p-6 text-center space-y-5">
          {state === "verifying" && (
            <div className="py-6 space-y-3">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-cyan-50 dark:bg-cyan-950/50 text-[#0284C7] dark:text-[#0FFFFF]">
                <Loader2 size={32} className="animate-spin" />
              </div>
              <h1 className="text-xl font-black">Verifying Payment</h1>
              <p className="text-xs text-[#526579] dark:text-[#A8BBC9] leading-relaxed">{message}</p>
            </div>
          )}

          {state === "verified" && (
            <div className="space-y-4">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 size={34} />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl font-black text-emerald-700 dark:text-emerald-400">Payment Confirmed</h1>
                <p className="text-xs text-[#526579] dark:text-[#A8BBC9] leading-relaxed">{message}</p>
              </div>

              <div className="rounded-2xl bg-[#F4F9FC] dark:bg-[#0D1E2E] border border-[#DDEAF0] dark:border-[#1E364A] p-4 text-left text-xs space-y-2">
                {orderNumber && (
                  <div className="flex justify-between">
                    <span className="text-[#526579] dark:text-[#A8BBC9]">Order</span>
                    <span className="font-mono font-bold">{orderNumber}</span>
                  </div>
                )}
                {reference && (
                  <div className="flex justify-between gap-4">
                    <span className="text-[#526579] dark:text-[#A8BBC9]">Reference</span>
                    <span className="font-mono font-bold truncate">{reference}</span>
                  </div>
                )}
                {paidTotal && (
                  <div className="flex justify-between">
                    <span className="text-[#526579] dark:text-[#A8BBC9]">Total Paid</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400">
                      ₦{Number(paidTotal).toLocaleString()}
                    </span>
                  </div>
                )}
                {balance && !fullyPaid && (
                  <div className="flex justify-between">
                    <span className="text-[#526579] dark:text-[#A8BBC9]">Remaining Balance</span>
                    <span className="font-bold">₦{Number(balance).toLocaleString()}</span>
                  </div>
                )}
              </div>

              <Link
                href={trackHref}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0FFFFF] py-3.5 text-xs font-black text-[#07131F] shadow-md hover:brightness-105 transition-all"
              >
                <span>Track My Order</span>
              </Link>
            </div>
          )}

          {state === "cancelled" && (
            <div className="space-y-4">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                <AlertTriangle size={32} />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl font-black">Payment Cancelled</h1>
                <p className="text-xs text-[#526579] dark:text-[#A8BBC9] leading-relaxed">{message}</p>
              </div>
              {reference && (
                <p className="text-[11px] font-mono text-[#526579] dark:text-[#A8BBC9]">Ref: {reference}</p>
              )}
              <div className="space-y-2.5">
                {pendingCtx?.orderId && (
                  <button
                    type="button"
                    disabled={retryingPay}
                    onClick={handleRetryCheckout}
                    className="w-full rounded-2xl bg-[#0FFFFF] py-3.5 text-xs font-black text-[#07131F] shadow-md hover:brightness-105 disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {retryingPay ? <Loader2 size={15} className="animate-spin" /> : <CreditCard size={15} />}
                    <span>Retry Payment with Flutterwave</span>
                  </button>
                )}
                <Link
                  href={trackHref}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#DDEAF0] dark:border-[#243F55] py-3 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#0D1E2E]"
                >
                  <ArrowLeft size={14} />
                  <span>Return to My Orders</span>
                </Link>
              </div>
            </div>
          )}

          {(state === "failed" || state === "auth_required") && (
            <div className="space-y-4">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                <XCircle size={32} />
              </div>
              <div className="space-y-1">
                <h1 className="text-xl font-black">
                  {state === "auth_required" ? "Sign In Required" : "Verification Incomplete"}
                </h1>
                <p className="text-xs text-[#526579] dark:text-[#A8BBC9] leading-relaxed">{message}</p>
              </div>
              {reference && (
                <div className="rounded-xl bg-[#F4F9FC] dark:bg-[#0D1E2E] px-3 py-2 text-[11px] font-mono text-[#526579] dark:text-[#A8BBC9]">
                  Reference: {reference}
                </div>
              )}
              <div className="space-y-2.5">
                {state === "failed" && (
                  <button
                    type="button"
                    onClick={runVerification}
                    className="w-full rounded-2xl bg-[#0FFFFF] py-3.5 text-xs font-black text-[#07131F] shadow-md hover:brightness-105 cursor-pointer flex items-center justify-center gap-2"
                  >
                    <RefreshCw size={14} />
                    <span>Retry Verification</span>
                  </button>
                )}
                {pendingCtx?.orderId && state === "failed" && (
                  <button
                    type="button"
                    disabled={retryingPay}
                    onClick={handleRetryCheckout}
                    className="w-full rounded-2xl border border-cyan-300 dark:border-cyan-700 py-3 text-xs font-bold text-cyan-700 dark:text-[#0FFFFF] hover:bg-cyan-50 dark:hover:bg-cyan-950/40 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {retryingPay ? <Loader2 size={14} className="animate-spin" /> : <CreditCard size={14} />}
                    <span>Start New Checkout Attempt</span>
                  </button>
                )}
                <Link
                  href={trackHref}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#DDEAF0] dark:border-[#243F55] py-3 text-xs font-bold hover:bg-slate-50 dark:hover:bg-[#0D1E2E]"
                >
                  <ArrowLeft size={14} />
                  <span>{state === "auth_required" ? "Go to Customer Sign In" : "Back to Savi"}</span>
                </Link>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-[#DDEAF0] dark:border-[#1E364A] flex items-center justify-center gap-1.5 text-[11px] text-[#526579] dark:text-[#A8BBC9]">
            <ShieldCheck size={14} className="text-emerald-500" />
            <span>Server-verified reconciliation • Never trusted from URL alone</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F9FC] dark:bg-[#040B14] flex items-center justify-center p-4">
          <Loader2 size={28} className="animate-spin text-[#0284C7] dark:text-[#0FFFFF]" />
        </div>
      }
    >
      <PaymentCallbackContent />
    </Suspense>
  );
}
