import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import { compact } from "../lib/utils";
import { useAuth } from "../lib/auth";
import type {
  CenterAnalytics,
  CenterProfile,
  CenterSummary,
  DiagnosticTest,
  Page,
  Slot,
  TestBooking,
  TestBookingStatus,
  TestCategory,
} from "../types/api";

/* ------------------------------------------------------------------ */
/* Browse (any authenticated)                                          */
/* ------------------------------------------------------------------ */

export interface CenterListParams {
  search?: string;
  city?: string;
  page?: number;
  size?: number;
}

/** GET /api/centers — approved centers. */
export function useCenters(params: CenterListParams = {}) {
  return useQuery({
    queryKey: ["centers", "list", params],
    queryFn: async () =>
      (await api.get<Page<CenterSummary>>("/centers", { params: compact(params) })).data,
  });
}

/** GET /api/centers/{id} */
export function useCenter(id: string | undefined) {
  return useQuery({
    queryKey: ["centers", "detail", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<CenterSummary>(`/centers/${id}`)).data,
  });
}

export interface CenterTestListParams {
  category?: string;
  search?: string;
}

/** GET /api/centers/{id}/tests — active tests. */
export function useCenterTests(id: string | undefined, params: CenterTestListParams = {}) {
  return useQuery({
    queryKey: ["centers", "tests", id, params],
    enabled: Boolean(id),
    queryFn: async () =>
      (await api.get<DiagnosticTest[]>(`/centers/${id}/tests`, { params: compact(params) })).data,
  });
}

/**
 * GET /api/centers/{id}/slots — collection slots patients can book.
 * Tolerates an unimplemented endpoint (404) by returning an empty list.
 */
export function useCenterSlots(id: string | undefined) {
  return useQuery({
    queryKey: ["centers", "slots", id],
    enabled: Boolean(id),
    queryFn: async (): Promise<Slot[]> => {
      try {
        const res = await api.get<Slot[]>(`/centers/${id}/slots`);
        return res.data;
      } catch (error) {
        if (error && typeof error === "object" && "status" in error && (error as { status: number }).status === 404) {
          return [];
        }
        throw error;
      }
    },
  });
}

/* ------------------------------------------------------------------ */
/* Test bookings (patient)                                             */
/* ------------------------------------------------------------------ */

export interface TestBookingListParams {
  status?: TestBookingStatus | "";
  page?: number;
  size?: number;
}

/** GET /api/test-bookings — role-scoped. */
export function useTestBookings(params: TestBookingListParams = {}) {
  return useQuery({
    queryKey: ["test-bookings", params],
    queryFn: async () =>
      (await api.get<Page<TestBooking>>("/test-bookings", { params: compact(params) })).data,
  });
}

/** POST /api/test-bookings — {testId, slotId, notes?}. */
export function useCreateTestBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { testId: string; slotId: string; notes?: string }) =>
      (await api.post<TestBooking>("/test-bookings", payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["test-bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
      toast.success("Test booked");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** PATCH /api/test-bookings/{id}/cancel */
export function useCancelTestBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.patch<TestBooking>(`/test-bookings/${id}/cancel`)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["test-bookings"] });
      toast.success("Booking cancelled");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/* ------------------------------------------------------------------ */
/* Center management (CENTER role)                                     */
/* ------------------------------------------------------------------ */

/** GET /api/centers/me */
export function useCenterProfile() {
  return useQuery({
    queryKey: ["center-profile"],
    queryFn: async () => (await api.get<CenterProfile>("/centers/me")).data,
  });
}

/** PUT /api/centers/me */
export function useUpdateCenterProfile() {
  const queryClient = useQueryClient();
  const { refreshMe } = useAuth();
  return useMutation({
    mutationFn: async (payload: Partial<CenterProfile>) =>
      (await api.put<CenterProfile>("/centers/me", payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["center-profile"] });
      await refreshMe();
      toast.success("Profile updated");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** GET /api/centers/me/categories */
export function useCategories() {
  return useQuery({
    queryKey: ["center-categories"],
    queryFn: async () => (await api.get<TestCategory[]>("/centers/me/categories")).data,
  });
}

/** POST /api/centers/me/categories */
export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { name: string; description?: string }) =>
      (await api.post<TestCategory>("/centers/me/categories", payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["center-categories"] });
      toast.success("Category created");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** DELETE /api/centers/me/categories/{id} — 409 when tests exist. */
export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/centers/me/categories/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["center-categories"] });
      await queryClient.invalidateQueries({ queryKey: ["center-tests"] });
      toast.success("Category deleted");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

export interface TestListParams {
  categoryId?: string;
  search?: string;
  page?: number;
  size?: number;
}

/** GET /api/centers/me/tests */
export function useMyTests(params: TestListParams = {}) {
  return useQuery({
    queryKey: ["center-tests", params],
    queryFn: async () =>
      (await api.get<Page<DiagnosticTest>>("/centers/me/tests", { params: compact(params) })).data,
  });
}

export interface TestPayload {
  categoryId: string;
  name: string;
  code: string;
  price: number;
  durationMinutes?: number;
  preparationInstructions?: string;
  active: boolean;
}

/** POST /api/centers/me/tests */
export function useCreateTest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: TestPayload) =>
      (await api.post<DiagnosticTest>("/centers/me/tests", payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["center-tests"] });
      toast.success("Test created");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** PUT /api/centers/me/tests/{id} */
