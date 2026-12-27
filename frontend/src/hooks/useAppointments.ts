import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import { compact } from "../lib/utils";
import type {
  Appointment,
  AppointmentStatus,
  CreateAppointmentPayload,
  Page,
  StatusPatchPayload,
} from "../types/api";

export interface AppointmentListParams {
  status?: AppointmentStatus | "";
  from?: string;
  to?: string;
  page?: number;
  size?: number;
}

/** GET /api/appointments — role-scoped (patient → own, doctor → own, admin → all). */
export function useAppointments(params: AppointmentListParams = {}) {
  return useQuery({
    queryKey: ["appointments", params],
    queryFn: async () =>
      (await api.get<Page<Appointment>>("/appointments", { params: compact(params) })).data,
  });
}

/** POST /api/appointments — patient books a slot. */
export function useCreateAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateAppointmentPayload) =>
      (await api.post<Appointment>("/appointments", payload)).data,
    onSuccess: async (appointment) => {
      await queryClient.invalidateQueries({ queryKey: ["appointments"] });
      await queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["doctor-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["doctors", "slots"] });
      toast.success(`Appointment booked with ${appointment.doctorName}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** PATCH /api/appointments/{id}/status — COMPLETED | CANCELLED | NO_SHOW. */
export function useAppointmentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: StatusPatchPayload }) =>
      (await api.patch<Appointment>(`/appointments/${id}/status`, payload)).data,
    onSuccess: async (appointment) => {
      await queryClient.invalidateQueries({ queryKey: ["appointments"] });
      await queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["doctor-dashboard"] });
      await queryClient.invalidateQueries({ queryKey: ["doctors", "slots"] });
      toast.success(`Appointment ${appointment.status.toLowerCase().replace("_", " ")}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** PATCH /api/appointments/{id}/reschedule — patient or doctor moves to a new slot. */
export function useRescheduleAppointment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, slotId }: { id: string; slotId: string }) =>
      (await api.patch<Appointment>(`/appointments/${id}/reschedule`, { slotId })).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["appointments"] });
      await queryClient.invalidateQueries({ queryKey: ["doctors", "slots"] });
      toast.success("Appointment rescheduled");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
