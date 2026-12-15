import { apiRequest } from "@/lib/api";
import type { UserSummary } from "@/types/api";

export async function searchUsers(
  query: string,
  projectId?: number,
  limit = 10
): Promise<UserSummary[]> {
  const params = new URLSearchParams({
    q: query.trim(),
    limit: String(limit),
  });
  if (projectId !== undefined) {
    params.set("project_id", String(projectId));
  }

  return apiRequest<UserSummary[]>(`/users/search?${params.toString()}`, {
    method: "GET",
  });
}
