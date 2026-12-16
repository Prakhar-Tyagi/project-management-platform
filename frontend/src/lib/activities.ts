import { apiRequest } from "@/lib/api";
import type { ActivityListResponse } from "@/types/api";

export async function listProjectActivities(
  projectId: number,
  page = 1,
  pageSize = 15
): Promise<ActivityListResponse> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  });
  return apiRequest<ActivityListResponse>(
    `/projects/${projectId}/activities?${params.toString()}`,
    { method: "GET" }
  );
}
