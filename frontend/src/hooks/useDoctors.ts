import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import { compact } from "../lib/utils";
import { useAuth } from "../lib/auth";
import type {
  DoctorDashboard,
  DoctorDetail,
  DoctorProfile,
  DoctorSummary,
  Page,
  Slot,
} from "../types/api";

export interface DoctorListParams {
  search?: string;
  specialization?: string;
  city?: string;
  page?: number;
  size?: number;
}

/** GET /api/doctors — verified doctors only. */
export function useDoctorList(params: DoctorListParams) {
  return useQuery({
    queryKey: ["doctors", "list", params],
    queryFn: async () =>
      (await api.get<Page<DoctorSummary>>("/doctors", { params: compact(params) })).data,
  });
}

/** GET /api/doctors/{id} — detail + nextAvailableSlots. */
export function useDoctor(id: string | undefined) {
  return useQuery({
    queryKey: ["doctors", "detail", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<DoctorDetail>(`/doctors/${id}`)).data,
  });
}

/** GET /api/doctors/{id}/slots — filter by ISO date range. */
export function useDoctorSlots(id: string | undefined, from?: string, to?: string) {
  return useQuery({
    queryKey: ["doctors", "slots", id, from, to],
    enabled: Boolean(id),
    queryFn: async () =>
      (await api.get<Slot[]>(`/doctors/${id}/slots`, { params: compact({ from, to }) })).data,
  });
}

/** GET /api/doctors/specializations */
export function useSpecializations() {
  return useQuery({
    queryKey: ["doctors", "specializations"],
    staleTime: 30 * 60_000,
    queryFn: async () => (await api.get<string[]>("/doctors/specializations")).data,
  });
}

/** GET /api/doctors/me/dashboard */
export function useDoctorDashboard() {
  return useQuery({
    queryKey: ["doctor-dashboard"],
    queryFn: async () => (await api.get<DoctorDashboard>("/doctors/me/dashboard")).data,
  });
}

/** GET /api/doctors/me */
export function useDoctorProfile() {
  return useQuery({
    queryKey: ["doctor-profile"],
    queryFn: async () => (await api.get<DoctorProfile>("/doctors/me")).data,
  });
}

/** PUT /api/doctors/me */
export function useUpdateDoctorProfile() {
  const queryClient = useQueryClient();
  const { refreshMe } = useAuth();
  return useMutation({
    mutationFn: async (payload: Partial<DoctorProfile>) =>
      (await api.put<DoctorProfile>("/doctors/me", payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["doctor-profile"] });
      await refreshMe();
      toast.success("Profile updated");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export interface SlotListParams {
  date?: string;
  status?: string;
}

/** GET /api/doctors/me/slots */
export function useMySlots(params: SlotListParams = {}) {
  return useQuery({
    queryKey: ["doctor-slots", params],
    queryFn: async () => (await api.get<Slot[]>("/doctors/me/slots", { params: compact(params) })).data,
  });
}

export interface CreateSlotPayload {
  date: string;
  startTime: string;
  endTime: string;
  slotMinutes: number;
}

/** POST /api/doctors/me/slots */
export function useCreateSlot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateSlotPayload) =>
      (await api.post<Slot[]>("/doctors/me/slots", payload)).data,
    onSuccess: (slots) => {
      void queryClient.invalidateQueries({ queryKey: ["doctor-slots"] });
      toast.success(`${slots.length} slot${slots.length === 1 ? "" : "s"} created`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** DELETE /api/doctors/me/slots/{id} — only AVAILABLE slots. */
export function useDeleteSlot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/doctors/me/slots/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["doctor-slots"] });
      toast.success("Slot removed");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
