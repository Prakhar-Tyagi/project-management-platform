import { clearToken, getToken } from "@/lib/auth";
import { API_BASE_URL } from "@/lib/config";
import type { ApiErrorDetail } from "@/types/api";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function getDefaultErrorMessage(status: number): string {
  switch (status) {
    case 400:
      return "Invalid request. Please review your input and try again.";
    case 401:
      return "Your session has expired. Please sign in again.";
    case 403:
      return "You do not have permission to perform this action.";
    case 404:
      return "The requested resource was not found.";
    default:
      if (status >= 500) {
        return "A server error occurred. Please try again later.";
      }
      return `Request failed with status ${status}.`;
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

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError(
      "Unable to reach the server. Please check your connection and try again.",
      0
    );
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      !normalizedPath.startsWith("/auth/login") &&
      !normalizedPath.startsWith("/auth/register")
    ) {
      clearToken();
    }

    let message = getDefaultErrorMessage(response.status);
    if (response.status < 500) {
      try {
        const errorData = (await response.json()) as ApiErrorDetail;
        if (typeof errorData.detail === "string" && errorData.detail.trim()) {
          message = errorData.detail;
        }
      } catch {
        // Keep status-mapped fallback when response body is not JSON.
      }
    }

    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}
