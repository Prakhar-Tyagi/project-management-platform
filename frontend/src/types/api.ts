export interface HealthStatus {
  status: string;
  app: string;
  version: string;
  environment: string;
}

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
