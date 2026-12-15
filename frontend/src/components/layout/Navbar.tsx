import Link from "next/link";

import { ThemeToggle } from "@/components/ui/ThemeToggle";

export function Navbar() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur dark:border-slate-800/80 dark:bg-[#0b0f19]/90">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white shadow-sm">
            PM
          </span>
          <span>TaskFlow</span>
        </Link>

        <nav className="flex items-center gap-2.5 text-sm font-medium sm:gap-3">
          <Link
            href="#features"
            className="hidden rounded-md px-3 py-2 text-slate-600 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white sm:inline-block"
          >
            Features
          </Link>
          <ThemeToggle />
          <Link
            href="/login"
            className="rounded-lg px-3.5 py-2 text-slate-700 transition hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-indigo-600 px-3.5 py-2 text-white shadow-sm transition hover:bg-indigo-700"
          >
            Get started
          </Link>
        </nav>
      </div>
    </header>
  );
}
