import { getToken } from "@/lib/auth";
import { API_BASE_URL, BACKEND_ORIGIN } from "@/lib/config";
import type { ApiErrorDetail, HealthStatus } from "@/types/api";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;

  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const token = getToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const errorData = (await response.json()) as ApiErrorDetail;
      if (errorData.detail) {
        message = errorData.detail;
      }
    } catch {
      // Fall back to status-based message when response body is not JSON.
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function checkBackendHealth(): Promise<HealthStatus> {
  const response = await fetch(`${BACKEND_ORIGIN}/health`, {
    cache: "no-store",
  });

  if (!response.ok) {
    throw new ApiError("Backend health check failed", response.status);
  }

  return (await response.json()) as HealthStatus;
}
