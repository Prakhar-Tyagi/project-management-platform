export function parseUtcDate(isoDate: string): Date {
  const trimmed = isoDate.trim();
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  return new Date(hasTimezone ? trimmed : `${trimmed}Z`);
}

const IST_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function formatIstDateTime(isoDate: string): string {
  const date = parseUtcDate(isoDate);
  if (Number.isNaN(date.getTime())) {
    return isoDate;
  }
  return `${IST_FORMATTER.format(date)} IST`;
}

export function formatRelativeTime(isoDate: string): string {
  const date = parseUtcDate(isoDate);
  const diffSeconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (Number.isNaN(diffSeconds)) {
    return isoDate;
  }
  if (diffSeconds < 60) {
    return "Just now";
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  return formatIstDateTime(isoDate);
}
