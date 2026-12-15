import type { ReactNode } from "react";

interface FeatureCardProps {
  title: string;
  description: string;
  badge: string;
  icon: ReactNode;
}

export function FeatureCard({
  title,
  description,
  badge,
  icon,
}: FeatureCardProps) {
  return (
    <div className="group flex flex-col rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80 dark:hover:border-indigo-500/40">
      <div className="flex items-center justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50/80 text-indigo-600 transition-colors group-hover:bg-indigo-600 group-hover:text-white dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-indigo-400">
          {icon}
        </div>
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          {badge}
        </span>
      </div>
      <h3 className="mt-5 text-base font-semibold tracking-tight text-slate-900 dark:text-white">
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}
