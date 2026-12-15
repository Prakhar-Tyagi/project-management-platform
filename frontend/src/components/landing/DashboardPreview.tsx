const MOCK_PROJECTS = [
  { name: "Core Platform", tasks: 12, active: true },
  { name: "Mobile Onboarding", tasks: 8, active: false },
  { name: "API v2 Migration", tasks: 4, active: false },
];

const MOCK_TASKS = [
  {
    id: "TF-104",
    title: "Enforce PBAC policy checks in task service",
    status: "Completed",
    priority: "High",
    assignee: "AK",
    due: "Dec 14",
  },
  {
    id: "TF-108",
    title: "Add search & priority filters to project board",
    status: "In Progress",
    priority: "High",
    assignee: "PT",
    due: "Dec 18",
  },
  {
    id: "TF-112",
    title: "Design workspace member invitation modal",
    status: "In Progress",
    priority: "Medium",
    assignee: "SR",
    due: "Dec 20",
  },
  {
    id: "TF-115",
    title: "Export OpenAPI & Postman collection",
    status: "Todo",
    priority: "Low",
    assignee: "MK",
    due: "Dec 22",
  },
];

const STATUS_STYLES: Record<string, string> = {
  Completed:
    "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  "In Progress":
    "border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/10 dark:text-indigo-300",
  Todo: "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const PRIORITY_STYLES: Record<string, string> = {
  High: "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
  Medium:
    "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  Low: "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300",
};

export function DashboardPreview() {
  return (
    <div className="relative mx-auto mt-14 max-w-5xl">
      <div
        aria-hidden="true"
        className="absolute -inset-x-6 -inset-y-4 -z-10 rounded-3xl bg-gradient-to-b from-indigo-100/70 via-slate-100/40 to-transparent blur-2xl dark:from-indigo-500/15 dark:via-slate-900/20"
      />

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_20px_50px_-12px_rgba(15,23,42,0.12)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.6)]">
        {/* Window Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/80 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
            <span className="ml-3 hidden text-xs font-medium text-slate-500 dark:text-slate-400 sm:inline">
              TaskFlow Workspace / Core Platform
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              PBAC Protected
            </span>
            <span className="rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white">
              + New Task
            </span>
          </div>
        </div>

        <div className="grid md:grid-cols-[220px_1fr]">
          {/* Sidebar */}
          <aside className="hidden border-r border-slate-200/80 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40 md:block">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Projects
            </p>
            <ul className="mt-2.5 space-y-1">
              {MOCK_PROJECTS.map((project) => (
                <li
                  key={project.name}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium ${
                    project.active
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "text-slate-600 dark:text-slate-400"
                  }`}
                >
                  <span className="truncate">{project.name}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      project.active
                        ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200"
                        : "bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    {project.tasks}
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-6 rounded-xl border border-slate-200/80 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Active Sprint Progress
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
                75%
              </p>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div className="h-full w-3/4 rounded-full bg-indigo-600" />
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <div className="p-4 sm:p-6">
            {/* KPI Row */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Total Projects", value: "3" },
                { label: "Active Projects", value: "2" },
                { label: "Completed Tasks", value: "18" },
                { label: "Pending Tasks", value: "6" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                >
                  <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {stat.label}
                  </p>
                  <p className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>

            {/* Task List */}
            <div className="mt-5 overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center justify-between border-b border-slate-200/80 bg-slate-50/70 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/60">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Recent Tasks
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Filtered by: Active Sprint
                </span>
              </div>
              <div className="divide-y divide-slate-100 bg-white dark:divide-slate-800/80 dark:bg-slate-900">
                {MOCK_TASKS.map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="shrink-0 font-mono text-xs font-medium text-slate-400 dark:text-slate-500">
                        {task.id}
                      </span>
                      <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                        {task.title}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          PRIORITY_STYLES[task.priority]
                        }`}
                      >
                        {task.priority}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                          STATUS_STYLES[task.status]
                        }`}
                      >
                        {task.status}
                      </span>
                      <span className="hidden text-xs text-slate-400 dark:text-slate-500 sm:inline">
                        {task.due}
                      </span>
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                        {task.assignee}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
