import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import {
  useMarkAllRead,
  useMarkRead,
  useNotifications,
} from "../../hooks/useNotifications";
import { PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/button";
import { EmptyState } from "../../components/ui/empty-state";
import { ErrorState } from "../../components/ui/error-state";
import { ListSkeleton } from "../../components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../components/ui/tabs";
import { formatRelative } from "../../lib/format";
import { cn } from "../../lib/utils";

const TYPE_ICONS: Record<string, string> = {
  APPOINTMENT_BOOKED: "📅",
  APPOINTMENT_CANCELLED: "❌",
  APPOINTMENT_REMINDER: "⏰",
  APPOINTMENT_CONFIRMED: "✅",
  TEST_BOOKED: "🧪",
  REPORT_READY: "📄",
  ACCESS_REQUESTED: "🔐",
  ACCESS_GRANTED: "🔓",
  ACCESS_DENIED: "🚫",
  PRESCRIPTION_CREATED: "💊",
  FOLLOW_UP_DUE: "🔔",
  ACCOUNT_VERIFIED: "✔️",
  SYSTEM: "⚙️",
};

export function NotificationsPage() {
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(0);
  const navigate = useNavigate();

  const notifications = useNotifications({
    page,
    size: 20,
    unreadOnly: tab === "unread" ? true : undefined,
  });
  const markRead = useMarkRead();
  const markAllRead = useMarkAllRead();

  const content = notifications.data?.content ?? [];
  const unreadCount = content.filter((n) => !n.read).length;

  function openNotification(notification: (typeof content)[number]): void {
    if (!notification.read) markRead.mutate(notification.id);
    if (notification.link) navigate(notification.link);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Appointments, results, access requests and system alerts."
        actions={
          <Button
            variant="outline"
            size="sm"
            loading={markAllRead.isPending}
            disabled={unreadCount === 0}
            onClick={() => markAllRead.mutate()}
          >
            <CheckCheck /> Mark all read
          </Button>
        }
      />

      <Tabs
        value={tab}
        onValueChange={(value) => {
          setTab(value as "all" | "unread");
          setPage(0);
        }}
      >
        <TabsList>
          <TabsTrigger value="all">All</TabsTrigger>
          <TabsTrigger value="unread">Unread{unreadCount > 0 ? ` (${unreadCount})` : ""}</TabsTrigger>
        </TabsList>

        <TabsContent value={tab} className="space-y-3">
          {notifications.isLoading && <ListSkeleton count={6} />}
          {notifications.error && (
            <ErrorState
              message={
                notifications.error instanceof Error
                  ? notifications.error.message
                  : "Could not load notifications."
              }
              onRetry={() => void notifications.refetch()}
            />
          )}
          {!notifications.isLoading && !notifications.error && content.length === 0 && (
            <EmptyState
              icon={Bell}
              title={tab === "unread" ? "No unread notifications" : "No notifications yet"}
              description={
                tab === "unread"
                  ? "You're all caught up."
                  : "Alerts about appointments, results and access requests will appear here."
              }
            />
          )}

          {content.map((notification) => (
            <button
              key={notification.id}
              type="button"
              onClick={() => openNotification(notification)}
              className={cn(
                "flex w-full items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 text-left transition-colors hover:bg-muted",
                !notification.read && "border-l-4 border-l-brand-500 bg-brand-50/40 dark:bg-brand-950/20",
              )}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-lg">
                {TYPE_ICONS[notification.type] ?? "🔔"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <p className={cn("truncate text-sm", notification.read ? "font-medium" : "font-semibold")}>
                    {notification.title}
                  </p>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatRelative(notification.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 text-sm text-muted-foreground">{notification.message}</p>
              </div>
              {!notification.read && (
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />
              )}
            </button>
          ))}

          {notifications.data && notifications.data.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 0}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </Button>
              <span className="text-xs text-muted-foreground">
                Page {page + 1} of {notifications.data.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={notifications.data.last}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