export function useUpdateTest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: TestPayload }) =>
      (await api.put<DiagnosticTest>(`/centers/me/tests/${id}`, payload)).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["center-tests"] });
      toast.success("Test updated");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** DELETE /api/centers/me/tests/{id} */
export function useDeleteTest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/centers/me/tests/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["center-tests"] });
      toast.success("Test deleted");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** GET /api/centers/me/slots */
export function useCenterMySlots(params: { date?: string; status?: string } = {}) {
  return useQuery({
    queryKey: ["center-slots", params],
    queryFn: async () =>
      (await api.get<Slot[]>("/centers/me/slots", { params: compact(params) })).data,
  });
}

/** POST /api/centers/me/slots — slotMinutes fixed at 60 per the API contract. */
export function useCreateCenterSlot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { date: string; startTime: string; endTime: string }) =>
      (await api.post<Slot[]>("/centers/me/slots", { ...payload, slotMinutes: 60 })).data,
    onSuccess: (slots) => {
      void queryClient.invalidateQueries({ queryKey: ["center-slots"] });
      toast.success(`${slots.length} slot${slots.length === 1 ? "" : "s"} created`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** DELETE /api/centers/me/slots/{id} — only AVAILABLE. */
export function useDeleteCenterSlot() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/centers/me/slots/${id}`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["center-slots"] });
      toast.success("Slot removed");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/* ------------------------------------------------------------------ */
/* Bookings & analytics (CENTER role)                                  */
/* ------------------------------------------------------------------ */

export interface BookingListParams {
  status?: TestBookingStatus | "";
  page?: number;
  size?: number;
}

/** GET /api/centers/me/bookings */
export function useBookings(params: BookingListParams = {}) {
  return useQuery({
    queryKey: ["center-bookings", params],
    queryFn: async () =>
      (await api.get<Page<TestBooking>>("/centers/me/bookings", { params: compact(params) })).data,
  });
}

export type BookingStatusAction = Exclude<TestBookingStatus, "BOOKED">;

/** PATCH /api/centers/me/bookings/{id}/status */
export function useUpdateBookingStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status, note }: { id: string; status: BookingStatusAction; note?: string }) =>
      (await api.patch<TestBooking>(`/centers/me/bookings/${id}/status`, { status, note })).data,
    onSuccess: async (booking) => {
      await queryClient.invalidateQueries({ queryKey: ["center-bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["center-analytics"] });
      await queryClient.invalidateQueries({ queryKey: ["test-bookings"] });
      toast.success(`Booking marked ${booking.status.toLowerCase().replace("_", " ")}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** POST /api/centers/me/bookings/{id}/report — multipart `file`. */
export function useUploadReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const form = new FormData();
      form.append("file", file);
      return (await api.post<TestBooking>(`/centers/me/bookings/${id}/report`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      })).data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["center-bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["center-analytics"] });
      toast.success("Report uploaded and patient notified");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** GET /api/centers/me/analytics */
export function useCenterAnalytics() {
  return useQuery({
    queryKey: ["center-analytics"],
    queryFn: async () => (await api.get<CenterAnalytics>("/centers/me/analytics")).data,
  });
}
