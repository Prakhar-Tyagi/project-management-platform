"use client";

import { useState } from "react";

import { UserSearchPicker } from "@/components/projects/UserSearchPicker";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorAlert } from "@/components/ui/ErrorAlert";
import { ApiError } from "@/lib/api";
import { addProjectMember, removeProjectMember } from "@/lib/projects";
import { triggerNotificationsRefresh } from "@/lib/notifications";
import type { Project, ProjectMember, User, UserSummary } from "@/types/api";

interface ProjectMembersCardProps {
  project: Project;
  currentUser: User;
  onProjectUpdated: () => Promise<void>;
}

export function ProjectMembersCard({
  project,
  currentUser,
  onProjectUpdated,
}: ProjectMembersCardProps) {
  const [error, setError] = useState<string | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<ProjectMember | null>(
    null
  );
  const [removing, setRemoving] = useState(false);

  const isOwner = project.owner_id === currentUser.id;

  async function handleSelectUser(user: UserSummary) {
    setError(null);
    await addProjectMember(project.id, user.id);
    await onProjectUpdated();
    triggerNotificationsRefresh();
  }

  async function handleConfirmRemove() {
    if (!memberToRemove) {
      return;
    }
    setRemoving(true);
    setError(null);
    try {
      await removeProjectMember(project.id, memberToRemove.user_id);
      setMemberToRemove(null);
      await onProjectUpdated();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to remove project member."
      );
      setMemberToRemove(null);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Project Members ({project.members.length})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            {isOwner
              ? "Search by name or email to add members to this project."
              : "Only the project owner can add or remove members."}
          </p>
        </div>

        {isOwner && (
          <UserSearchPicker
            projectId={project.id}
            excludedUserIds={project.member_ids}
            onSelect={handleSelectUser}
          />
        )}
      </div>

      {error && (
        <ErrorAlert
          message={error}
          onDismiss={() => setError(null)}
          className="mt-4"
        />
      )}

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {project.members.map((member) => {
          const isProjectOwner = member.user_id === project.owner_id;
          const isCurrentUser = member.user_id === currentUser.id;
          return (
            <div
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/60"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                    {member.name}
                  </p>
                  {isProjectOwner && (
                    <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                      Owner
                    </span>
                  )}
                  {isCurrentUser && (
                    <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      You
                    </span>
                  )}
                </div>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {member.email}
                </p>
              </div>

              {!isProjectOwner && isOwner && (
                <button
                  type="button"
                  onClick={() => setMemberToRemove(member)}
                  aria-label={`Remove ${member.name}`}
                  className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
                >
                  Remove
                </button>
              )}
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={memberToRemove !== null}
        title="Remove project member"
        description={`Remove ${memberToRemove?.name ?? ""} (${memberToRemove?.email ?? ""}) from ${project.name}? They will immediately lose access to this project and its tasks.`}
        confirmLabel="Remove Member"
        loading={removing}
        onCancel={() => setMemberToRemove(null)}
        onConfirm={() => void handleConfirmRemove()}
      />
    </section>
  );
}
