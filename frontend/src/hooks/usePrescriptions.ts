import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import { compact } from "../lib/utils";
import type { CreatePrescriptionPayload, Page, Prescription } from "../types/api";

export interface PrescriptionListParams {
  patientId?: string;
  page?: number;
  size?: number;
}

/** GET /api/prescriptions — role-scoped (patient own / doctor authored / admin all). */
export function usePrescriptions(params: PrescriptionListParams = {}) {
  return useQuery({
    queryKey: ["prescriptions", params],
    queryFn: async () =>
      (await api.get<Page<Prescription>>("/prescriptions", { params: compact(params) })).data,
  });
}

/** GET /api/prescriptions/patient/{patientId} — doctor with access / admin. */
export function usePatientPrescriptions(patientId: string | undefined) {
  return useQuery({
    queryKey: ["prescriptions", "patient", patientId],
    enabled: Boolean(patientId),
    queryFn: async () =>
      (await api.get<Page<Prescription>>(`/prescriptions/patient/${patientId}`)).data,
  });
}

/** GET /api/prescriptions/{id} */
export function usePrescription(id: string | null) {
  return useQuery({
    queryKey: ["prescriptions", "detail", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<Prescription>(`/prescriptions/${id}`)).data,
  });
}

/** POST /api/prescriptions — doctor writes a prescription. */
export function useCreatePrescription() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreatePrescriptionPayload) =>
      (await api.post<Prescription>("/prescriptions", payload)).data,
    onSuccess: async (prescription) => {
      await queryClient.invalidateQueries({ queryKey: ["prescriptions"] });
      await queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["doctor-dashboard"] });
      toast.success(`Prescription created for ${prescription.patientName}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/**
 * GET /api/prescriptions/{id}/pdf — fetches the PDF as a blob (auth header
 * required, so window.open cannot be used directly) and opens it in a new tab.
 */
export function useDownloadPrescriptionPdf() {
  return useMutation({
    mutationFn: async (id: string) => {
      const response = await api.get<Blob>(`/prescriptions/${id}/pdf`, {
        responseType: "blob",
      });
      return response.data;
    },
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
