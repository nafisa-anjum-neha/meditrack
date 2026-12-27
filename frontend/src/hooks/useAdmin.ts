import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import { compact } from "../lib/utils";
import type {
  AccountStatus,
  AdminOverview,
  AdminUser,
  AuditLog,
  BookingsSeriesPoint,
  Page,
  Role,
  SystemSettings,
  VerificationItem,
  VerificationStatus,
} from "../types/api";

export interface UserListParams {
  role?: Role | "";
  status?: AccountStatus | "";
  search?: string;
  page?: number;
  size?: number;
}

/** GET /api/admin/users */
export function useAdminUsers(params: UserListParams = {}) {
  return useQuery({
    queryKey: ["admin-users", params],
    queryFn: async () =>
      (await api.get<Page<AdminUser>>("/admin/users", { params: compact(params) })).data,
  });
}

/** PATCH /api/admin/users/{id}/status — suspend revokes refresh tokens. */
export function useSetUserStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: AccountStatus }) =>
      (await api.patch<AdminUser>(`/admin/users/${id}/status`, { status })).data,
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      toast.success(
        user.status === "ACTIVE" ? `${user.fullName} activated` : `${user.fullName} suspended`,
      );
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export interface VerificationListParams {
  role?: "DOCTOR" | "CENTER" | "";
  status?: VerificationStatus | "";
  page?: number;
  size?: number;
}

/** GET /api/admin/verifications — returns a plain list (not paginated). */
export function useVerifications(params: VerificationListParams = {}) {
  return useQuery({
    queryKey: ["verifications", params],
    queryFn: async () =>
      (await api.get<VerificationItem[]>("/admin/verifications", { params: compact(params) })).data,
  });
}

/** PATCH /api/admin/verifications/{userId} — approve or reject with a reason. */
export function useDecideVerification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      status,
      reason,
    }: {
      userId: string;
      status: Extract<VerificationStatus, "APPROVED" | "REJECTED">;
      reason?: string;
    }) =>
      (await api.patch<VerificationItem>(`/admin/verifications/${userId}`, { status, reason })).data,
    onSuccess: async (item) => {
      await queryClient.invalidateQueries({ queryKey: ["verifications"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-overview"] });
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success(
        item.verificationStatus === "APPROVED"
          ? `${item.fullName} approved`
          : `${item.fullName} rejected`,
      );
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export interface AuditLogParams {
  action?: string;
  entityType?: string;
  userId?: string;
  page?: number;
  size?: number;
}

/** GET /api/admin/audit-logs */
export function useAuditLogs(params: AuditLogParams = {}) {
  return useQuery({
    queryKey: ["audit-logs", params],
    queryFn: async () =>
      (await api.get<Page<AuditLog>>("/admin/audit-logs", { params: compact(params) })).data,
  });
}

/** GET /api/admin/analytics/overview */
export function useAdminOverview() {
  return useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => (await api.get<AdminOverview>("/admin/analytics/overview")).data,
  });
}

/** GET /api/admin/analytics/bookings?days=30 */
export function useBookingsSeries(days = 30) {
  return useQuery({
    queryKey: ["admin-bookings-series", days],
    queryFn: async () =>
      (await api.get<BookingsSeriesPoint[]>("/admin/analytics/bookings", { params: { days } })).data,
  });
}

/** GET /api/admin/settings */
export function useSystemSettings() {
  return useQuery({
    queryKey: ["admin-settings"],
    queryFn: async () => (await api.get<SystemSettings>("/admin/settings")).data,
  });
}

/** PUT /api/admin/settings */
export function useUpdateSystemSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SystemSettings) =>
      (await api.put<SystemSettings>("/admin/settings", payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-settings"] });
      toast.success("Settings saved");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
