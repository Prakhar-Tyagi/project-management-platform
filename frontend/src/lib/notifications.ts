import { apiRequest } from "@/lib/api";
import type {
  MarkAllReadResponse,
  NotificationItem,
  NotificationListResponse,
  UnreadCountResponse,
} from "@/types/api";

export const NOTIFICATIONS_REFRESH_EVENT = "taskflow-notifications-refresh";

export function triggerNotificationsRefresh(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(NOTIFICATIONS_REFRESH_EVENT));
  }
}

export async function listNotifications(
  page = 1,
  pageSize = 15
): Promise<NotificationListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  return apiRequest<NotificationListResponse>(
    `/notifications?${params.toString()}`,
    { method: "GET" }
  );
}

export async function getUnreadNotificationCount(): Promise<UnreadCountResponse> {
  return apiRequest<UnreadCountResponse>("/notifications/unread-count", {
    method: "GET",
  });
}

export async function markNotificationAsRead(
  notificationId: number
): Promise<NotificationItem> {
  return apiRequest<NotificationItem>(
    `/notifications/${notificationId}/read`,
    { method: "PATCH" }
  );
}

export async function markAllNotificationsAsRead(): Promise<MarkAllReadResponse> {
  return apiRequest<MarkAllReadResponse>("/notifications/read-all", {
    method: "PATCH",
  });
}
