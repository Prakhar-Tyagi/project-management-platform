import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-[#0b0f19]">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-[11px] font-bold text-white">
              PM
            </span>
            <span>TaskFlow</span>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Modern project &amp; task management with Policy-Based Access
            Control.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600 dark:text-slate-400">
          <Link
            href="#features"
            className="transition hover:text-slate-900 dark:hover:text-white"
          >
            Features
          </Link>
          <Link
            href="/login"
            className="transition hover:text-slate-900 dark:hover:text-white"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="transition hover:text-slate-900 dark:hover:text-white"
          >
            Get started
          </Link>
          <span className="text-slate-400 dark:text-slate-500">
            &copy; {new Date().getFullYear()} TaskFlow
          </span>
        </div>
      </div>
    </footer>
  );
}
