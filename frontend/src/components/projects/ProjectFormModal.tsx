"use client";

import { useEffect, useState, type FormEvent } from "react";

import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { ApiError } from "@/lib/api";
import { inputClassName } from "@/lib/validation";
import type { Project, ProjectCreate, ProjectUpdate } from "@/types/api";

interface ProjectFormModalProps {
  open: boolean;
  initialProject?: Project | null;
  onClose: () => void;
  onSubmit: (payload: ProjectCreate | ProjectUpdate) => Promise<void>;
}

interface ProjectFieldErrors {
  name?: string;
  description?: string;
}

export function ProjectFormModal({
  open,
  initialProject,
  onClose,
  onSubmit,
}: ProjectFormModalProps) {
  const isEditing = Boolean(initialProject);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ProjectFieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(initialProject?.name ?? "");
      setDescription(initialProject?.description ?? "");
      setFieldErrors({});
      setError(null);
    }
  }, [open, initialProject]);

  if (!open) {
    return null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) {
      return;
    }

    setError(null);
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();
    const nextErrors: ProjectFieldErrors = {};

    if (!trimmedName) {
      nextErrors.name = "Project name is required.";
    } else if (trimmedName.length > 255) {
      nextErrors.name = "Project name must be 255 characters or fewer.";
    }

    if (trimmedDescription.length > 2000) {
      nextErrors.description = "Description must be 2000 characters or fewer.";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        name: trimmedName,
        description: trimmedDescription || null,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to save project. Please try again."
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
          {isEditing ? "Edit Project" : "Create Project"}
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {isEditing
            ? "Update project details. Only project owners can make changes."
            : "Set up a new workspace for your team and tasks."}
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {error && (
            <ErrorAlert message={error} onDismiss={() => setError(null)} />
          )}

          <div>
            <label
              htmlFor="project-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Project name
            </label>
            <input
              id="project-name"
              type="text"
              required
              maxLength={255}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) {
                  setFieldErrors((prev) => ({ ...prev, name: undefined }));
                }
              }}
              placeholder="Core Platform"
              aria-invalid={Boolean(fieldErrors.name)}
              className={inputClassName(Boolean(fieldErrors.name))}
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.name}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="project-description"
              className="block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Description
            </label>
            <textarea
              id="project-description"
              rows={3}
              maxLength={2000}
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
              placeholder="Optional summary of goals and scope..."
              aria-invalid={Boolean(fieldErrors.description)}
              className={inputClassName(Boolean(fieldErrors.description))}
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {fieldErrors.description}
              </p>
            )}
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
              {saving
                ? "Saving..."
                : isEditing
                  ? "Save Changes"
                  : "Create Project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
