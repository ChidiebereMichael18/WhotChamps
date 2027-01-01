import { API } from "./socket";

export type AuthUser = {
  name: string;
  email: string;
  avatar: string;
  points: number;
  wins: number;
};

const TOKEN_KEY = "whot_token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // ignore storage errors
  }
}

export function clearToken() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function fetchMe(): Promise<AuthUser | null> {
  const token = getToken();
  if (!token) return null;
  try {
    const res = await fetch(`${API}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      if (res.status === 401) clearToken();
      return null;
    }
    const data = (await res.json()) as { user: AuthUser };
    return data.user;
  } catch {
    return null;
  }
}

export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
  avatar: string;
}): Promise<{ user?: AuthUser; error?: string }> {
  try {
    const res = await fetch(`${API}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as { token?: string; user?: AuthUser; message?: string };
    if (!res.ok || !data.token || !data.user) {
      return { error: data.message || "Could not create account." };
    }
    setToken(data.token);
    return { user: data.user };
  } catch {
    return { error: "Could not reach server." };
  }
}

export async function loginAccount(input: {
  email: string;
  password: string;
}): Promise<{ user?: AuthUser; error?: string }> {
  try {
    const res = await fetch(`${API}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = (await res.json()) as { token?: string; user?: AuthUser; message?: string };
    if (!res.ok || !data.token || !data.user) {
      return { error: data.message || "Invalid email or password." };
    }
    setToken(data.token);
    return { user: data.user };
  } catch {
    return { error: "Could not reach server." };
  }
}
