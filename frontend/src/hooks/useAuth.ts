import { useMutation } from "@tanstack/react-query";
import api, { toApiError } from "../lib/api";
import type { MessageResponse, RegisterPayload, RegisterResponse } from "../types/api";

/** POST /api/auth/register */
export function useRegister() {
  return useMutation<RegisterResponse, unknown, RegisterPayload>({
    mutationFn: async (payload) => (await api.post<RegisterResponse>("/auth/register", payload)).data,
  });
}

/** POST /api/auth/verify-email */
export function useVerifyEmail() {
  return useMutation<MessageResponse, unknown, { token: string }>({
    mutationFn: async (payload) => (await api.post<MessageResponse>("/auth/verify-email", payload)).data,
  });
}

/** POST /api/auth/resend-verification */
export function useResendVerification() {
  return useMutation<MessageResponse, unknown, { email: string }>({
    mutationFn: async (payload) =>
      (await api.post<MessageResponse>("/auth/resend-verification", payload)).data,
  });
}

/** POST /api/auth/forgot-password */
export function useForgotPassword() {
  return useMutation<MessageResponse, unknown, { email: string }>({
    mutationFn: async (payload) =>
      (await api.post<MessageResponse>("/auth/forgot-password", payload)).data,
  });
}

/** POST /api/auth/reset-password */
export function useResetPassword() {
  return useMutation<MessageResponse, unknown, { token: string; newPassword: string }>({
    mutationFn: async (payload) =>
      (await api.post<MessageResponse>("/auth/reset-password", payload)).data,
    onError: (error) => {
      throw toApiError(error);
    },
  });
}
