import { apiRequest } from "@/lib/api";
import type {
  Project,
  ProjectCreate,
  ProjectMember,
  ProjectUpdate,
} from "@/types/api";

export async function listProjects(): Promise<Project[]> {
  return apiRequest<Project[]>("/projects", { method: "GET" });
}

export async function getProject(projectId: number): Promise<Project> {
  return apiRequest<Project>(`/projects/${projectId}`, { method: "GET" });
}

export async function createProject(payload: ProjectCreate): Promise<Project> {
  return apiRequest<Project>("/projects", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateProject(
  projectId: number,
  payload: ProjectUpdate
): Promise<Project> {
  return apiRequest<Project>(`/projects/${projectId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteProject(projectId: number): Promise<void> {
  return apiRequest<void>(`/projects/${projectId}`, {
    method: "DELETE",
  });
}

export async function addProjectMember(
  projectId: number,
  userId: number
): Promise<ProjectMember> {
  return apiRequest<ProjectMember>(`/projects/${projectId}/members`, {
    method: "POST",
    body: JSON.stringify({ user_id: userId }),
  });
}

export async function removeProjectMember(
  projectId: number,
  userId: number
): Promise<void> {
  return apiRequest<void>(`/projects/${projectId}/members/${userId}`, {
    method: "DELETE",
  });
}
