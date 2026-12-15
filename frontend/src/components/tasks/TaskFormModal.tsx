"use client";

import { useEffect, useState, type FormEvent } from "react";

import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { ApiError } from "@/lib/api";
import { inputClassName, validateDueDate } from "@/lib/validation";
import type {
  ProjectMember,
  Task,
  TaskCreate,
  TaskPriority,
  TaskStatus,
  TaskUpdate,
} from "@/types/api";

interface TaskFormModalProps {
  open: boolean;
  members: ProjectMember[];
  initialTask?: Task | null;
  onClose: () => void;
  onSubmit: (payload: TaskCreate | TaskUpdate) => Promise<void>;
}

interface TaskFieldErrors {
  title?: string;
  description?: string;
  due_date?: string;
}

const PRIORITIES: TaskPriority[] = ["Low", "Medium", "High"];
const STATUSES: TaskStatus[] = ["Todo", "In Progress", "Completed"];

export function TaskFormModal({
  open,
  members,
  initialTask,
  onClose,
  onSubmit,
}: TaskFormModalProps) {
  const isEditing = Boolean(initialTask);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState<string>("");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [status, setStatus] = useState<TaskStatus>("Todo");
  const [dueDate, setDueDate] = useState("");
  const [fieldErrors, setFieldErrors] = useState<TaskFieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setTitle(initialTask?.title ?? "");
      setDescription(initialTask?.description ?? "");
      setAssigneeId(
        initialTask?.assignee_id != null ? String(initialTask.assignee_id) : ""
      );
      setPriority(initialTask?.priority ?? "Medium");
      setStatus(initialTask?.status ?? "Todo");
      setDueDate(initialTask?.due_date ?? "");
      setFieldErrors({});
      setError(null);
    }
  }, [open, initialTask]);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }

    setError(null);
    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const nextErrors: TaskFieldErrors = {};

    if (!trimmedTitle) {
      nextErrors.title = "Task title is required.";
    } else if (trimmedTitle.length > 255) {
      nextErrors.title = "Task title must be 255 characters or fewer.";
    }

    if (trimmedDescription.length > 5000) {
      nextErrors.description = "Description must be 5000 characters or fewer.";
    }

    const allowPastDue = isEditing && dueDate === (initialTask?.due_date ?? "");
    const dueDateError = validateDueDate(dueDate, { allowPast: allowPastDue });
    if (dueDateError) {
      nextErrors.due_date = dueDateError;
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        title: trimmedTitle,
        description: trimmedDescription || null,
        assignee_id: assigneeId ? Number(assigneeId) : null,
        priority,
        status,
        due_date: dueDate || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to save task. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          {isEditing ? "Edit Task" : "Create Task"}
        </h2>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {isEditing
            ? "Only the task creator or assignee can update a task."
            : "Tasks can be assigned to any member of this project."}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {error && (
            <ErrorAlert message={error} onDismiss={() => setError(null)} />
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Title
            </label>
            <input
              id="task-title"
              type="text"
              required
              maxLength={255}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title) {
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
              placeholder="Implement API validation"
              aria-invalid={Boolean(fieldErrors.title)}
              className={inputClassName(Boolean(fieldErrors.title))}
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.title}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <textarea
              id="task-description"
              rows={3}
              maxLength={5000}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (fieldErrors.description) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    description: undefined,
                  }));
                }
              }}
              placeholder="Add acceptance criteria or implementation notes..."
              aria-invalid={Boolean(fieldErrors.description)}
              className={inputClassName(Boolean(fieldErrors.description))}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.description}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-assignee"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Assignee
              </label>
              <select
                id="task-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="">Unassigned</option>
                {members.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.name} ({member.email})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due-date"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Due date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value);
                  if (fieldErrors.due_date) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      due_date: undefined,
                    }));
                  }
                }}
                aria-invalid={Boolean(fieldErrors.due_date)}
                className={inputClassName(Boolean(fieldErrors.due_date))}
              />
              {fieldErrors.due_date && (
                <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {fieldErrors.due_date}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="task-priority"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-status"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : isEditing ? "Save Task" : "Create Task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
