"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import {
  AuthenticatedShell,
  useAuthenticatedUser,
} from "@/components/layout/AuthenticatedShell";
import { ActivityTimeline } from "@/components/projects/ActivityTimeline";
import { ProjectFormModal } from "@/components/projects/ProjectFormModal";
import { ProjectMembersCard } from "@/components/projects/ProjectMembersCard";
import { TaskSection } from "@/components/tasks/TaskSection";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { ApiError } from "@/lib/api";
import { deleteProject, getProject, updateProject } from "@/lib/projects";
import type { Project, ProjectUpdate } from "@/types/api";

function ProjectDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const user = useAuthenticatedUser();

  const projectId = Number(params.id);

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [activityRefreshKey, setActivityRefreshKey] = useState(0);

  const loadProject = useCallback(async () => {
    if (!Number.isInteger(projectId) || projectId <= 0) {
      setError("Invalid project ID.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await getProject(projectId);
      setProject(data);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to load project."
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void loadProject();
  }, [loadProject]);

  async function handleUpdateProject(payload: ProjectUpdate) {
    if (!project) {
      return;
    }
    const updated = await updateProject(project.id, payload);
    setProject(updated);
    setActivityRefreshKey((k) => k + 1);
  }

  async function handleDeleteProject() {
    if (!project) {
      return;
    }
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteProject(project.id);
      router.push("/projects");
    } catch (err) {
      setDeleteError(
        err instanceof ApiError ? err.message : "Failed to delete project."
      );
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      </div>
    );
  }

  if (error || !project) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
        <p className="font-semibold">{error ?? "Project not found."}</p>
        <div className="mt-4 flex items-center gap-4">
          <button
            type="button"
            onClick={() => void loadProject()}
            className="font-semibold underline"
          >
            Retry
          </button>
          <Link href="/projects" className="font-semibold underline">
            &larr; Back to Projects
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = project.owner_id === user.id;
  const ownerMember = project.members.find(
    (member) => member.user_id === project.owner_id
  );

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/projects"
          className="text-xs font-medium text-slate-500 transition hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          &larr; Back to Projects
        </Link>
      </div>

      {/* Project Header */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {project.name}
              </h1>
              {isOwner && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                  Owner
                </span>
              )}
            </div>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {project.description || "No description provided."}
            </p>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              Owner:{" "}
              {ownerMember
                ? `${ownerMember.name} (${ownerMember.email})`
                : `User #${project.owner_id}`}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Edit Project
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20"
            >
              Delete
            </button>
          </div>
        </div>

        {deleteError && (
          <ErrorAlert
            message={deleteError}
            onDismiss={() => setDeleteError(null)}
            className="mt-4"
          />
        )}
      </div>

      {/* Members */}
      <ProjectMembersCard
        project={project}
        currentUser={user}
        onProjectUpdated={async () => {
          await loadProject();
          setActivityRefreshKey((k) => k + 1);
        }}
      />

      {/* Tasks */}
      <TaskSection
        project={project}
        onActivityChange={() => setActivityRefreshKey((k) => k + 1)}
      />

      {/* Activity Timeline */}
      <ActivityTimeline
        projectId={project.id}
        refreshKey={activityRefreshKey}
      />

      <ProjectFormModal
        open={editOpen}
        initialProject={project}
        onClose={() => setEditOpen(false)}
        onSubmit={(payload) => handleUpdateProject(payload as ProjectUpdate)}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Delete project"
        description={`Are you sure you want to delete "${project.name}"? All tasks and memberships in this project will be permanently removed.`}
        confirmLabel="Delete Project"
        loading={deleting}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void handleDeleteProject()}
      />
    </div>
  );
}

export default function ProjectDetailPage() {
  return (
    <AuthenticatedShell>
      <ProjectDetailContent />
    </AuthenticatedShell>
  );
}
