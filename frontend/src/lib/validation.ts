const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function validateDueDate(
  value: string,
  { allowPast = false }: { allowPast?: boolean } = {}
): string | null {
  if (!value) {
    return null;
  }
  if (!DATE_REGEX.test(value)) {
    return "Please enter a valid date (YYYY-MM-DD).";
  }

  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return "Please enter a valid calendar date.";
  }

  if (!allowPast) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (parsed < today) {
      return "Due date cannot be in the past.";
    }
  }

  return null;
}

export function inputClassName(hasError: boolean): string {
  const base =
    "mt-1.5 w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500";
  if (hasError) {
    return `${base} border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-500/60`;
  }
  return `${base} border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20 dark:border-slate-700`;
}
