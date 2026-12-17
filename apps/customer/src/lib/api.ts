export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/+$/, "");

const ACCESS_KEY = "savi_customer_access_token";
const REFRESH_KEY = "savi_customer_refresh_token";
const USER_KEY = "savi_customer_user";
const PENDING_PAYMENT_KEY = "savi_customer_pending_payment";
const ALLOWED_ROLES = new Set(["Customer"]);

export const AUTH_EXPIRED_EVENT = "savi:customer-auth-expired";

export interface AuthUser {
  id: string;
  fullName?: string;
  email?: string;
  phone?: string;
  userType: string;
  isActive: boolean;
  isEmailVerified?: boolean;
  isPhoneVerified?: boolean;
}

export interface AuthSessionResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
}

export interface PaymentInitResponse {
  payment: {
    id: string;
    reference: string;
    amount: string;
    currency: string;
    provider: string;
  };
  checkoutUrl: string;
  balanceBefore: string;
}

export interface PaymentVerifyResponse {
  ok: boolean;
  duplicate?: boolean;
  reason?: string;
  paidTotal?: string;
  balance?: string;
  fullyPaid?: boolean;
}

export interface PendingPaymentContext {
  orderId: string;
  orderNumber?: string;
  reference: string;
  amount: string;
  currency: string;
}

export class ApiRequestError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
  }
}

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function getAccessToken(): string | null {
  if (!isBrowser()) return null;
  return localStorage.getItem(ACCESS_KEY);
}

export function getRefreshToken(): string | null {
  if (!isBrowser()) return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

function saveSession(accessToken: string, refreshToken: string, user?: AuthUser): void {
  if (!isBrowser()) return;
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
  if (user) {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}

export function clearSession(): void {
  if (!isBrowser()) return;
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(USER_KEY);
  // Clean up legacy demo keys if present
  localStorage.removeItem("savi_access_token");
  localStorage.removeItem("savi_user_id");
}

function notifyAuthExpired(): void {
  if (isBrowser()) {
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
  }
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const data = await res.json();
    if (data && typeof data.error === "string" && data.error.trim()) {
      return data.error;
    }
  } catch {
    // ignore non-JSON body
  }
  return fallback;
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return null;

    try {
      const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });
      if (!res.ok) {
        clearSession();
        notifyAuthExpired();
        return null;
      }
      const data = (await res.json()) as { accessToken?: string; refreshToken?: string };
      if (!data.accessToken || !data.refreshToken) {
        clearSession();
        notifyAuthExpired();
        return null;
      }
      saveSession(data.accessToken, data.refreshToken);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function revokeRefreshToken(refreshToken: string | null): Promise<void> {
  if (!refreshToken) return;
  try {
    await fetch(`${API_URL}/api/v1/auth/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    });
  } catch {
    // Best-effort revocation
  }
}

export async function login(identifier: string, password: string): Promise<AuthUser> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: identifier.trim(), password }),
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError("Unable to reach the Savi API. Please check your connection.", 0);
  }

  if (!res.ok) {
    throw new ApiRequestError(await parseErrorMessage(res, "Invalid email, phone, or password."), res.status);
  }

  const data = (await res.json()) as AuthSessionResponse;
  if (!ALLOWED_ROLES.has(data.user.userType)) {
    await revokeRefreshToken(data.refreshToken);
    throw new ApiRequestError(
      `This app is for Customers. Your account role is "${data.user.userType}". Please use the matching Savi portal.`,
      403
    );
  }

  saveSession(data.accessToken, data.refreshToken, data.user);
  return data.user;
}

export async function register(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<AuthUser> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        password: input.password,
      }),
      cache: "no-store",
    });
  } catch {
    throw new ApiRequestError("Unable to reach the Savi API. Please check your connection.", 0);
  }

  if (!res.ok) {
    throw new ApiRequestError(await parseErrorMessage(res, "Could not create account."), res.status);
  }

  const data = (await res.json()) as AuthSessionResponse;
  saveSession(data.accessToken, data.refreshToken, data.user);
  return data.user;
}

export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken();
  clearSession();
  await revokeRefreshToken(refreshToken);
}

export async function restoreSession(): Promise<AuthUser | null> {
  const accessToken = getAccessToken();
  const refreshToken = getRefreshToken();
  if (!accessToken && !refreshToken) return null;

  try {
    const data = await api<{ user: AuthUser }>("/api/v1/auth/me");
    if (!data?.user || !ALLOWED_ROLES.has(data.user.userType)) {
      await logout();
      return null;
    }
    if (isBrowser()) {
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
    }
    return data.user;
  } catch (err) {
    if (err instanceof ApiRequestError && (err.status === 401 || err.status === 403)) {
      clearSession();
      return null;
    }
    // If API is temporarily unreachable, keep cached user so session isn't wiped prematurely
    return getStoredUser();
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let token = getAccessToken();
  if (!token && getRefreshToken()) {
    token = await refreshAccessToken();
  }

  const makeRequest = (bearer: string | null) =>
    fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
        ...(init.headers || {}),
      },
      cache: "no-store",
    });

  let res: Response;
  try {
    res = await makeRequest(token);
  } catch {
    throw new ApiRequestError(`API unreachable at ${path}`, 0);
  }

  if (res.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      try {
        res = await makeRequest(refreshed);
      } catch {
        throw new ApiRequestError(`API unreachable at ${path}`, 0);
      }
    } else {
      clearSession();
      notifyAuthExpired();
      throw new ApiRequestError("Session expired. Please sign in again.", 401);
    }
  }

  if (res.status === 401) {
    clearSession();
    notifyAuthExpired();
    throw new ApiRequestError("Session expired. Please sign in again.", 401);
  }

  if (!res.ok) {
    throw new ApiRequestError(await parseErrorMessage(res, `Request failed (${res.status})`), res.status);
  }

  return res.json() as Promise<T>;
}

export function savePendingPayment(ctx: PendingPaymentContext): void {
  if (!isBrowser()) return;
  try {
    sessionStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(ctx));
  } catch {
    // ignore storage errors
  }
}

export function getPendingPayment(): PendingPaymentContext | null {
  if (!isBrowser()) return null;
  try {
    const raw = sessionStorage.getItem(PENDING_PAYMENT_KEY);
    return raw ? (JSON.parse(raw) as PendingPaymentContext) : null;
  } catch {
    return null;
  }
}

export function clearPendingPayment(): void {
  if (!isBrowser()) return;
  try {
    sessionStorage.removeItem(PENDING_PAYMENT_KEY);
  } catch {
    // ignore
  }
}

export async function initializePayment(orderId: string, amount?: string): Promise<PaymentInitResponse> {
  const payload: { orderId: string; amount?: string } = { orderId };
  if (amount) payload.amount = amount;
  return api<PaymentInitResponse>("/api/v1/payments/initialize", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function verifyPayment(reference: string, transactionId: string): Promise<PaymentVerifyResponse> {
  return api<PaymentVerifyResponse>("/api/v1/payments/verify", {
    method: "POST",
    body: JSON.stringify({ reference, transactionId }),
  });
}
