"use client";

import { useCallback, useEffect, useState, type DragEvent } from "react";

import { TaskFormModal } from "@/components/tasks/TaskFormModal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { ApiError } from "@/lib/api";
import { triggerNotificationsRefresh } from "@/lib/notifications";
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
  onActivityChange?: () => void;
}

const BOARD_COLUMNS: TaskStatus[] = ["Todo", "In Progress", "Completed"];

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

const PAGE_SIZE_LIST = 10;
const PAGE_SIZE_BOARD = 50;

export function TaskSection({ project, onActivityChange }: TaskSectionProps) {
  const [viewMode, setViewMode] = useState<"board" | "list">("board");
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

  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listProjectTasks(project.id, {
        q: search,
        status: viewMode === "list" ? statusFilter : "",
        priority: priorityFilter,
        page: viewMode === "list" ? page : 1,
        page_size: viewMode === "board" ? PAGE_SIZE_BOARD : PAGE_SIZE_LIST,
      });
      setTaskData(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load tasks."
      );
    } finally {
      setLoading(false);
    }
  }, [project.id, search, statusFilter, priorityFilter, page, viewMode]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  async function handleCreateTask(payload: TaskCreate) {
    setActionError(null);
    await createTask(project.id, payload);
    setPage(1);
    await loadTasks();
    onActivityChange?.();
    triggerNotificationsRefresh();
  }

  async function handleUpdateTask(payload: TaskUpdate) {
    if (!editingTask) {
      return;
    }
    setActionError(null);
    await updateTask(editingTask.id, payload);
    await loadTasks();
    onActivityChange?.();
    triggerNotificationsRefresh();
  }

  async function handleStatusChange(task: Task, nextStatus: TaskStatus) {
    if (task.status === nextStatus || updatingTaskId === task.id) {
      return;
    }

    const previousTasks = taskData?.items ?? [];
    setUpdatingTaskId(task.id);
    setActionError(null);

    // Optimistic update for responsive board/list movement
    setTaskData((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((item) =>
              item.id === task.id ? { ...item, status: nextStatus } : item
            ),
          }
        : prev
    );

    try {
      if (nextStatus === "Completed") {
        await completeTask(task.id);
      } else {
        await updateTask(task.id, { status: nextStatus });
      }
      await loadTasks();
      onActivityChange?.();
      triggerNotificationsRefresh();
    } catch (err) {
      // Roll back to previous column/status on API or PBAC failure
      setTaskData((prev) =>
        prev ? { ...prev, items: previousTasks } : prev
      );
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
      onActivityChange?.();
      triggerNotificationsRefresh();
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : "Failed to delete task."
      );
      setDeletingTask(null);
    } finally {
      setDeleting(false);
    }
  }

  function handleDragStart(event: DragEvent<HTMLDivElement>, task: Task) {
    if (updatingTaskId === task.id) {
      event.preventDefault();
      return;
    }
    setDraggedTaskId(task.id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(task.id));
  }

  function handleDragOverColumn(
    event: DragEvent<HTMLDivElement>,
    column: TaskStatus
  ) {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverColumn !== column) {
      setDragOverColumn(column);
    }
  }

  function handleDropOnColumn(
    event: DragEvent<HTMLDivElement>,
    targetColumn: TaskStatus
  ) {
    event.preventDefault();
    setDragOverColumn(null);
    const idFromTransfer = Number(event.dataTransfer.getData("text/plain"));
    const targetId = draggedTaskId ?? idFromTransfer;
    setDraggedTaskId(null);

    const task = tasks.find((t) => t.id === targetId);
    if (task && task.status !== targetColumn) {
      void handleStatusChange(task, targetColumn);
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
              Drag tasks between columns or use the status selector to update
              progress.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-medium dark:border-slate-700 dark:bg-slate-950">
              <button
                type="button"
                onClick={() => setViewMode("board")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  viewMode === "board"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                Board
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`rounded-lg px-3 py-1.5 transition ${
                  viewMode === "list"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                    : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                List
              </button>
            </div>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              + New Task
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div
          className={`mt-4 grid gap-3 ${
            viewMode === "list" ? "sm:grid-cols-3" : "sm:grid-cols-2"
          }`}
        >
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

          {viewMode === "list" && (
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
          )}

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
        <div className="p-5">
          <ErrorAlert
            message={error}
            onDismiss={() => setError(null)}
            onRetry={() => void loadTasks()}
          />
        </div>
      ) : loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-20 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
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
      ) : viewMode === "board" ? (
        <div className="grid gap-4 p-5 lg:grid-cols-3">
          {BOARD_COLUMNS.map((column) => {
            const columnTasks = tasks.filter((t) => t.status === column);
            const isDropTarget = dragOverColumn === column;

            return (
              <div
                key={column}
                onDragOver={(e) => handleDragOverColumn(e, column)}
                onDragLeave={() => {
                  if (dragOverColumn === column) {
                    setDragOverColumn(null);
                  }
                }}
                onDrop={(e) => handleDropOnColumn(e, column)}
                className={`flex min-h-[260px] flex-col rounded-2xl border p-3 transition ${
                  isDropTarget
                    ? "border-indigo-400 bg-indigo-50/50 ring-2 ring-indigo-500/30 dark:border-indigo-500 dark:bg-indigo-500/10"
                    : "border-slate-200/80 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50"
                }`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[column]}`}
                  >
                    {column}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {columnTasks.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5">
                  {columnTasks.length === 0 ? (
                    <div className="flex h-24 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400 dark:border-slate-800 dark:text-slate-500">
                      Drop task here
                    </div>
                  ) : (
                    columnTasks.map((task) => (
                      <div
                        key={task.id}
                        draggable={updatingTaskId !== task.id}
                        onDragStart={(e) => handleDragStart(e, task)}
                        onDragEnd={() => {
                          setDraggedTaskId(null);
                          setDragOverColumn(null);
                        }}
                        className={`cursor-grab rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-sm transition hover:border-indigo-200 active:cursor-grabbing dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40 ${
                          draggedTaskId === task.id ? "opacity-50" : ""
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {task.title}
                          </h3>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                              PRIORITY_BADGE[task.priority]
                            }`}
                          >
                            {task.priority}
                          </span>
                        </div>

                        {task.description && (
                          <p className="mt-1.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                            {task.description}
                          </p>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>
                            {task.assignee_id !== null
                              ? formatUserLabel(task.assignee_id)
                              : "Unassigned"}
                          </span>
                          {task.due_date && <span>Due {task.due_date}</span>}
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                          <select
                            value={task.status}
                            disabled={updatingTaskId === task.id}
                            onChange={(e) =>
                              void handleStatusChange(
                                task,
                                e.target.value as TaskStatus
                              )
                            }
                            aria-label={`Change status for ${task.title}`}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-indigo-500 focus:outline-none disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                          >
                            <option value="Todo">Todo</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Completed">Completed</option>
                          </select>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingTask(task)}
                              className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTask(task)}
                              className="rounded-md px-2 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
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
                    void handleStatusChange(task, e.target.value as TaskStatus)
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

      {/* Pagination (List view) */}
      {viewMode === "list" && taskData && taskData.total_pages > 1 && (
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
