"use client";

import { useCallback, useEffect, useState } from "react";

import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { ApiError } from "@/lib/api";
import {
  completeTask,
  createTask,
  deleteTask,
  listProjectTasks,
  updateTask,
} from "@/lib/tasks";
import type {
  Project,
  Task,
  TaskCreate,
  TaskListResponse,
  TaskPriority,
  TaskStatus,
  TaskUpdate,
} from "@/types/api";

interface TaskSectionProps {
  project: Project;
}

const PRIORITY_BADGE: Record<TaskPriority, string> = {
  High: "border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
  Medium:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  Low: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const STATUS_BADGE: Record<TaskStatus, string> = {
  Completed:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  "In Progress":
    "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300",
  Todo: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const PAGE_SIZE = 10;

export function TaskSection({ project }: TaskSectionProps) {
  const [taskData, setTaskData] = useState<TaskListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatus | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "">("");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState<number | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listProjectTasks(project.id, {
        q: search,
        status: statusFilter,
        priority: priorityFilter,
        page,
        page_size: PAGE_SIZE,
      });
      setTaskData(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load tasks."
      );
    } finally {
      setLoading(false);
    }
  }, [project.id, search, statusFilter, priorityFilter, page]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  async function handleCreateTask(payload: TaskCreate) {
    setActionError(null);
    await createTask(project.id, payload);
    setPage(1);
    await loadTasks();
  }

  async function handleUpdateTask(payload: TaskUpdate) {
    if (!editingTask) {
      return;
    }
    setActionError(null);
    await updateTask(editingTask.id, payload);
    await loadTasks();
  }

  async function handleQuickStatusChange(task: Task, nextStatus: TaskStatus) {
    if (updatingTaskId === task.id) {
      return;
    }
    setUpdatingTaskId(task.id);
    setActionError(null);
    try {
      if (nextStatus === "Completed") {
        await completeTask(task.id);
      } else {
        await updateTask(task.id, { status: nextStatus });
      }
      await loadTasks();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to update task status."
      );
    } finally {
      setUpdatingTaskId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingTask) {
      return;
    }
    setDeleting(true);
    setActionError(null);
    try {
      await deleteTask(deletingTask.id);
      setDeletingTask(null);
      await loadTasks();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to delete task."
      );
      setDeletingTask(null);
    } finally {
      setDeleting(false);
    }
  }

  const tasks = taskData?.items ?? [];
  const memberById = new Map(
    project.members.map((member) => [member.user_id, member])
  );
  const formatUserLabel = (userId: number) => {
    const member = memberById.get(userId);
    return member ? member.name : `User #${userId}`;
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Header & Controls */}
      <div className="border-b border-slate-200/80 p-5 dark:border-slate-800">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Tasks ({taskData?.total ?? 0})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Search, filter, assign, and track project deliverables.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            + New Task
          </button>
        </div>

        {/* Search & Filters */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search tasks by title..."
            aria-label="Search tasks"
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
          />

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as TaskStatus | "");
              setPage(1);
            }}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="">All Statuses</option>
            <option value="Todo">Todo</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value as TaskPriority | "");
              setPage(1);
            }}
            aria-label="Filter by priority"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          >
            <option value="">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>
        </div>

        {actionError && (
          <ErrorAlert
            message={actionError}
            onDismiss={() => setActionError(null)}
            className="mt-4"
          />
        )}
      </div>

      {/* Body */}
      {error ? (
        <div className="p-6 text-center text-sm text-rose-600 dark:text-rose-400">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => void loadTasks()}
            className="mt-2 font-semibold underline"
          >
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
            />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="px-6 py-12 text-center">
          {search || statusFilter || priorityFilter ? (
            <>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                No tasks match your search or filters
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try clearing filters or searching for a different keyword.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("");
                  setPriorityFilter("");
                  setPage(1);
                }}
                className="mt-4 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Clear Filters
              </button>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-slate-900 dark:text-white">
                No tasks in this project yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create your first task to start tracking progress.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                + Create First Task
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="flex flex-col justify-between gap-4 p-5 transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40 lg:flex-row lg:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-slate-400 dark:text-slate-500">
                    #{task.id}
                  </span>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {task.title}
                  </h3>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      PRIORITY_BADGE[task.priority]
                    }`}
                  >
                    {task.priority}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      STATUS_BADGE[task.status]
                    }`}
                  >
                    {task.status}
                  </span>
                </div>

                {task.description && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                    {task.description}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>
                    Assignee:{" "}
                    {task.assignee_id !== null
                      ? formatUserLabel(task.assignee_id)
                      : "Unassigned"}
                  </span>
                  <span>Creator: {formatUserLabel(task.creator_id)}</span>
                  {task.due_date && <span>Due: {task.due_date}</span>}
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <select
                  value={task.status}
                  disabled={updatingTaskId === task.id}
                  onChange={(e) =>
                    void handleQuickStatusChange(
                      task,
                      e.target.value as TaskStatus
                    )
                  }
                  aria-label={`Change status for ${task.title}`}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <option value="Todo">Todo</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>

                <button
                  type="button"
                  onClick={() => setEditingTask(task)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={() => setDeletingTask(task)}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {taskData && taskData.total_pages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200/80 px-5 py-3.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          <span>
            Page {taskData.page} of {taskData.total_pages} ({taskData.total}{" "}
            total)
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
              disabled={page >= taskData.total_pages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <TaskFormModal
        open={createOpen}
        members={project.members}
        onClose={() => setCreateOpen(false)}
        onSubmit={(payload) => handleCreateTask(payload as TaskCreate)}
      />

      <TaskFormModal
        open={editingTask !== null}
        members={project.members}
        initialTask={editingTask}
        onClose={() => setEditingTask(null)}
        onSubmit={(payload) => handleUpdateTask(payload as TaskUpdate)}
      />

      <ConfirmDialog
        open={deletingTask !== null}
        title="Delete task"
        description={`Delete "${deletingTask?.title ?? ""}"? Only project owners can delete tasks, and only while status is Todo.`}
        confirmLabel="Delete Task"
        loading={deleting}
        onCancel={() => setDeletingTask(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </section>
  );
}
