import { apiRequest } from "@/lib/api";
import type {
  LoginRequest,
  LogoutResponse,
  RegisterRequest,
  TokenResponse,
  User,
} from "@/types/api";

const TOKEN_STORAGE_KEY = "taskflow_access_token";
export const AUTH_CHANGE_EVENT = "taskflow-auth-change";

export function getToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setToken(token: string): void {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function clearToken(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export async function registerUser(payload: RegisterRequest): Promise<User> {
  return apiRequest<User>("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function loginUser(payload: LoginRequest): Promise<TokenResponse> {
  const data = await apiRequest<TokenResponse>("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  setToken(data.access_token);
  return data;
}

export async function getCurrentUser(): Promise<User> {
  return apiRequest<User>("/auth/me", {
    method: "GET",
  });
}

export async function logoutUser(): Promise<void> {
  try {
    await apiRequest<LogoutResponse>("/auth/logout", {
      method: "POST",
    });
  } finally {
    clearToken();
  }
}
