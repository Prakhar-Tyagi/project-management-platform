"use client";

import { useEffect, useRef, useState } from "react";

import { ApiError } from "@/lib/api";
import { searchUsers } from "@/lib/users";
import type { UserSummary } from "@/types/api";

interface UserSearchPickerProps {
  projectId?: number;
  excludedUserIds?: number[];
  disabled?: boolean;
  placeholder?: string;
  onSelect: (user: UserSummary) => Promise<void> | void;
}

export function UserSearchPicker({
  projectId,
  excludedUserIds = [],
  disabled = false,
  placeholder = "Search users by name or email...",
  onSelect,
}: UserSearchPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<UserSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectingId, setSelectingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const timer = setTimeout(() => {
      searchUsers(trimmed, projectId)
        .then((users) => {
          if (!cancelled) {
            const excluded = new Set(excludedUserIds);
            setResults(users.filter((u) => !excluded.has(u.id)));
            setOpen(true);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(
              err instanceof ApiError ? err.message : "Failed to search users."
            );
            setResults([]);
            setOpen(true);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, projectId, excludedUserIds]);

  async function handleSelect(user: UserSummary) {
    setSelectingId(user.id);
    setError(null);
    try {
      await onSelect(user);
      setQuery("");
      setResults([]);
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to select user."
      );
    } finally {
      setSelectingId(null);
    }
  }

  return (
    <div ref={containerRef} className="relative w-full sm:w-80">
      <div className="relative">
        <input
          type="search"
          value={query}
          disabled={disabled}
          onFocus={() => {
            if (query.trim()) {
              setOpen(true);
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          aria-label="Search users to add"
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
        />
        {loading && (
          <span
            aria-hidden="true"
            className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent"
          />
        )}
      </div>

      {open && query.trim() && (
        <div className="absolute right-0 z-40 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
          {error ? (
            <p className="px-3.5 py-3 text-xs text-rose-600 dark:text-rose-400">
              {error}
            </p>
          ) : loading ? (
            <p className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
              Searching users...
            </p>
          ) : results.length === 0 ? (
            <p className="px-3.5 py-3 text-xs text-slate-500 dark:text-slate-400">
              No matching users found.
            </p>
          ) : (
            <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
              {results.map((user) => (
                <li key={user.id}>
                  <button
                    type="button"
                    disabled={selectingId === user.id}
                    onClick={() => void handleSelect(user)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition hover:bg-indigo-50/70 disabled:opacity-60 dark:hover:bg-indigo-500/10"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {user.name}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {user.email}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {selectingId === user.id ? "Adding..." : "Add"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
