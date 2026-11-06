const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export type ApiError = { error?: string };

async function loginAsOwner(): Promise<string | null> {
  try {
    const loginRes = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: "owner@savi.app", password: "password123" }),
    });
    if (loginRes.ok) {
      const loginData = await loginRes.json();
      if (typeof window !== "undefined") {
        localStorage.setItem("savi_business_token", loginData.accessToken);
      }
      return loginData.accessToken;
    }
  } catch (e) {
    console.error("Auto login error:", e);
  }
  return null;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let token = typeof window !== "undefined" ? localStorage.getItem("savi_business_token") : null;
  if (!token) {
    token = await loginAsOwner();
  }

  let res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
    cache: "no-store",
  });

  // If unauthorized, re-authenticate once and retry
  if (res.status === 401 || res.status === 403) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("savi_business_token");
    }
    token = await loginAsOwner();
    if (token) {
      res = await fetch(`${API_URL}${path}`, {
        ...init,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(init.headers || {}),
        },
        cache: "no-store",
      });
    }
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as ApiError).error || `Request failed (${res.status})`);
  return body as T;
}
