import { queryClient } from "./queryClient";
import { tokenStore } from "./api";
import { toast } from "sonner";
import type { CountResponse, Notification } from "../types/api";

/* ------------------------------------------------------------------ */
/* Server-Sent Events — live notification stream                        */
/* ------------------------------------------------------------------ */

const RETRY_BASE_MS = 2_000;
const RETRY_MAX_MS = 30_000;

let source: EventSource | null = null;
let retryDelay = RETRY_BASE_MS;
let retryTimer: number | null = null;
let closedByUs = false;

type NotifyHandler = (notification: Notification) => void;

function handleNotification(notification: Notification): void {
  queryClient.setQueryData<CountResponse>(["notifications", "unread-count"], (prev) => ({
    count: (prev?.count ?? 0) + 1,
  }));
  void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  void queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
  toast(notification.title, { description: notification.message });
}

function scheduleReconnect(connect: (onNotify: NotifyHandler) => void, onNotify: NotifyHandler): void {
  if (closedByUs) return;
  if (retryTimer !== null) window.clearTimeout(retryTimer);
  retryTimer = window.setTimeout(() => {
    retryTimer = null;
    connect(onNotify);
  }, retryDelay);
  retryDelay = Math.min(retryDelay * 2, RETRY_MAX_MS);
}

/**
 * Connect to GET /api/notifications/stream?token=<accessToken>.
 * Reconnects automatically with exponential backoff.
 */
export function connectNotifications(onNotify: NotifyHandler = handleNotification): () => void {
  const token = tokenStore.get();
  if (!token || typeof EventSource === "undefined") return () => undefined;

  closedByUs = false;
  retryDelay = RETRY_BASE_MS;
  if (source) source.close();

  const connect = (notify: NotifyHandler): void => {
    if (closedByUs) return;
    const es = new EventSource(`/api/notifications/stream?token=${encodeURIComponent(token)}`);
    source = es;

    es.addEventListener("notification", (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent<string>).data) as Notification;
        if (payload && payload.id) notify(payload);
      } catch {
        /* malformed frame — ignore */
      }
    });

    es.onopen = () => {
      retryDelay = RETRY_BASE_MS;
    };

    es.onerror = () => {
      es.close();
      if (source === es) source = null;
      scheduleReconnect(connect, notify);
    };
  };

  connect(onNotify);

  return () => {
    closedByUs = true;
    if (retryTimer !== null) {
      window.clearTimeout(retryTimer);
      retryTimer = null;
    }
    if (source) {
      source.close();
      source = null;
    }
  };
}
