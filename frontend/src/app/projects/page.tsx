"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  AuthenticatedShell,
  useAuthenticatedUser,
} from "@/components/layout/AuthenticatedShell";
import { ProjectFormModal } from "@/components/projects/ProjectFormModal";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { ApiError } from "@/lib/api";
import { createProject, listProjects } from "@/lib/projects";
import type { Project, ProjectCreate } from "@/types/api";

function ProjectsListContent() {
  const user = useAuthenticatedUser();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await listProjects();
      setProjects(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load projects."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  async function handleCreateProject(payload: ProjectCreate) {
    await createProject(payload);
    await loadProjects();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Projects
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Projects you own or belong to.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + New Project
        </button>
      </div>

      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => void loadProjects()}
          onDismiss={() => setError(null)}
          className="rounded-2xl px-4 py-3"
        />
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : projects.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-14 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            No projects found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Get started by creating your first project workspace.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Create Project
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-500/40"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                    {project.name}
                  </h2>
                  {project.owner_id === user.id && (
                    <span className="shrink-0 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      Owner
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {project.description || "No description provided."}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <span>
                  {project.member_ids.length}{" "}
                  {project.member_ids.length === 1 ? "member" : "members"}
                </span>
                <span className="font-medium text-indigo-600 dark:text-indigo-400">
                  Open project &rarr;
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <ProjectFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={(payload) => handleCreateProject(payload as ProjectCreate)}
      />
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <AuthenticatedShell>
      <ProjectsListContent />
    </AuthenticatedShell>
  );
}
