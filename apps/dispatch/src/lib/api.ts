const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

export type ApiError = { error?: string };

async function loginAsRider(): Promise<string | null> {
  try {
    const email = (typeof window !== "undefined" && localStorage.getItem("savi_active_rider_email")) || "rider@savi.app";
    const loginRes = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier: email, password: "password123" }),
    }).catch(() => null);
    if (loginRes && loginRes.ok) {
      const loginData = await loginRes.json();
      if (typeof window !== "undefined") {
        localStorage.setItem("savi_rider_token", loginData.accessToken);
      }
      return loginData.accessToken;
    }
  } catch {
    // Silent fallback to avoid triggering Next dev overlay when backend is offline
  }
  return null;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let token = typeof window !== "undefined" ? localStorage.getItem("savi_rider_token") : null;
  if (!token) {
    token = await loginAsRider();
  }

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers || {}),
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(`API unreachable at ${path}`);
  }

  if (res.status === 401 || res.status === 403) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("savi_rider_token");
    }
    token = await loginAsRider();
    if (token) {
      try {
        res = await fetch(`${API_URL}${path}`, {
          ...init,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            ...(init.headers || {}),
          },
          cache: "no-store",
        });
      } catch {
        throw new Error(`API unreachable at ${path}`);
      }
    }
  }

  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as ApiError).error || `Request failed (${res.status})`);
  return body as T;
}
