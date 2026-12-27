import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import type { CountResponse, Notification, Page } from "../types/api";

export interface NotificationListParams {
  page?: number;
  size?: number;
  unreadOnly?: boolean;
}

/** GET /api/notifications — newest first. */
export function useNotifications(params: NotificationListParams = {}) {
  return useQuery({
    queryKey: ["notifications", params],
    queryFn: async () =>
      (await api.get<Page<Notification>>("/notifications", { params })).data,
  });
}

/** GET /api/notifications/unread-count */
export function useUnreadCount() {
  return useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: async () => (await api.get<CountResponse>("/notifications/unread-count")).data,
  });
}

function invalidateNotifications(queryClient: ReturnType<typeof useQueryClient>): void {
  void queryClient.invalidateQueries({ queryKey: ["notifications"] });
  void queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
}

/** POST /api/notifications/{id}/read */
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.post(`/notifications/${id}/read`);
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: ["notifications"] });
      queryClient.setQueriesData<Page<Notification>>({ queryKey: ["notifications"] }, (old) =>
        old
          ? { ...old, content: old.content.map((n) => (n.id === id ? { ...n, read: true } : n)) }
          : old,
      );
      queryClient.setQueryData<CountResponse>(["notifications", "unread-count"], (old) =>
        old ? { count: Math.max(old.count - 1, 0) } : old,
      );
    },
    onError: (error) => {
      toast.error(errorMessage(error));
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
      void queryClient.invalidateQueries({ queryKey: ["notifications", "unread-count"] });
    },
    onSettled: () => invalidateNotifications(queryClient),
  });
}

/** POST /api/notifications/read-all */
export function useMarkAllRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.post("/notifications/read-all");
    },
    onSuccess: () => {
      invalidateNotifications(queryClient);
      toast.success("All notifications marked as read");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
