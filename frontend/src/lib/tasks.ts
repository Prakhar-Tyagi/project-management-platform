import { apiRequest } from "@/lib/api";
import type {
  Task,
  TaskCreate,
  TaskListResponse,
  TaskPriority,
  TaskStatus,
  TaskUpdate,
} from "@/types/api";

export interface ListTasksParams {
  q?: string;
  status?: TaskStatus | "";
  priority?: TaskPriority | "";
  page?: number;
  page_size?: number;
}

export async function listProjectTasks(
  projectId: number,
  params: ListTasksParams = {}
): Promise<TaskListResponse> {
  const search = new URLSearchParams();
  if (params.q && params.q.trim()) {
    search.set("q", params.q.trim());
  }
  if (params.status) {
    search.set("status", params.status);
  }
  if (params.priority) {
    search.set("priority", params.priority);
  }
  if (params.page) {
    search.set("page", String(params.page));
  }
  if (params.page_size) {
    search.set("page_size", String(params.page_size));
  }

  const query = search.toString();
  const path = query
    ? `/projects/${projectId}/tasks?${query}`
    : `/projects/${projectId}/tasks`;

  return apiRequest<TaskListResponse>(path, { method: "GET" });
}

export async function createTask(
  projectId: number,
  payload: TaskCreate
): Promise<Task> {
  return apiRequest<Task>(`/projects/${projectId}/tasks`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTask(
  taskId: number,
  payload: TaskUpdate
): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteTask(taskId: number): Promise<void> {
  return apiRequest<void>(`/tasks/${taskId}`, {
    method: "DELETE",
  });
}

export async function completeTask(taskId: number): Promise<Task> {
  return apiRequest<Task>(`/tasks/${taskId}/complete`, {
    method: "PATCH",
  });
}
