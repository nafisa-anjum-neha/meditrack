import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import type { ApiErrorBody, ApiErrorDetail, TokenResponse } from "../types/api";

/* ------------------------------------------------------------------ */
/* Token storage — access token lives in memory, refresh token on disk  */
/* ------------------------------------------------------------------ */

const REFRESH_KEY = "meditrack_refresh_token";
const USER_KEY = "meditrack_user";

let accessToken: string | null = null;

export const tokenStore = {
  get(): string | null {
    return accessToken;
  },
  set(token: string): void {
    accessToken = token;
  },
  clear(): void {
    accessToken = null;
  },
};

export function getRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function setRefreshToken(token: string): void {
  try {
    localStorage.setItem(REFRESH_KEY, token);
  } catch {
    /* storage unavailable */
  }
}

export function clearRefreshToken(): void {
  try {
    localStorage.removeItem(REFRESH_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function getStoredUser<T>(): T | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function setStoredUser(user: unknown): void {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    /* storage unavailable */
  }
}

export function clearStoredUser(): void {
  try {
    localStorage.removeItem(USER_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function storeTokens(response: TokenResponse): void {
  tokenStore.set(response.accessToken);
  setRefreshToken(response.refreshToken);
  setStoredUser(response.user);
}

export function clearTokens(): void {
  tokenStore.clear();
  clearRefreshToken();
  clearStoredUser();
}

/* ------------------------------------------------------------------ */
/* Typed errors                                                         */
/* ------------------------------------------------------------------ */

export class ApiError extends Error {
  readonly status: number;
  readonly details: ApiErrorDetail[];

  constructor(status: number, message: string, details: ApiErrorDetail[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }

  /** Field → message map for binding into react-hook-form. */
  get fieldErrors(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const d of this.details) {
      if (d.field && !map[d.field]) map[d.field] = d.message;
    }
    return map;
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (axios.isAxiosError(error)) {
    const ax = error as AxiosError<ApiErrorBody>;
    const status = ax.response?.status ?? 0;
    const body = ax.response?.data;
    if (body && typeof body.message === "string") {
      return new ApiError(status, body.message, body.details ?? []);
    }
    if (status === 0) {
      return new ApiError(0, "Cannot reach the server. Check your connection and try again.");
    }
    return new ApiError(status, ax.message || "Something went wrong.");
  }
  return new ApiError(0, error instanceof Error ? error.message : "Unexpected error.");
}

/** Extract a human message from any thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}

/* ------------------------------------------------------------------ */
/* Axios instance                                                       */
/* ------------------------------------------------------------------ */

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const AUTH_PATHS = ["/auth/refresh", "/auth/login"];

function isAuthPath(url?: string): boolean {
  if (!url) return false;
  return AUTH_PATHS.some((p) => url.includes(p));
}

export const api: AxiosInstance = axios.create({
  baseURL: "/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) {
    const headers = AxiosHeaders.from(config.headers);
    headers.set("Authorization", `Bearer ${token}`);
    config.headers = headers;
  }
  return config;
});

/* Single-flight refresh — concurrent 401s share one refresh promise. */
let refreshPromise: Promise<string> | null = null;

function performRefresh(): Promise<string> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return Promise.reject(new ApiError(401, "Session expired."));

  if (!refreshPromise) {
    refreshPromise = axios
      .post<TokenResponse>("/api/auth/refresh", { refreshToken })
      .then((res) => {
        storeTokens(res.data);
        return res.data.accessToken;
      })
      .catch((err: unknown) => {
        clearTokens();
        throw toApiError(err);
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function redirectToLogin(): void {
  if (window.location.pathname.startsWith("/login")) return;
  const next = encodeURIComponent(window.location.pathname + window.location.search);
  window.location.assign(`/login?next=${next}`);
}

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) return Promise.reject(toApiError(error));

    const config = error.config as RetriableConfig | undefined;
    const status = error.response?.status;

    if (
      status === 401 &&
      config &&
      !config._retry &&
      !isAuthPath(config.url) &&
      getRefreshToken()
    ) {
      config._retry = true;
      try {
        const token = await performRefresh();
        const headers = AxiosHeaders.from(config.headers);
        headers.set("Authorization", `Bearer ${token}`);
        config.headers = headers;
        return api(config);
      } catch (refreshError) {
        redirectToLogin();
        return Promise.reject(refreshError);
      }
    }

    if (status === 401 && !getRefreshToken()) {
      clearTokens();
      if (!isAuthPath(config?.url)) redirectToLogin();
    }

    return Promise.reject(toApiError(error));
  },
);

export default api;
