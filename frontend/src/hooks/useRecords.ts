import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api, { errorMessage } from "../lib/api";
import { compact } from "../lib/utils";
import type {
  DownloadUrl,
  MedicalRecord,
  Page,
  RecordCategory,
  RecordVersion,
} from "../types/api";

export interface RecordListParams {
  search?: string;
  category?: RecordCategory | "";
  page?: number;
  size?: number;
}

/** GET /api/records — patient (own) / admin (all). */
export function useRecords(params: RecordListParams = {}) {
  return useQuery({
    queryKey: ["records", params],
    queryFn: async () =>
      (await api.get<Page<MedicalRecord>>("/records", { params: compact(params) })).data,
  });
}

/** GET /api/records/shared-with-me — doctor: records of patients who granted access. */
export function useSharedRecords() {
  return useQuery({
    queryKey: ["records", "shared-with-me"],
    queryFn: async () => (await api.get<Page<MedicalRecord>>("/records/shared-with-me")).data,
  });
}

/** GET /api/records/{id} */
export function useRecord(id: string | null) {
  return useQuery({
    queryKey: ["records", "detail", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<MedicalRecord>(`/records/${id}`)).data,
  });
}

/** GET /api/records/{id}/versions */
export function useRecordVersions(id: string | null) {
  return useQuery({
    queryKey: ["records", "versions", id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get<RecordVersion[]>(`/records/${id}/versions`)).data,
  });
}

export interface UploadRecordPayload {
  file: File;
  title: string;
  category: RecordCategory;
  description?: string;
  dateOccurred?: string;
}

/** POST /api/records — multipart upload. */
export function useUploadRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, title, category, description, dateOccurred }: UploadRecordPayload) => {
      const form = new FormData();
      form.append("file", file);
      form.append("title", title);
      form.append("category", category);
      if (description) form.append("description", description);
      if (dateOccurred) form.append("dateOccurred", dateOccurred);
      return (await api.post<MedicalRecord>("/records", form, {
        headers: { "Content-Type": "multipart/form-data" },
      })).data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["records"] });
      await queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
      toast.success("Record uploaded");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** POST /api/records/{id}/versions — add a new version of an existing record. */
export function useAddRecordVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const form = new FormData();
      form.append("file", file);
      return (await api.post<MedicalRecord>(`/records/${id}/versions`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      })).data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["records"] });
      toast.success("New version uploaded");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** GET /api/records/{id}/download → presigned URL (10 min). */
export function useDownloadRecord() {
  return useMutation({
    mutationFn: async (id: string) =>
      (await api.get<DownloadUrl>(`/records/${id}/download`)).data,
    onSuccess: (data) => {
      window.open(data.url, "_blank", "noopener,noreferrer");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}

/** DELETE /api/records/{id} — soft delete. */
export function useDeleteRecord() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/records/${id}`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["records"] });
      await queryClient.invalidateQueries({ queryKey: ["patient-dashboard"] });
      toast.success("Record deleted");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
}
