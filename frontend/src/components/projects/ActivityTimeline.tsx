"use client";

import { useCallback, useEffect, useState } from "react";

import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { ApiError } from "@/lib/api";
import { listProjectActivities } from "@/lib/activities";
import { formatIstDateTime } from "@/lib/date";
import type { ActivityListResponse } from "@/types/api";

interface ActivityTimelineProps {
  projectId: number;
  refreshKey?: number;
}

const ACTION_LABELS: Record<string, string> = {
  "project.created": "Project Created",
  "project.updated": "Project Updated",
  "project.deleted": "Project Deleted",
  "project.member_added": "Member Added",
  "project.member_removed": "Member Removed",
  "task.created": "Task Created",
  "task.updated": "Task Updated",
  "task.assigned": "Task Assigned",
  "task.completed": "Task Completed",
  "task.deleted": "Task Deleted",
};

function formatActionLabel(action: string): string {
  if (ACTION_LABELS[action]) {
    return ACTION_LABELS[action];
  }
  return action
    .replace(/[._]/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getResourceLabel(
  resourceType: string,
  resourceName: string | null,
  description: string
): string {
  if (resourceName) {
    return `${resourceType}: ${resourceName}`;
  }
  const match = description.match(/'([^']+)'/);
  if (match?.[1]) {
    return `${resourceType}: ${match[1]}`;
  }
  return resourceType;
}

const ACTION_BADGE_STYLES: Record<string, string> = {
  "project.created":
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  "project.updated":
    "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
  "project.member_added":
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  "project.member_removed":
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  "task.created":
    "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  "task.completed":
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  "task.deleted":
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
};

const PAGE_SIZE = 10;

export function ActivityTimeline({
  projectId,
  refreshKey = 0,
}: ActivityTimelineProps) {
  const [data, setData] = useState<ActivityListResponse | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listProjectActivities(projectId, page, PAGE_SIZE);
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load activity timeline."
      );
    } finally {
      setLoading(false);
    }
  }, [projectId, page]);

  useEffect(() => {
    void loadActivities();
  }, [loadActivities, refreshKey]);

  const items = data?.items ?? [];

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Activity Timeline ({data?.total ?? 0})
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Immutable audit log of project, member, and task changes.
        </p>
      </div>

      {error ? (
        <div className="p-5">
          <ErrorAlert
            message={error}
            onDismiss={() => setError(null)}
            onRetry={() => void loadActivities()}
          />
        </div>
      ) : loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            No activity recorded yet
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Changes to this project and its tasks will appear here.
          </p>
        </div>
      ) : (
        <ol className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((activity) => {
            const badgeStyle =
              ACTION_BADGE_STYLES[activity.action] ??
              "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";

            return (
              <li
                key={activity.id}
                className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">
                      {activity.actor_name}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}
                    >
                      {formatActionLabel(activity.action)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {getResourceLabel(
                        activity.resource_type,
                        activity.resource_name,
                        activity.description
                      )}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {activity.description}
                  </p>
                </div>

                <time
                  dateTime={activity.created_at}
                  className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500"
                >
                  {formatIstDateTime(activity.created_at)}
                </time>
              </li>
            );
          })}
        </ol>
      )}

      {data && data.total_pages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200/80 px-5 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <span>
            Page {data.page} of {data.total_pages} ({data.total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= data.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
