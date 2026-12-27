import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import { compact } from "../lib/utils";
import type {
  AccessDecisionPayload,
  AccessRequest,
  AccessRequestStatus,
  Page,
  Permission,
} from "../types/api";

export interface AccessRequestListParams {
  status?: AccessRequestStatus | "";
  page?: number;
  size?: number;
}

/** GET /api/access-requests — role-scoped: doctor → sent, patient → received, admin → all. */
export function useAccessRequests(params: AccessRequestListParams = {}) {
  return useQuery({
    queryKey: ["access-requests", params],
    queryFn: async () =>
      (await api.get<Page<AccessRequest>>("/access-requests", { params: compact(params) })).data,
  });
}

/** POST /api/access-requests — doctor requests access to a patient's records. */
export function useRequestAccess() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { patientId: string; recordId?: string; reason: string }) =>
      (await api.post<AccessRequest>("/access-requests", payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["access-requests"] });
      toast.success("Access request sent");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** PATCH /api/access-requests/{id} — patient approves (with scope/expiry) or rejects. */
export function useDecideAccessRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: AccessDecisionPayload }) =>
      (await api.patch<AccessRequest>(`/access-requests/${id}`, payload)).data,
    onSuccess: async (request) => {
      await queryClient.invalidateQueries({ queryKey: ["access-requests"] });
      await queryClient.invalidateQueries({ queryKey: ["permissions"] });
      await queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
      toast.success(
        request.status === "APPROVED" ? "Access granted" : "Request rejected",
      );
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** GET /api/permissions — patient's granted permissions. */
export function usePermissions() {
  return useQuery({
    queryKey: ["permissions"],
    queryFn: async () => (await api.get<Permission[]>("/permissions")).data,
  });
}

/** DELETE /api/permissions/{id} — revoke, notifies the doctor. */
export function useRevokePermission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/permissions/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["permissions"] });
      toast.success("Access revoked");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
