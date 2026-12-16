export interface ApiErrorDetail {
  detail?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface User {
  id: number;
  name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface UserSummary {
  id: number;
  name: string;
  email: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface LogoutResponse {
  message: string;
}

export interface DashboardStats {
  total_projects: number;
  active_projects: number;
  total_tasks: number;
  completed_tasks: number;
  pending_tasks: number;
}

export interface Project {
  id: number;
  name: string;
  description: string | null;
  owner_id: number;
  member_ids: number[];
  members: ProjectMember[];
  created_at: string;
  updated_at: string;
}

export interface ProjectCreate {
  name: string;
  description?: string | null;
}

export interface ProjectUpdate {
  name?: string;
  description?: string | null;
}

export interface ProjectMember {
  id: number;
  project_id: number;
  user_id: number;
  name: string;
  email: string;
  joined_at: string;
}

export type TaskPriority = "Low" | "Medium" | "High";
export type TaskStatus = "Todo" | "In Progress" | "Completed";

export interface Task {
  id: number;
  title: string;
  description: string | null;
  project_id: number;
  creator_id: number;
  assignee_id: number | null;
  priority: TaskPriority;
  status: TaskStatus;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskCreate {
  title: string;
  description?: string | null;
  assignee_id?: number | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  due_date?: string | null;
}

export interface TaskUpdate {
  title?: string;
  description?: string | null;
  assignee_id?: number | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  due_date?: string | null;
}

export type TaskListResponse = PaginatedResponse<Task>;

export interface ActivityLog {
  id: number;
  project_id: number | null;
  actor_id: number | null;
  actor_name: string;
  action: string;
  resource_type: string;
  resource_id: number;
  resource_name: string | null;
  description: string;
  created_at: string;
}

export type ActivityListResponse = PaginatedResponse<ActivityLog>;

export interface NotificationItem {
  id: number;
  recipient_id: number;
  title: string;
  message: string;
  notification_type: string;
  project_id: number | null;
  task_id: number | null;
  is_read: boolean;
  created_at: string;
}

export type NotificationListResponse = PaginatedResponse<NotificationItem>;

export interface UnreadCountResponse {
  unread_count: number;
}

export interface MarkAllReadResponse {
  updated_count: number;
}
