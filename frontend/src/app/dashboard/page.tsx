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
import { getDashboardStats } from "@/lib/dashboard";
import { createProject, listProjects } from "@/lib/projects";
import type { DashboardStats, Project, ProjectCreate } from "@/types/api";

function DashboardContent() {
  const user = useAuthenticatedUser();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsData, projectsData] = await Promise.all([
        getDashboardStats(),
        listProjects(),
      ]);
      setStats(statsData);
      setProjects(projectsData);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  async function handleCreateProject(payload: ProjectCreate) {
    await createProject(payload);
    await loadDashboard();
  }

  const statCards = stats
    ? [
        { label: "Total Projects", value: stats.total_projects },
        { label: "Active Projects", value: stats.active_projects },
        { label: "Total Tasks", value: stats.total_tasks },
        { label: "Completed Tasks", value: stats.completed_tasks },
        { label: "Pending Tasks", value: stats.pending_tasks },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Overview of your projects and task progress, {user.name}.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + Create Project
        </button>
      </div>

      {/* Error State */}
      {error && (
        <ErrorAlert
          message={error}
          onRetry={() => void loadDashboard()}
          onDismiss={() => setError(null)}
          className="rounded-2xl px-4 py-3"
        />
      )}

      {/* Loading State */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {statCards.map((card) => (
              <div
                key={card.label}
                className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          {/* Projects Overview */}
          <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Projects Overview
              </h2>
              <Link
                href="/projects"
                className="text-xs font-semibold text-indigo-600 transition hover:text-indigo-500 dark:text-indigo-400"
              >
                View all &rarr;
              </Link>
            </div>

            {projects.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-900 dark:text-white">
                  No projects yet
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Create your first project to start organizing tasks and team
                  members.
                </p>
                <button
                  type="button"
                  onClick={() => setCreateOpen(true)}
                  className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  Create Project
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {projects.slice(0, 5).map((project) => (
                  <Link
                    key={project.id}
                    href={`/projects/${project.id}`}
                    className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {project.name}
                        </p>
                        {project.owner_id === user.id && (
                          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                            Owner
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                        {project.description || "No description"}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        {project.member_ids.length}{" "}
                        {project.member_ids.length === 1 ? "member" : "members"}
                      </span>
                      <span className="text-slate-400">&rarr;</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <ProjectFormModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={(payload) => handleCreateProject(payload as ProjectCreate)}
      />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AuthenticatedShell>
      <DashboardContent />
    </AuthenticatedShell>
  );
}
