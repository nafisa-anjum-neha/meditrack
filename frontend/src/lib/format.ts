import type { Slot } from "../types/api";
import { BD_CURRENCY, BD_LOCALE, BD_TIME_ZONE } from "./bd";

/* ---------------- date & time (Bangladesh: en-BD, Asia/Dhaka) ---------------- */

export function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(BD_LOCALE, {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: BD_TIME_ZONE,
  });
}

export function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString(BD_LOCALE, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: BD_TIME_ZONE,
  });
}

export function formatTime(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleTimeString(BD_LOCALE, { hour: "numeric", minute: "2-digit", timeZone: BD_TIME_ZONE });
}

export function formatDateTimeRange(start?: string | null, end?: string | null): string {
  if (!start) return "—";
  const s = new Date(start);
  const e = end ? new Date(end) : null;
  if (Number.isNaN(s.getTime())) return `${start}${end ? ` – ${end}` : ""}`;
  const sameDay = e && !Number.isNaN(e.getTime()) && s.toDateString() === e.toDateString();
  if (sameDay && e) {
    return `${formatDate(start)}, ${formatTime(start)} – ${formatTime(end)}`;
  }
  return `${formatDateTime(start)}${end ? ` – ${formatDateTime(end)}` : ""}`;
}

export function formatRelative(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  const diff = Date.now() - d.getTime();
  const abs = Math.abs(diff);
  const minutes = Math.round(abs / 60_000);
  const rtf = new Intl.RelativeTimeFormat(BD_LOCALE, { numeric: "auto" });
  if (minutes < 1) return rtf.format(diff > 0 ? -0 : 0, "minute");
  if (minutes < 60) return rtf.format(diff > 0 ? -minutes : minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(diff > 0 ? -hours : hours, "hour");
  const days = Math.round(hours / 24);
  if (days < 30) return rtf.format(diff > 0 ? -days : days, "day");
  const months = Math.round(days / 30);
  if (months < 12) return rtf.format(diff > 0 ? -months : months, "month");
  return rtf.format(diff > 0 ? -Math.round(months / 12) : Math.round(months / 12), "year");
}

export function todayIsoDate(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function addDaysIsoDate(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/* ---------------- currency ---------------- */

const currencyFormatter = new Intl.NumberFormat(BD_LOCALE, {
  style: "currency",
  currency: BD_CURRENCY,
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function formatCurrency(value?: number | null): string {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  return currencyFormatter.format(value);
}

/* ---------------- bytes ---------------- */

export function formatBytes(bytes?: number | null): string {
  if (bytes === undefined || bytes === null || Number.isNaN(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[i]}`;
}

/* ---------------- slots ---------------- */

/** Resolve a slot's start moment across the API's possible shapes. */
export function slotStart(slot: Slot): string | null {
  if (slot.start) return slot.start;
  if (slot.date && slot.startTime) {
    const t = slot.startTime.length === 5 ? `${slot.startTime}:00` : slot.startTime;
    return `${slot.date}T${t}`;
  }
  if (slot.startTime && slot.startTime.includes("T")) return slot.startTime;
  return null;
}

export function slotLabel(slot: Slot): string {
  const start = slotStart(slot);
  if (!start) return slot.startTime ?? "Slot";
  const d = new Date(start);
  if (Number.isNaN(d.getTime())) return start;
  return `${formatDate(start)} · ${formatTime(start)}`;
}

/** Group slots by local date key (YYYY-MM-DD). */
export function groupSlotsByDay(slots: Slot[]): { day: string; slots: Slot[] }[] {
  const map = new Map<string, Slot[]>();
  for (const slot of slots) {
    const start = slotStart(slot);
    const key = start ? start.slice(0, 10) : (slot.date ?? "Other");
    const list = map.get(key);
    if (list) list.push(slot);
    else map.set(key, [slot]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, list]) => ({ day, slots: list }));
}
