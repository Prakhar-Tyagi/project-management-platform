import { apiRequest } from "@/lib/api";
import type { DashboardStats } from "@/types/api";

export async function getDashboardStats(): Promise<DashboardStats> {
  return apiRequest<DashboardStats>("/dashboard/stats", {
    method: "GET",
  });
}
