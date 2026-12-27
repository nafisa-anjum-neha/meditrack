import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import { useAppointments } from "./useAppointments";
import { useAccessRequests } from "./usePermissions";
import type {
  DoctorNote,
  Page,
  PatientDashboard,
  PatientProfile,
  TimelineEvent,
} from "../types/api";

/** GET /api/patients/me/dashboard */
export function usePatientDashboard() {
  return useQuery({
    queryKey: ["patient-dashboard"],
    queryFn: async () => (await api.get<PatientDashboard>("/patients/me/dashboard")).data,
  });
}

/** GET /api/patients/me */
export function usePatientProfile() {
  return useQuery({
    queryKey: ["patient-profile"],
    queryFn: async () => (await api.get<PatientProfile>("/patients/me")).data,
  });
}

/** PUT /api/patients/me */
export function useUpdatePatientProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<PatientProfile>) =>
      (await api.put<PatientProfile>("/patients/me", payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["patient-profile"] });
      toast.success("Profile updated");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** GET /api/patients/{id} — self / doctor-with-access / admin. */
export function usePatient(id: string | undefined) {
  return useQuery({
    queryKey: ["patient", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<PatientProfile>(`/patients/${id}`)).data,
  });
}

/** GET /api/patients/{id}/notes */
export function usePatientNotes(id: string | undefined) {
  return useQuery({
    queryKey: ["patient-notes", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<Page<DoctorNote>>(`/patients/${id}/notes`)).data,
  });
}

/** POST /api/patients/{id}/notes — doctor creates a note, notifies the patient. */
export function useCreateNote(id: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { note: string; followUpDate?: string }) =>
      (await api.post<DoctorNote>(`/patients/${id}/notes`, payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["patient-notes", id] });
      await queryClient.invalidateQueries({ queryKey: ["patient-timeline", id] });
      toast.success("Note saved");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** GET /api/patients/{id}/timeline — merged activity events. */
export function usePatientTimeline(id: string | undefined) {
  return useQuery({
    queryKey: ["patient-timeline", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<Page<TimelineEvent>>(`/patients/${id}/timeline`)).data,
  });
}

export interface DoctorPatient {
  id: string;
  name: string;
  /** How the doctor knows this patient. */
  via: ("appointment" | "access")[];
  lastVisit?: string;
  appointmentCount: number;
}

/**
 * Doctor's patient list. The API contract has no dedicated endpoint, so the
 * list is derived from the doctor's appointments plus sent access requests
 * (both are role-scoped to the doctor).
 */
export function useDoctorPatients() {
  const appointments = useAppointments({ size: 100 });
  const requests = useAccessRequests({ size: 100 });

  const patients = useMemo<DoctorPatient[]>(() => {
    const map = new Map<string, DoctorPatient>();
    for (const appt of appointments.data?.content ?? []) {
      if (!appt.patientId) continue;
      const existing = map.get(appt.patientId);
      if (existing) {
        existing.appointmentCount += 1;
        if (appt.createdAt > (existing.lastVisit ?? "")) existing.lastVisit = appt.createdAt;
        continue;
      }
      map.set(appt.patientId, {
        id: appt.patientId,
        name: appt.patientName || "Unknown patient",
        via: ["appointment"],
        lastVisit: appt.createdAt,
        appointmentCount: 1,
      });
    }
    for (const request of requests.data?.content ?? []) {
      if (!request.patientId) continue;
      const existing = map.get(request.patientId);
      if (existing) {
        if (!existing.via.includes("access")) existing.via.push("access");
        continue;
      }
      map.set(request.patientId, {
        id: request.patientId,
        name: request.patientName || "Unknown patient",
        via: ["access"],
        appointmentCount: 0,
      });
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [appointments.data, requests.data]);

  return {
    patients,
    loading: appointments.isLoading || requests.isLoading,
    error: appointments.error ?? requests.error,
    refetch: () => Promise.all([appointments.refetch(), requests.refetch()]),
  };
}
