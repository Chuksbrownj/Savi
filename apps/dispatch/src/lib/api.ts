export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/+$/, "");

const ACCESS_KEY = "savi_dispatch_access_token";
const REFRESH_KEY = "savi_dispatch_refresh_token";
const USER_KEY = "savi_dispatch_user";
const ALLOWED_ROLES = new Set(["DispatchRider"]);

export const AUTH_EXPIRED_EVENT = "savi:dispatch-auth-expired";

export interface AuthUser {
  id: string;
  fullName?: string;
  email?: string;
  phone?: string;
  userType: string;
  isActive: boolean;
}

interface AuthSessionResponse {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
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
  return isBrowser() ? localStorage.getItem(ACCESS_KEY) : null;
}

export function getRefreshToken(): string | null {
  return isBrowser() ? localStorage.getItem(REFRESH_KEY) : null;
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
  localStorage.removeItem("savi_rider_token");
  localStorage.removeItem("savi_active_rider_email");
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
    // ignore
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
    // best-effort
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
    throw new ApiRequestError(await parseErrorMessage(res, "Invalid rider credentials."), res.status);
  }

  const data = (await res.json()) as AuthSessionResponse;
  if (!ALLOWED_ROLES.has(data.user.userType)) {
    await revokeRefreshToken(data.refreshToken);
    throw new ApiRequestError(
      `Dispatch app requires a DispatchRider account (signed in as "${data.user.userType}").`,
      403
    );
  }

  saveSession(data.accessToken, data.refreshToken, data.user);
  return data.user;
}

export async function logout(): Promise<void> {
  const refreshToken = getRefreshToken();
  clearSession();
  await revokeRefreshToken(refreshToken);
}

export async function restoreSession(): Promise<AuthUser | null> {
  if (!getAccessToken() && !getRefreshToken()) return null;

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
